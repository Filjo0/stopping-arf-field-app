"""Generate only synthetic aggregate responses for the static GitHub Pages demo."""
import calendar
import json
from pathlib import Path
from server import Store, public_summary
from planning import planning

out = Path('app/pages-data')
out.mkdir(parents=True, exist_ok=True)
def save(name,obj):
    (out / (name+'.json')).write_text(json.dumps(obj, default=str, separators=(',',':'), allow_nan=False), encoding='utf8')

store=Store()
boot=store.bootstrap()
save('bootstrap',boot)
save('geometry',store.geometry)
visible=store.visible()
store.visible=lambda:visible
areas=[('','')]+[(s['id'],'') for s in boot['states'] ]+[(c['state'],c['community_id']) for c in boot['communities']]
for state,cid in areas:
    name=cid or state or 'national'
    print(name,flush=True)
    summaries={p:public_summary(store.summary(state,cid,p)) for p in ('all','last12','last3')}
    for row in summaries['all']['trend']:
        m=row['month']
        points=[dict(p,tests=0) for p in summaries['all']['communities']]
        counts={p['id']:p for p in points}
        for t in visible[1].values():
            if t['visit_date'][:7]==m and t['community_id'] in counts and (not cid or t['community_id']==cid):
                counts[t['community_id']]['tests']+=1
        for p in points:
            if 0<p['tests']<5: p['tests']=-1
        summaries[m]={'counts':row,'trend':[row],'communities':points,'start':m+'-01','end':m+'-%02d'%calendar.monthrange(int(m[:4]),int(m[5:]))[1]}
    result=planning(store,state,cid,outcome='treatmentDelay' if cid else 'arf')
    result['interventions']=[i for i in result['interventions'] if i['id']!='custom']
    evaluations={}
    for item in result['interventions']:
        for outcome in ('arf','turnaround','treatmentDelay','positivity','treatment','adherence'):
            for window in ('6','3','12'):
                key=':'.join([item['id'],outcome,window])
                evaluations[key]=planning(store,state,cid,item['id'],outcome,window)['evaluation']
    save(name,dict(summaries=summaries,planning=result,evaluations=evaluations))

