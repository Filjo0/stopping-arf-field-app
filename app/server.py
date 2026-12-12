"""Local synthetic-data API and production asset server for Fieldwork.

Run from repo root: uv run --with-requirements app/requirements.txt python app/server.py
Only binds to loopback. This demo is not an authenticated clinical system.
"""
from __future__ import annotations
import argparse
import collections
import datetime as dt
import json
import mimetypes
import statistics
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import duckdb

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "model"))
from workflow import load_model

BASELINE = "2025-10-31"
STATE_NAMES = {"WA":"Western Australia","NT":"Northern Territory","QLD":"Queensland",
               "SA":"South Australia","NSW":"New South Wales","VIC":"Victoria",
               "TAS":"Tasmania","ACT":"Australian Capital Territory"}


def rows(con, sql, params=None):
    cursor = con.execute(sql, params or [])
    names = [c[0] for c in cursor.description]
    return [dict(zip(names, [v.isoformat() if isinstance(v, (dt.date, dt.datetime)) else v for v in row]))
            for row in cursor.fetchall()]


def median(values):
    values = [float(v) for v in values if v is not None and v != ""]
    return round(statistics.median(values), 1) if values else None


def age_at(dob, day):
    a, b = dt.date.fromisoformat(dob), dt.date.fromisoformat(day[:10])
    return b.year-a.year-((b.month,b.day)<(a.month,a.day))


def age_band(dob, day):
    age = age_at(dob, day)
    return next((label for limit, label in [(5,'Under 5'),(10,'5–9'),(15,'10–14'),(18,'15–17')] if age < limit), '18+')


def public_summary(summary):
    # -1 is a display sentinel, never an observation. Suppress related cells too.
    def protect(row):
        for keys in [('tests','valid','positives'), ('treatedPositive','treatmentUnknown','untreatedPositive'), ('unresolved',),
                     ('completed','referred','followupOpen','followupUnknown'), ('visits','eligible')]:
            if any(0 < row.get(k,0) < 5 for k in keys) or ('tests' in keys and row.get('positivitySuppressed')):
                for k in keys:
                    if k in row: row[k] = -1
                if 'tests' in keys:
                    row.update(positivity=None, positivitySuppressed=True)
        for key in ('labHours','poctHours','treatmentDays'):
            row[key] = None
    protect(summary['counts'])
    for month in summary['trend']: protect(month)
    for series in summary['seasonal']:
        for month in series['months']: protect(month)
    for point in summary['communities']:
        if 0 < point['tests'] < 5: point['tests'] = -1
        point['review'] = 0
    summary.update(rollout=None, received=0)
    return summary


def mask(n):
    return "<5" if 0 < n < 5 else n


