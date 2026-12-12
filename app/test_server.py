"""Read-only source tests; replay writes are isolated to a temporary directory."""
import csv
import tempfile
import unittest
from pathlib import Path
from server import Store,ROOT,BASELINE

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

if __name__=='__main__': unittest.main(verbosity=2)
