"""Aggregate-only evaluation and workload planning; no clinical forecasts."""
import calendar
import csv
import datetime as dt
import math
import statistics


def month_shift(month, offset):
    y, m = map(int, month[:7].split('-'))
    n = y * 12 + m - 1 + offset
    return f'{n // 12:04}-{n % 12 + 1:02}'


def safe_count(n):
    return None if 0 < n < 5 else n


def ratio(n, d):
    return round(100 * n / d, 1) if d and all(x == 0 or x >= 5 for x in (n, d-n, d)) else None


def forecast(values):
    """One-step expanding-window comparison, with no future observations."""
    if len(values) < 24 or sum(values) < 30:
        return {'available': False, 'reason': 'Needs 24 complete months and at least 30 recorded tests.'}
    def predict(hist, model):
        seasonal = hist[-12]
        if model == 'seasonal': return seasonal
        reference = sum(hist[-15:-12])
        factor = sum(hist[-3:]) / reference if reference else 1
        return seasonal * min(2, max(.5, factor))
    errors = {k: [] for k in ('seasonal', 'adjusted')}
    for i in range(18, len(values)):
        for k in errors: errors[k].append(abs(values[i] - predict(values[:i], k)))
    mae = {k: statistics.mean(v) for k, v in errors.items()}
    # Require a material improvement before replacing the simple baseline.
    chosen = 'adjusted' if mae['adjusted'] < .9 * mae['seasonal'] else 'seasonal'
    estimate = predict(values, chosen)
    residuals = sorted(errors[chosen])
    radius = residuals[min(len(residuals)-1, math.ceil(.8*len(residuals))-1)]
    return {'available': True, 'estimate': round(estimate),
            'low': max(0, math.floor(estimate-radius)), 'high': math.ceil(estimate+radius),
            'model': chosen, 'baselineMae': round(mae['seasonal'],1),
            'adjustedMae': round(mae['adjusted'],1), 'validationMonths': len(residuals),
            'rangeLabel': 'Planning range using the 80th percentile of historical absolute errors; not a calibrated prediction interval.'}


def quiet_status(recent, expected):
    if expected < 20: return 'Insufficient baseline'
    return 'Going quiet' if recent < .5 * expected else 'No quiet flag'


def alerts(store, communities, tests, last):
    recent_months={month_shift(last,-i) for i in range(3)}
    baseline_months={month_shift(m,-12) for m in recent_months}
    quiet=[]
    for cid,c in sorted(communities.items(),key=lambda item:item[1]['community_name']):
        if c['in_gas_trial']!='Yes': continue
        ts=[t for t in tests if t['community_id']==cid]
        recent=sum(t['visit_date'][:7] in recent_months for t in ts)
        previous=sum(t['visit_date'][:7] in baseline_months for t in ts)
        quiet.append({'community':c['community_name'],'recent':safe_count(recent),'expected':safe_count(previous),
                      'status':quiet_status(recent,previous)})
    selected=[t for t in tests if t['visit_date'][:7] in recent_months]
    rules=[
        ('Conflicting turnaround',lambda t:t['turnaround_hours'] is not None and (float(t['turnaround_hours'])<0 or
          (t.get('protocol_deviation_detail')=='Sample delayed more than 2 hours before testing' and float(t['turnaround_hours'])<2)),
         'Collection-delay or negative-duration conflict. Verify timing before using turnaround estimates.'),
        ('Conflicting treatment record',lambda t:(t.get('days_to_treatment') is not None and t['days_to_treatment']<0) or
          (t['treated'] is True and (not t.get('treatment_date') or not t.get('treatment_administered'))) or
          (t['treated'] is False and bool(t.get('treatment_date'))), 'Verify treatment status and dates before interpreting delay or coverage.'),
        ('Missing result or turnaround',lambda t:not t.get('final_result') or t.get('turnaround_hours') is None,
         'Missing values must not be interpreted as negative results or zero delay.'),
        ('Unresolved result',lambda t:t.get('result_resolution_status')=='unresolved','These episodes cannot support a positive/negative result rate.'),
        ('Collection outside protocol',lambda t:t.get('collected_to_protocol') is False,'Review collection conditions; a protocol deviation does not automatically invalidate a result.'),
        ('Unknown treatment status',lambda t:t.get('result_class')=='positive' and t['treated'] is None,'Unknown status is excluded from treatment-recording comparisons.'),
        ('PoCT run sequence conflict',lambda t:t.get('is_poct') and (t.get('duplicate_run_sequence') or t.get('run_count',0)==0),
         'Reconcile instrument runs and testing episodes before relying on result counts.')]
    quality=[]; flagged=set()
    for label,predicate,explanation in rules:
        matches=[t for t in selected if predicate(t)]
        flagged.update(t['test_id'] for t in matches)
        if matches: quality.append({'label':label,'count':safe_count(len(matches)),'explanation':explanation})
    return {'start':min(recent_months),'end':last,'quiet':quiet,'quality':quality,
            'flaggedTests':safe_count(len(flagged)), 'tests':safe_count(len(selected)),
            'quietRule':'Last three complete months below half the same months last year, with at least 20 baseline tests. A review heuristic, not a validated alert threshold.',
            'action':'Check data-feed completeness, clinic opening, outreach and access before interpreting fewer tests as less infection.'}