class Store:
    def __init__(self, state_path=None):
        self.lock = threading.RLock()
        self.state_path = state_path
        self.con = duckdb.connect()
        self.con.execute("SET threads=4")
        load_model(self.con)
        self.all_tests = {r["visit_id"]:r for r in rows(self.con,"SELECT * FROM test_fact")}
        self.all_visits = {r["visit_id"]:r for r in rows(self.con,"SELECT * FROM visit_fact")}
        self.participants = {r['participant_id']:r for r in rows(self.con,"SELECT * FROM raw_participants")}
        self.patients = {r['patient_id']:r for r in rows(self.con,"SELECT * FROM raw_patients")}
        self.regions = {r['region_id']:r for r in rows(self.con,"SELECT * FROM raw_regions")}
        self.communities = {r['community_id']:{**r,'state':self.regions[r['region_id']]['jurisdiction'],
                             'lat':float(r['lat']),'lon':float(r['lon'])}
                            for r in rows(self.con,"SELECT * FROM raw_communities")}
        self.runs = collections.defaultdict(list)
        for r in rows(self.con,"SELECT * FROM raw_poct_runs ORDER BY try_cast(run_sequence AS INTEGER)"):
            self.runs[r['test_id']].append(r)
        self.register = {}
        for key, file, date in [('arf','arf_episodes','onset_date'),('rhd','rhd_diagnoses','diagnosis_date'),
                                ('echo','echocardiograms','echo_date'),('surgery','surgery','surgery_date')]:
            grouped = collections.defaultdict(list)
            for r in rows(self.con,f"SELECT * FROM read_csv('strep-a-synthetic/data/{file}.csv',all_varchar=true)"):
                if r[date] <= BASELINE:
                    grouped[r['patient_id']].append(r)
            self.register[key] = grouped
        self.con.execute("CREATE TABLE app_doses AS SELECT * FROM raw_prophylaxis WHERE scheduled_date<=?",[BASELINE])
        self.geometry = json.loads((ROOT/'map/australia_states.geojson').read_text(encoding='utf-8-sig'))
        self.candidates = self._candidates()
        self.events = []
        if state_path and state_path.exists():
            saved = json.loads(state_path.read_text())
            allowed={r['message_control_id'] for t in self.candidates for r in self.runs[t['test_id']]}
            self.events = [e for e in saved if e['message_id'] in allowed]
        self.people, self.participant_person = self._people()

    def _candidates(self):
        prior={v['participant_id'] for v in self.all_visits.values() if v['visit_day']<=BASELINE}
        eligible=sorted((t for t in self.all_tests.values() if t['is_poct'] and t['visit_date']>BASELINE
                         and t['participant_id'] in prior),key=lambda t:(t['visit_date'],t['test_id']))
        # A small labelled replay set, not a random ML training/test split.
        selected=[]
        rules=[lambda t:t['was_repeated'],lambda t:t['result_class']=='positive' and not t['was_repeated'],
               lambda t:t['result_class']=='negative' and not t['was_repeated']]
        for rule in rules:
            match=next((t for t in eligible if rule(t) and t not in selected),None)
            if match: selected.append(match)
        selected += [t for t in eligible if t not in selected][:3]
        return selected

    def _people(self):
        people={}; links={}
        for p in self.patients.values():
            if p['register_entry_date']<=BASELINE:
                people[p['patient_id']]={**p,'id':p['patient_id'],'patient_id':p['patient_id'],'participant_ids':[],
                    'community_id':p['community_id'],'source':'Register'}
        for g in self.participants.values():
            if g['consent_date']>BASELINE: continue
            ident=g['patient_id'] if g['patient_id'] in people else g['participant_id']
            if ident not in people:
                people[ident]={**g,'id':ident,'patient_id':g['patient_id'] if g['patient_id'] in people else None,
                    'participant_ids':[],'community_id':g['community_of_residence'],'source':'Testing programme'}
            people[ident]['participant_ids'].append(g['participant_id']); links[g['participant_id']]=ident
        return people,links

    def _save(self):
        if self.state_path:
            self.state_path.parent.mkdir(parents=True,exist_ok=True)
            temp=self.state_path.with_suffix('.tmp')
            temp.write_text(json.dumps(self.events,indent=2),encoding='utf-8')
            temp.replace(self.state_path)

    def visible(self):
        visits={k:v for k,v in self.all_visits.items() if v['visit_day']<=BASELINE}
        tests={}
        for k,source in self.all_tests.items():
            if source['visit_date']>BASELINE: continue
            t=dict(source)
            # Collection and result availability are not always on the same date.
            collection=dt.datetime.strptime(t['sample_collection_date']+' '+t['sample_collection_time'],'%Y-%m-%d %I:%M %p')
            available=collection+dt.timedelta(hours=t['turnaround_hours'] or 0)
            if available.date().isoformat()>BASELINE:
                t.update(result_class='pending',final_result='Pending result',analyser_result=None,
                         lab_culture_result=None,reference_result_class=None,result_resolution_status='pending result')
            if t['treatment_date'] and t['treatment_date']>BASELINE:
                t.update(treated=None,treatment_date=None,days_to_treatment=None,treatment_administered=None)
            tests[k]=t
        grouped=collections.defaultdict(list)
        for e in self.events: grouped[e['test_id']].append(e)
        for test_id, events in grouped.items():
            source=next(t for t in self.candidates if t['test_id']==test_id)
            visits[source['visit_id']]=self.all_visits[source['visit_id']]
            delivered={e['message_id'] for e in events}
            runs=[r for r in self.runs[test_id] if r['message_control_id'] in delivered]
            last=max(runs,key=lambda r:int(r['run_sequence']))
            interpretation=last['interpretation']
            tests[source['visit_id']]={**source,
                'result_class':{'Detected':'positive','Not Detected':'negative'}.get(interpretation,'no valid result'),
                'final_result':interpretation,'analyser_result':interpretation,'lab_culture_result':None,
                'reference_result_class':None,'treated':None,'treatment_date':None,'days_to_treatment':None,
                'treatment_administered':None,'referred':None,'follow_up_completed':None,
                'was_repeated':int(last['run_sequence'])>1,'demo_received':True,'run_count':len(runs),
                'result_resolution_status':'valid test result' if interpretation in ('Detected','Not Detected') else 'unresolved'}
        return visits,tests

    def observation_end(self):
        return max([BASELINE]+[e['date'] for e in self.events])

    def scoped(self, state='', community='', period='last12'):
        if state and state not in STATE_NAMES: raise ValueError('Unknown state')
        if community and community not in self.communities: raise ValueError('Unknown community')
        visits,tests=self.visible()
        end=self.observation_end()
        if period in ('last12','last3'):
            count=12 if period=='last12' else 3
            y,m=map(int,end[:7].split('-')); offset=y*12+m-1-count+1
            start=f'{offset//12:04}-{offset%12+1:02}-01'
        elif period=='all': start='2023-01-01'
        else:
            dt.date.fromisoformat(period+'-01')
            start=period+'-01'; y,m=map(int,period.split('-'))
            nextmonth=dt.date(y+int(m==12),m%12+1,1)
            end=min(end,(nextmonth-dt.timedelta(days=1)).isoformat())
        def belongs(v):
            cid=v['community_id']
            return (not community or cid==community) and (not state or self.communities[cid]['state']==state)
        history=[v for v in visits.values() if belongs(v)]
        selected=[v for v in history if start<=v['visit_day']<=end]
        return selected,[tests[v['visit_id']] for v in selected if v['visit_id'] in tests],history,start,end

    @staticmethod
    def aggregate(visits,tests):
        valid=[t for t in tests if t['result_class'] in ('positive','negative')]
        positive=[t for t in valid if t['result_class']=='positive']
        referred=[t for t in tests if t['referred'] is True]
        completed=[t for t in referred if t['follow_up_completed'] is True]
        n,p=len(valid),len(positive)
        return {'visits':len(visits),'eligible':sum(v['eligible'] is True for v in visits),'tests':len(tests),
            'valid':n,'positives':p,'positivity':round(p/n*100,1) if n else None,
            'positivitySuppressed':any(0<x<5 for x in [p,n-p,n]),
            'treatedPositive':sum(t['treated'] is True for t in positive),
            'treatmentUnknown':sum(t['treated'] is None for t in positive),
            'untreatedPositive':sum(t['treated'] is False for t in positive),
            'referred':len(referred),'completed':len(completed),
            'followupOpen':sum(t['follow_up_completed'] is False for t in referred),
            'followupUnknown':sum(t['follow_up_completed'] is None for t in referred),
            'poctHours':median([t['turnaround_hours'] for t in tests if t['is_poct']]),
            'labHours':median([t['turnaround_hours'] for t in tests if not t['is_poct']]),
            'treatmentDays':median([t['days_to_treatment'] for t in positive if t['treated']]),
            'unresolved':sum(t['result_resolution_status']=='unresolved' for t in tests)}

    def bootstrap(self):
        return {'states':[{'id':k,'name':v,'hasData':any(c['state']==k for c in self.communities.values())}
                          for k,v in STATE_NAMES.items()],
            'communities':list(self.communities.values()),'baseline':BASELINE,'observedThrough':self.observation_end(),
            'received':len(self.events),'inboxCount':sum(c['status']!='received' for c in self.inbox()),
            'synthetic':True,'simulation':True}

    def summary(self,state='',community='',period='last12'):
        visits,tests,history,start,end=self.scoped(state,community,period)
        visible_visits,visible_tests=self.visible()
        counts=self.aggregate(visits,tests)
        chart=[]
        ym=start[:7]
        while ym<=end[:7]:
            vs=[v for v in visits if v['visit_day'].startswith(ym)]
            ts=[t for t in tests if t['visit_date'].startswith(ym)]
            y,m=map(int,ym.split('-')); nextmonth=dt.date(y+int(m==12),m%12+1,1)
            chart.append({'month':ym,**self.aggregate(vs,ts),'complete':(nextmonth-dt.timedelta(days=1)).isoformat()<=BASELINE})
            ym=nextmonth.isoformat()[:7]
        seasonal=[]
        for year in ['2023','2024','2025']:
            months=[]
            for m in range(1,13):
                ym=f'{year}-{m:02}'
                vs=[v for v in history if v['visit_day'].startswith(ym)]
                ts=[visible_tests[v['visit_id']] for v in vs if v['visit_id'] in visible_tests]
                months.append({'month':ym,**self.aggregate(vs,ts),'observed':ym<=self.observation_end()[:7],
                               'complete':ym<=BASELINE[:7]})
            seasonal.append({'year':year,'months':months})
        points=[]
        for cid,c in self.communities.items():
            if state and c['state']!=state: continue
            vs=[v for v in visits if v['community_id']==cid]; ts=[t for t in tests if t['community_id']==cid]
            points.append({'id':cid,'name':c['community_name'],'state':c['state'],'lat':c['lat'],'lon':c['lon'],
                           'clinic':c['clinic_name'],'tests':len(ts),'programme':c['in_gas_trial']=='Yes',
                           'review':sum(t['result_resolution_status']=='unresolved' for t in ts)})
        markers=[]
        if community:
            date=self.communities[community]['poct_start_date']
            if date and date<=self.observation_end(): markers.append({'date':date,'label':'PoCT introduced','type':'rollout'})
        initiatives=rows(self.con,"SELECT * FROM read_csv('strep-a-synthetic/data/initiatives.csv',all_varchar=true)")
        selected_regions={self.communities[v['community_id']]['region_id'] for v in history}
        for i in initiatives:
            if selected_regions.intersection(i['region_ids'].split(';')) and i['start_date']<=self.observation_end():
                markers.append({'date':i['start_date'],'label':i['name'],'type':'initiative'})
        rollout=None
        if community and self.communities[community]['poct_start_date']:
            date=self.communities[community]['poct_start_date']
            before=[t for t in visible_tests.values() if t['community_id']==community and -365<=(dt.date.fromisoformat(t['visit_date'])-dt.date.fromisoformat(date)).days<0]
            after=[t for t in visible_tests.values() if t['community_id']==community and 0<=(dt.date.fromisoformat(t['visit_date'])-dt.date.fromisoformat(date)).days<365]
            rollout={'date':date,'before':self.aggregate([],before),'after':self.aggregate([],after)}
        return {'counts':counts,'trend':chart,'seasonal':seasonal,'communities':sorted(points,key=lambda c:c['name']),
                'markers':markers,'rollout':rollout,'start':start,'end':end,'baseline':BASELINE,
                'title':self.communities[community]['community_name'] if community else STATE_NAMES.get(state,'Australia'),
                'communityCount':len(points),'received':len(self.events)}

    def person_rows(self,community,q='',result='',condition='',followup='',sort='id',page=1):
        if community not in self.communities: raise ValueError('Choose a community')
        _,tests=self.visible(); grouped=collections.defaultdict(list)
        for t in tests.values():
            if t['community_id']==community: grouped[self.participant_person.get(t['participant_id'])].append(t)
        output=[]
        for p in self.people.values():
            if p['community_id']!=community: continue
            if q and q.lower() not in ' '.join([p['id']]+p['participant_ids']).lower(): continue
            patient=p['patient_id']; history=[]
            if patient and self.register['arf'].get(patient): history.append('ARF')
            if patient and self.register['rhd'].get(patient): history.append('RHD')
            records=sorted(grouped.get(p['id'],[]),key=lambda t:(t['visit_date'],t['test_id']))
            latest=records[-1] if records else None
            status=latest['result_class'] if latest else 'no test'
            f='Unknown' if latest and latest['follow_up_completed'] is None else ('Completed' if latest and latest['referred'] and latest['follow_up_completed'] else 'Open' if latest and latest['referred'] else 'Not referred' if latest else 'No record')
            if result and result!=status: continue
            if condition and condition not in history: continue
            if followup and followup!=f: continue
            output.append({'id':p['id'],'latestResult':status,'latestDate':latest['visit_date'] if latest else None})
        if sort=='recent': output.sort(key=lambda p:(p['latestDate'] or '',p['id']),reverse=True)
        else: output.sort(key=lambda p:p['id'])
        page=max(1,int(page)); page_size=15
        return {'total':len(output),'page':page,'pages':max(1,(len(output)+page_size-1)//page_size),
                'people':output[(page-1)*page_size:page*page_size]}

    def person(self,ident):
        if ident not in self.people: raise ValueError('Unknown historical person')
        p=self.people[ident]; patient=p['patient_id']; visits,tests=self.visible()
        events=[]; latest=None
        for t in tests.values():
            if t['community_id'] != p['community_id'] or t['participant_id'] not in p['participant_ids']: continue
            if latest is None or (t['visit_date'],t['test_id'])>(latest['visit_date'],latest['test_id']): latest=t
            events.append({'id':t['test_id'],'date':t['visit_date'],'type':'test','title':{'positive':'Strep A detected','negative':'Strep A not detected','pending':'Result pending at baseline'}.get(t['result_class'],'Instrument result unresolved'),
                'detail':f"{t['test_type']} · {t['test_id']}"+(' · repeat run' if t['was_repeated'] else ''),
                'status':t['result_class'],'demo':bool(t.get('demo_received'))})
            if t['treatment_date'] and t['treatment_date']<=BASELINE:
                events.append({'id':t['test_id']+'-treat','date':t['treatment_date'],'type':'treatment','title':'Treatment recorded','detail':t['treatment_administered'] or 'Details not recorded'})
        if patient:
            for key,date,title,detail in [('arf','onset_date','ARF episode','diagnosis_certainty'),('rhd','diagnosis_date','RHD diagnosis','severity_at_diagnosis'),('echo','echo_date','Echocardiogram','severity_finding'),('surgery','surgery_date','Valve surgery','procedure_type')]:
                for i,r in enumerate(self.register[key].get(patient,[])):
                    events.append({'id':f'{key}-{i}','date':r[date],'type':key,'title':title,'detail':r.get(detail) or 'Not recorded'})
        doses=rows(self.con,"SELECT status,count(*) AS count FROM app_doses WHERE patient_id=? GROUP BY status",[patient]) if patient else []
        events.sort(key=lambda e:(e['date'],e['id']),reverse=True)
        safe_latest = None
        if latest:
            fields=('test_id','visit_id','visit_date','result_class','final_result','test_type','was_repeated',
                    'run_count','treated','referred','follow_up_completed','lab_culture_result',
                    'treatment_date','result_resolution_status','demo_received')
            safe_latest={k:latest.get(k) for k in fields}
        return {'id':ident,'participantIds':p['participant_ids'],'patientId':patient,
                'ageBand':age_band(p['date_of_birth'],latest['visit_date'] if latest else BASELINE),
                'ageDate':latest['visit_date'] if latest else BASELINE,'community':self.communities[p['community_id']],
                'source':p['source'],'latest':safe_latest,'events':events,'doses':doses,
                'history':[key.upper() for key in ['arf','rhd'] if patient and self.register[key].get(patient)]}

    def flags(self):
        _, tests = self.visible()
        flags = []
        for t in tests.values():
            issues = []
            if t['result_class']=='positive' and t['treated'] is not True:
                issues.append('Check treatment documentation')
            if t['referred'] and t['follow_up_completed'] is not True:
                issues.append('Check follow-up documentation')
            if t['result_resolution_status']=='unresolved':
                issues.append('Reconcile result')
            if issues:
                flags.append({'test':t['test_id'], 'issues':issues})
        return sorted(flags, key=lambda x:x['test'])

    def inbox(self):
        ids={e['message_id'] for e in self.events}; items=[]
        for t in self.candidates:
            runs=self.runs[t['test_id']]; pending=next((r for r in runs if r['message_control_id'] not in ids),None)
            received=[r for r in runs if r['message_control_id'] in ids]
            community=self.communities[t['community_id']]
            items.append({'testId':t['test_id'],'sampleId':runs[0]['sample_id'],'visitId':t['visit_id'],
                'personId':self.participant_person.get(t['participant_id'],t['participant_id']),
                'community':community['community_name'],'communityId':t['community_id'],'state':community['state'],
                'date':t['visit_date'],'status':'repeat ready' if received and pending else 'ready' if pending else 'received',
                'messageId':(pending or runs[-1])['message_control_id'],'runSequence':(pending or runs[-1])['run_sequence']})
        return items

    def clinic_inbox(self,clinic):
        return [i for i in self.inbox() if i['communityId']==clinic and
                self.people.get(i['personId'],{}).get('community_id')==clinic]

    def receive(self,test_id,message_id):
        candidate=next((t for t in self.candidates if t['test_id']==test_id),None)
        if not candidate: raise ValueError('Unknown replay sample')
        if any(e['message_id']==message_id for e in self.events):
            return {'duplicate':True,'message':'Already received. No new test was added.'}
        item=next(x for x in self.inbox() if x['testId']==test_id)
        if item['messageId']!=message_id: raise ValueError('Receive the first run before its repeat')
        run=next((r for r in self.runs[test_id] if r['message_control_id']==message_id),None)
        if not run: raise ValueError('Message does not match this sample')
        self.events.append({'test_id':test_id,'message_id':message_id,'date':candidate['visit_date']})
        self._save()
        return {'duplicate':False,'interpretation':run['interpretation'],'personId':item['personId'],
                'communityId':item['communityId'],'state':item['state'],'message':'Result received and linked to the existing participant.'}

    def reset(self,clinic=None):
        ids={i['testId'] for i in self.clinic_inbox(clinic)} if clinic else None
        self.events=[e for e in self.events if e['test_id'] not in ids] if ids is not None else []
        self._save(); return {'reset':True}


def handler(store):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,fmt,*args):
            if args and str(args[1]) not in ('200','304'): super().log_message(fmt,*args)

        def send_json(self,data,status=200):
            body=json.dumps(data,default=str,allow_nan=False).encode()
            self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8')
            self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body)))
            self.end_headers();self.wfile.write(body)

        def do_GET(self):
            url=urlparse(self.path); q={k:v[0] for k,v in parse_qs(url.query).items()}
            try:
                with store.lock:
                    # Demo roles are user-selected, not authenticated identities.
                    role=self.headers.get('X-Demo-Role','public')
                    clinic=self.headers.get('X-Demo-Clinic','')
                    nurse=role=='nurse' and clinic in store.communities
                    if url.path=='/api/flags' and role=='coordinator':
                        return self.send_json(store.flags())
                    if url.path=='/api/bootstrap' and role in ('public','nurse'):
                        data=store.bootstrap()
                        inbox=store.clinic_inbox(clinic) if nurse else []
                        data.update(received=0,inboxCount=sum(i['status']!='received' for i in inbox))
                        if role=='nurse':
                            data['replayClinics']=sorted({i['communityId'] for i in store.inbox() if store.people.get(i['personId'],{}).get('community_id')==i['communityId']})
                        return self.send_json(data)
                    if url.path=='/api/geometry': return self.send_json(store.geometry)
                    if url.path=='/api/summary' and role in ('public','nurse'):
                        report=store.summary(**{k:q[k] for k in ['state','community','period'] if k in q})
                        return self.send_json(report if nurse and q.get('community')==clinic else public_summary(report))
                    if nurse and url.path=='/api/people' and q.get('community')==clinic:
                        return self.send_json(store.person_rows(**{k:q[k] for k in ['community','q','result','condition','followup','sort','page'] if k in q}))
                    if nurse and url.path.startswith('/api/person/'):
                        ident=url.path.rsplit('/',1)[1]
                        if store.people.get(ident,{}).get('community_id')==clinic:
                            return self.send_json(store.person(ident))
                    if nurse and url.path=='/api/inbox':
                        return self.send_json(store.clinic_inbox(clinic))
                if url.path.startswith('/api/'): return self.send_json({'error':'Unknown endpoint'},404)
                root=(ROOT/'app/dist').resolve(); file=(root/url.path.lstrip('/')).resolve()
                if not file.is_relative_to(root): return self.send_json({'error':'Invalid path'},400)
                if not file.is_file(): file=root/'index.html'
                if not file.exists(): return self.send_json({'error':'Build the frontend with npm run build in app/ first.'},404)
                content=file.read_bytes();self.send_response(200)
                self.send_header('Content-Type',mimetypes.guess_type(file.name)[0] or 'application/octet-stream')
                self.send_header('Content-Length',str(len(content)));self.end_headers();self.wfile.write(content)
            except (ValueError,TypeError) as error: self.send_json({'error':str(error)},400)
            except Exception as error:
                print(f'API error: {error}',file=sys.stderr);self.send_json({'error':'Unable to load data. Try again.'},500)

        def do_POST(self):
            # No cross-origin writes. This is a loopback-only synthetic demonstration.
            origin=self.headers.get('Origin')
            if origin and urlparse(origin).hostname not in ('127.0.0.1','localhost'):
                return self.send_json({'error':'Cross-origin writes are not allowed'},403)
            try:
                length=int(self.headers.get('Content-Length','0'))
                if length>8192: raise ValueError('Request too large')
                data=json.loads(self.rfile.read(length) or b'{}')
                with store.lock:
                    clinic=self.headers.get('X-Demo-Clinic','')
                    if self.headers.get('X-Demo-Role')!='nurse' or clinic not in store.communities:
                        return self.send_json({'error':'Choose a clinic role'},403)
                    if self.path=='/api/receive':
                        if not any(i['testId']==data['testId'] for i in store.clinic_inbox(clinic)):
                            return self.send_json({'error':'Outside selected clinic'},403)
                        return self.send_json(store.receive(data['testId'],data['messageId']))
                    if self.path=='/api/reset': return self.send_json(store.reset(clinic))
                self.send_json({'error':'Unknown endpoint'},404)
            except (ValueError,KeyError,TypeError) as error: self.send_json({'error':str(error)},400)
    return Handler


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8765)
    args=parser.parse_args()
    if Path.cwd().resolve()!=ROOT: raise SystemExit('Run from the repository root.')
    print('Loading synthetic records and shared model…',flush=True)
    store=Store(ROOT/'app/.local/replay.json')
    server=ThreadingHTTPServer(('127.0.0.1',args.port),handler(store))
    print(f'Fieldwork ready at http://127.0.0.1:{args.port}',flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: server.server_close()
