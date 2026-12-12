"""Read-only source tests; replay writes are isolated to a temporary directory."""
import csv
import tempfile
import unittest
from pathlib import Path
from server import Store,ROOT,BASELINE,handler,median
from http.server import ThreadingHTTPServer
from urllib.request import urlopen,Request
from urllib.error import HTTPError
import threading

class AppDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        cls.store=Store(Path(cls.tmp.name)/'replay.json')

    @classmethod
    def tearDownClass(cls):
        cls.store.con.close();cls.tmp.cleanup()

    def setUp(self): self.store.reset()

    def test_historical_cutoff_and_state_totals(self):
        with (ROOT/'strep-a-synthetic/data/gas_visits.csv').open(encoding='utf-8') as source_file:
            source=list(csv.DictReader(source_file))
        expected=sum(r['visit_date']<=BASELINE for r in source)
        total=self.store.summary(period='all')['counts']
        self.assertEqual(total['visits'],expected)
        self.assertEqual(total['tests'],sum(self.store.summary(state=s,period='all')['counts']['tests'] for s in ['WA','NT','QLD','SA','NSW']))
        self.assertEqual(self.store.summary(state='VIC')['counts']['visits'],0)
        self.assertEqual(len(self.store.bootstrap()['communities']),59)
        _,tests=self.store.visible()
        self.assertTrue(all(t['visit_date']<=BASELINE for t in tests.values()))
        self.assertTrue(all(not t['treatment_date'] or t['treatment_date']<=BASELINE for t in tests.values()))
        self.assertTrue(any(t['result_class']=='pending' for t in tests.values()))

    def test_replay_repeat_and_idempotency(self):
        inbox=self.store.inbox();item=inbox[0]
        self.assertEqual(item['status'],'ready')
        before=self.store.summary(period='all')['counts']['tests']
        received=self.store.receive(item['testId'],item['messageId'])
        self.assertFalse(received['duplicate'])
        self.assertEqual(self.store.summary(period='all')['counts']['tests'],before+1)
        detail=self.store.person(item['personId'])
        self.assertIsNone(detail['latest']['treated'])
        self.assertIsNone(detail['latest']['referred'])
        self.assertIsNone(detail['latest']['follow_up_completed'])
        self.assertIsNone(detail['latest']['lab_culture_result'])
        self.assertNotIn('result_2_if_repeat',detail['latest'])
        self.assertNotIn(detail['latest']['result_class'],['positive','negative'])
        duplicate=self.store.receive(item['testId'],item['messageId'])
        self.assertTrue(duplicate['duplicate'])
        self.assertEqual(len(self.store.events),1)
        nextitem=self.store.inbox()[0]
        self.assertEqual(nextitem['status'],'repeat ready')
        self.store.receive(nextitem['testId'],nextitem['messageId'])
        self.assertEqual(self.store.summary(period='all')['counts']['tests'],before+1)
        self.assertEqual(self.store.inbox()[0]['status'],'received')
        self.assertEqual(self.store.person(item['personId'])['latest']['run_count'],2)
        self.assertEqual(len(self.store.events),2)

    def test_unknown_and_out_of_order_messages(self):
        with self.assertRaises(ValueError): self.store.receive('unknown','unknown')
        item=self.store.inbox()[0]
        second=self.store.runs[item['testId']][1]['message_control_id']
        with self.assertRaises(ValueError): self.store.receive(item['testId'],second)
        self.assertEqual(len(self.store.events),0)

    def test_individual_http_routes_are_unavailable(self):
        server=ThreadingHTTPServer(('127.0.0.1',0),handler(self.store))
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            for path in ['/api/people?community=C001','/api/person/P00001','/api/inbox']:
                with self.assertRaises(HTTPError) as error:
                    urlopen(f'http://127.0.0.1:{server.server_port}'+path)
                self.assertEqual(error.exception.code,404)
            request=Request(f'http://127.0.0.1:{server.server_port}/api/receive',data=b'{}',headers={'Content-Type':'application/json'})
            with self.assertRaises(HTTPError) as error: urlopen(request)
            self.assertEqual(error.exception.code,404)
        finally:
            server.shutdown();server.server_close();thread.join()

    def test_aggregate_privacy_and_seasonal_scope(self):
        self.assertIsNone(median([1,2,3,4]))
        self.assertEqual(median([1,2,3,4,5]),3)
        summary=self.store.summary(community='C001')
        _,tests=self.store.visible()
        month=summary['seasonal'][1]['months'][0]
        expected=[t for t in tests.values() if t['community_id']=='C001' and t['visit_date'].startswith('2024-01')]
        self.assertEqual(month['tests'],len(expected))
        self.assertEqual(month['positives'],sum(t['result_class']=='positive' for t in expected))
        import json
        payload=json.dumps(summary)
        for field in ['patient_id','participant_id','sample_id','visit_id','test_id']:
            self.assertNotIn(field,payload)

    def test_people_filters_and_linked_history(self):
        response=self.store.person_rows('C001',condition='RHD')
        self.assertGreater(response['total'],0)
        self.assertTrue(all(set(p)=={'id','latestDate','latestResult'} for p in response['people']))
        person=response['people'][0]
        result=self.store.person_rows('C001',q=person['id'])
        self.assertEqual(result['total'],1)
        detail=self.store.person(person['id'])
        self.assertTrue(all(e['date']<=BASELINE for e in detail['events']))
        self.assertIn('RHD',detail['history'])
        self.assertIn('ageBand',detail)
        self.assertNotIn('age',detail)
        self.assertNotIn('sex',detail)
        self.assertTrue(all('age' not in i and 'sex' not in i for i in self.store.inbox()))
        self.assertEqual(detail['community']['community_id'],'C001')

    def test_role_projections(self):
        from server import public_summary
        first=self.store.inbox()[0]
        self.assertTrue(self.store.clinic_inbox(first['communityId']))
        self.assertFalse(self.store.clinic_inbox('outside'))
        self.assertTrue(all(set(f)=={'test','issues'} for f in self.store.flags()))
        report=public_summary(self.store.summary(community=first['communityId']))
        self.assertIsNone(report['rollout'])
        for row in report['trend']+[report['counts']]:
            for key in ('visits','tests','positives','valid','referred','completed','followupOpen'):
                self.assertFalse(0<row[key]<5)
            if row['positivitySuppressed']:
                self.assertIsNone(row['positivity'])

    def test_reset_restores_baseline_and_no_future_season(self):
        before=self.store.summary(period='all')['counts']
        item=self.store.inbox()[1];self.store.receive(item['testId'],item['messageId'])
        self.assertGreater(self.store.observation_end(),BASELINE)
        self.assertFalse(self.store.summary()['trend'][-1]['complete'])
        self.store.reset()
        self.assertEqual(self.store.summary(period='all')['counts'],before)
        season=self.store.summary()['seasonal'][-1]['months']
        self.assertFalse(season[10]['observed']);self.assertFalse(season[11]['observed'])
        self.assertFalse(season[10]['complete']);self.assertFalse(season[11]['complete'])

    def test_planning_cutoff_and_scope(self):
        from planning import planning
        response=planning(self.store,community='C001')
        self.assertEqual(response['plan']['month'],'2025-11')
        self.assertEqual(len(response['alerts']['quiet']),1)
        self.assertEqual(response['alerts']['quiet'][0]['community'],'Boab Hill')
        # Early rollout cannot acquire invented 2022 GAS testing history.
        self.assertFalse(response['evaluation']['available'])
        self.assertTrue(all(p['after']<='2025-10' for p in response['evaluation']['months']))
        item=self.store.inbox()[0];self.store.receive(item['testId'],item['messageId'])
        self.assertEqual(planning(self.store,community='C001')['plan'],response['plan'])
        import json
        for field in ['patient_id','participant_id','sample_id','test_id']:
            self.assertNotIn(field,json.dumps(response))

    def test_programme_and_custom_evaluation(self):
        from planning import planning
        result=planning(self.store,state='NT',intervention='I04',outcome='adherence')
        e=result['evaluation']
        self.assertEqual(e['requestedMonths'],6)
        self.assertEqual(e['months'][0],{'before':'2019-04','after':'2020-04'})
        if e['control']['available']:
            expected=(e['after']['value']-e['before']['value'])-(e['control']['after']['value']-e['control']['before']['value'])
            self.assertAlmostEqual(e['control']['differenceInChanges'],expected,places=2)
        custom=planning(self.store,community='C001',intervention='custom',start='2024-03-15',outcome='treatmentDelay')
        self.assertFalse(custom['evaluation']['control']['available'])
        self.assertEqual(custom['evaluation']['control']['communities'],0)
        with self.assertRaises(ValueError): planning(self.store,window='99')

    def test_not_yet_exposed_controls(self):
        from planning import planning
        # Independently calculate eligibility, including the whole requested post period.
        for cid,c in self.store.communities.items():
            if c['poct_start_date']=='2024-04-01': break
        response=planning(self.store,community=cid,intervention='poct',window='3',outcome='treatmentDelay')
        expected=sum(k!=cid and v['state']==c['state'] and v['remoteness']==c['remoteness']
                     and v['in_gas_trial']=='Yes' and bool(v['poct_start_date']) and v['poct_start_date'][:7]>'2024-07'
                     for k,v in self.store.communities.items())
        self.assertEqual(response['evaluation']['control']['communities'],expected)

    def test_forecast_and_quiet_rules(self):
        from planning import forecast,quiet_status,month_shift
        self.assertFalse(forecast([0]*34)['available'])
        self.assertFalse(forecast([30]*23)['available'])
        result=forecast([10,20,30,40,50,60,70,80,90,100,110,120]*3)
        self.assertEqual(result['estimate'],10)
        self.assertEqual(result['baselineMae'],0)
        self.assertEqual(result['model'],'seasonal')
        self.assertEqual(result['validationMonths'],18)
        self.assertEqual(quiet_status(9,20),'Going quiet')
        self.assertEqual(quiet_status(10,20),'No quiet flag')
        self.assertEqual(quiet_status(0,19),'Insufficient baseline')
        self.assertEqual(month_shift('2024-01',-1),'2023-12')

    def test_quality_flags_and_quiet_detection(self):
        from planning import alerts
        _,visible=self.store.visible()
        base=dict(next(iter(visible.values())))
        base.update(community_id='C001',turnaround_hours=2,treated=False,treatment_date=None,
                    days_to_treatment=None,final_result='Strep A not detected',result_class='negative',
                    result_resolution_status='valid test result',collected_to_protocol=True,is_poct=False)
        historical=[dict(base,test_id=f'old-{i}',visit_date='2024-08-10') for i in range(20)]
        faulty=[dict(base,test_id=f'new-{i}',visit_date='2025-08-10',turnaround_hours=-2) for i in range(5)]
        result=alerts(self.store,{'C001':self.store.communities['C001']},historical+faulty,'2025-10')
        self.assertEqual(result['quiet'][0]['status'],'Going quiet')
        self.assertEqual(result['flaggedTests'],5)
        conflict=next(x for x in result['quality'] if x['label']=='Conflicting turnaround')
        self.assertEqual(conflict['count'],5)

if __name__=='__main__': unittest.main(verbosity=2)