def planning(store, state='', community='', intervention='', outcome='turnaround', window='6', start=''):
    from server import BASELINE, ROOT
    _, _, history, _, _ = store.scoped(state, community, 'all')
    communities = {k:v for k,v in store.communities.items()
                   if (not state or v['state']==state) and (not community or k==community)}
    _, visible = store.visible()
    tests = [visible[v['visit_id']] for v in history if v['visit_id'] in visible
             and visible[v['visit_id']]['visit_date'] <= BASELINE]
    regions = {c['region_id'] for c in communities.values()}
    with (ROOT/'strep-a-synthetic/data/initiatives.csv').open(encoding='utf-8') as f:
        initiatives = [dict(r, id=r['initiative_id'], label=r['name'], date=r['start_date'])
                       for r in csv.DictReader(f) if regions.intersection(r['region_ids'].split(';'))]
    if community and communities[community]['poct_start_date']:
        initiatives.insert(0, {'id':'poct', 'label':'PoCT introduced',
                              'date':communities[community]['poct_start_date'],
                              'region_ids':communities[community]['region_id'], 'effect_on':'turnaround'})
    options = [{'id':r['id'],'label':r['label'],'date':r['date'],'effect':r['effect_on']} for r in initiatives]
    options.append({'id':'custom','label':'Custom intervention','date':'','effect':'user-defined'})
    chosen = next((r for r in initiatives if r['id']==intervention), None)
    if intervention and intervention!='custom' and chosen is None: raise ValueError('Unknown intervention for this area')
    if intervention=='custom':
        dt.date.fromisoformat(start)
        chosen={'id':'custom','date':start,'region_ids':';'.join(regions),'label':'Custom intervention'}
    if chosen is None and initiatives: chosen=initiatives[0]
    size=int(window)
    if size not in (3,6,12): raise ValueError('Choose 3, 6, or 12 months')
    if outcome not in ('turnaround','positivity','treatment','treatmentDelay','adherence','arf'): raise ValueError('Unknown outcome')
    evaluation=None
    if chosen:
        launch=chosen['date']
        first=month_shift(launch, 1)  # Exclude the transition month.
        post=[month_shift(first,i) for i in range(size)]
        pre=[month_shift(m,-12) for m in post]
        affected={k for k,v in communities.items() if v['region_id'] in chosen['region_ids'].split(';')}
        ts=[t for t in tests if t['community_id'] in affected]
        if outcome=='arf':
            observations=[r for pid,records in store.register['arf'].items() for r in records
                          if store.patients.get(pid,{}).get('community_id') in affected]
            earliest='2010-01'
        elif outcome=='adherence':
            records=store.con.execute('SELECT patient_id, scheduled_date, given_date FROM app_doses').fetchall()
            observations=[(str(day)[:7], bool(given and str(given)[:10]<=BASELINE))
                          for pid,day,given in records if store.patients.get(pid,{}).get('community_id') in affected]
            earliest='2010-01'
        else:
            observations=ts; earliest='2023-01'
        last=BASELINE[:7]
        if int(BASELINE[-2:])<calendar.monthrange(int(BASELINE[:4]),int(BASELINE[5:7]))[1]: last=month_shift(last,-1)
        usable=[(a,b) for a,b in zip(pre,post) if a>=earliest and b<=last and a<launch[:7]]
        def measure(months, group=None):
            group=affected if group is None else group
            group_tests=[t for t in visible.values() if t['community_id'] in group and t['visit_date']<=BASELINE]
            if outcome=='arf':
                n=sum(r['onset_date'][:7] in months for pid,rs in store.register['arf'].items() for r in rs
                      if store.patients.get(pid,{}).get('community_id') in group)
                population=sum(float(store.communities[c]['population']) for c in group)
                return {'value':round(1000*n/population,2) if months and population and safe_count(n) is not None else None,
                        'numerator':safe_count(n),'denominator':population,'tests':None,'unit':'per 1,000 residents'}
            if outcome=='adherence':
                selected=[bool(given and str(given)[:10]<=BASELINE) for pid,day,given in records
                          if str(day)[:7] in months and store.patients.get(pid,{}).get('community_id') in group]
                n=len(selected); num=sum(selected)
                return {'value':ratio(num,n),'numerator':safe_count(num),'denominator':safe_count(n),'tests':None,'unit':'%'}
            selected=[t for t in group_tests if t['visit_date'][:7] in months]
            if outcome in ('turnaround','treatmentDelay'):
                field='turnaround_hours' if outcome=='turnaround' else 'days_to_treatment'
                vals=[float(t[field]) for t in selected if t[field] is not None and float(t[field])>=0
                      and (outcome=='turnaround' or (t['result_class']=='positive' and t['treated'] is True))]
                return {'value':round(statistics.median(vals),1) if len(vals)>=5 else None,
                        'numerator':None,'denominator':safe_count(len(vals)),'tests':safe_count(len(selected)),'unit':'hours' if outcome=='turnaround' else 'days'}
            denominator=[t for t in selected if t['result_class'] in ('positive','negative')] if outcome=='positivity' else [t for t in selected if t['result_class']=='positive' and t['treated'] is not None]
            num=sum(t['result_class']=='positive' if outcome=='positivity' else t['treated'] is True for t in denominator)
            return {'value':ratio(num,len(denominator)), 'numerator':safe_count(num),
                    'denominator':safe_count(len(denominator)),'tests':safe_count(len(selected)),'unit':'%'}
        before=measure([a for a,b in usable]); after=measure([b for a,b in usable])
        supported=len(usable)>=3 and before['value'] is not None and after['value'] is not None
        # Same jurisdiction and remoteness; never use already-exposed PoCT sites as controls.
        end_month=usable[-1][1] if usable else post[-1]
        jurisdictions={store.communities[c]['state'] for c in affected}
        remoteness={store.communities[c]['remoteness'] for c in affected}
        controls={k for k,v in store.communities.items() if k not in affected and v['state'] in jurisdictions
                  and v['remoteness'] in remoteness and (outcome in ('arf','adherence') or v['in_gas_trial']=='Yes')}
        if chosen['id']=='poct':
            controls={c for c in controls if store.communities[c]['poct_start_date']
                      and store.communities[c]['poct_start_date'][:7]>end_month}
        elif chosen['id']=='custom': controls=set()  # No invented exposure history.
        else:
            exposed=set(chosen['region_ids'].split(';'))
            controls={c for c in controls if store.communities[c]['region_id'] not in exposed}
        cb=measure([a for a,b in usable],controls); ca=measure([b for a,b in usable],controls)
        controlled=supported and len(controls)>=2 and cb['value'] is not None and ca['value'] is not None
        control_change=round(ca['value']-cb['value'],2) if controlled else None
        adjusted=round((after['value']-before['value'])-control_change,2) if controlled else None
        control={'available':controlled,'communities':len(controls),'before':cb,'after':ca,
                 'change':control_change,'differenceInChanges':adjusted,
                 'definition':'Same jurisdiction/remoteness; PoCT begins after the entire comparison window.' if chosen['id']=='poct' else 'Same jurisdiction/remoteness; outside this programme\'s recorded regions. Absence of an exposure record does not prove no exposure.',
                 'reason':'Descriptive difference in changes; pre-trends, unmeasured differences and uncertainty are not established. No causal claim.' if controlled else 'No reliable controlled comparison: needs two eligible comparison communities, three month pairs and sufficient outcomes in all four cells.'}
        evaluation={'id':chosen['id'],'date':launch,'label':chosen['label'],'before':before,'after':after,
                    'months':[{'before':a,'after':b} for a,b in usable], 'requestedMonths':size,
                    'affectedCommunities':len(affected),'available':supported,
                    'change':round(after['value']-before['value'],2) if supported else None,
                    'reason': 'Descriptive, season-matched comparison. See the comparison group before interpreting the change.' if supported else 'Insufficient comparable history or observations. At least three matched months and unsuppressed outcomes are required.',
                    'control':control,
                    'context':[{'label':r['label'],'date':r['date']} for r in initiatives if r['id']!=chosen['id']]}
    last=BASELINE[:7]
    if int(BASELINE[-2:])<calendar.monthrange(int(BASELINE[:4]),int(BASELINE[5:7]))[1]: last=month_shift(last,-1)
    months=[]; m='2023-01'
    while m<=last:
        months.append(m); m=month_shift(m,1)
    values=[sum(t['visit_date'].startswith(m) for t in tests) for m in months]
    plan=forecast(values)
    plan.update({'month':month_shift(last,1),'through':last,'historyMonths':len(months),
                 'recent':[{'month':m,'tests':safe_count(v)} for m,v in zip(months[-12:],values[-12:])],
                 'scope':'All test types; cartridge scenario assumes the chosen share will be PoCT.'})
    return {'interventions':options,'evaluation':evaluation,'plan':plan,
            'alerts':alerts(store,communities,tests,last)}
