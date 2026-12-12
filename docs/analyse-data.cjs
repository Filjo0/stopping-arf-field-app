// Read-only, dependency-free analysis of the supplied synthetic dataset.
const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, '..', 'strep-a-synthetic', 'data');
function csv(name) {
  const s = fs.readFileSync(path.join(base, name + '.csv'), 'utf8');
  const rows = []; let row = [], value = '', quoted = false;
  for (let i=0;i<s.length;i++) {
    const c=s[i];
    if(c==='"') { if(quoted && s[i+1]==='"') {value+='"';i++;} else quoted=!quoted; }
    else if(c===','&&!quoted) {row.push(value);value='';}
    else if(c==='\n'&&!quoted) {row.push(value.replace(/\r$/,''));rows.push(row);row=[];value='';}
    else value+=c;
  }
  if(value||row.length){row.push(value.replace(/\r$/,''));rows.push(row);}
  const headers=rows.shift();
  return rows.map(r=>Object.fromEntries(headers.map((k,i)=>[k,r[i]])));
}
const names=['regions','communities','population','patients','arf_episodes','rhd_diagnoses','prophylaxis_doses','echocardiograms','surgery','initiatives','gas_participants','gas_visits','gas_tests','gas_poct_runs','gas_treatment','gas_outcomes','monthly_counts','adherence_summary'];
const d=Object.fromEntries(names.map(n=>[n,csv(n)]));
const index=(rows,key)=>new Map(rows.map(r=>[r[key],r]));
const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=typeof key==='function'?key(r):r[key];if(!m.has(k))m.set(k,[]);m.get(k).push(r);}return m;};
const count=(rows,key)=>Object.fromEntries([...group(rows,key)].map(([k,a])=>[k,a.length]));
const round=n=>Number.isFinite(n)?+n.toFixed(2):null;
const pct=(a,b)=>round(a/b*100);
const mean=a=>round(a.reduce((s,x)=>s+x,0)/a.length);
const median=a=>{a=[...a].sort((a,b)=>a-b);return a.length?round((a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2):null;};
const days=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000;
const yr=s=>s.slice(0,4);
const p=index(d.patients,'patient_id'), c=index(d.communities,'community_id'), v=index(d.gas_visits,'visit_id'), g=index(d.gas_participants,'participant_id');
const tx=index(d.gas_treatment,'visit_id'), out=index(d.gas_outcomes,'visit_id'), testByVisit=index(d.gas_tests,'visit_id');
const arfByP=group(d.arf_episodes,'patient_id'), echoByP=group(d.echocardiograms,'patient_id'), doseByP=group(d.prophylaxis_doses,'patient_id');
const final=t=>t.result_2_if_repeat||t.result_1;
const positive='Strep A detected', negative='Strep A not detected';
function testSummary(a){const treated=a.filter(t=>tx.get(t.visit_id)?.treated_for_gas_skin_infection==='Yes');const valid=a.filter(t=>[positive,negative].includes(final(t)));const paired=valid.filter(t=>t.test_type==='PoCT'&&t.lab_culture_result);let tp=0,tn=0,fp=0,fn=0;for(const t of paired){if(final(t)===positive){if(t.lab_culture_result===positive)tp++;else fp++;}else if(t.lab_culture_result===positive)fn++;else tn++;}
 return {n:a.length,positive:valid.filter(t=>final(t)===positive).length,valid:valid.length,positivePct:pct(valid.filter(t=>final(t)===positive).length,valid.length),firstFailed:a.filter(t=>![positive,negative].includes(t.result_1)).length,finalFailed:a.length-valid.length,protocolDeviation:a.filter(t=>t.collected_according_to_protocol==='No').length,meanHours:mean(a.map(t=>+t.result_turnaround_hours)),medianHours:median(a.map(t=>+t.result_turnaround_hours)),treated:treated.length,meanDaysToTreatment:mean(treated.map(t=>+tx.get(t.visit_id).days_to_treatment)),sameDayTreatmentPct:pct(treated.filter(t=>tx.get(t.visit_id).days_to_treatment==='0').length,treated.length),followupPct:pct(a.filter(t=>out.get(t.visit_id)?.follow_up_completed==='Yes').length,a.length),paired:paired.length,tp,tn,fp,fn,sensitivity:pct(tp,tp+fn),specificity:pct(tn,tn+fp)};
}
const result={scope:Object.fromEntries(names.map(n=>[n,d[n].length]))};
result.yearly=Array.from({length:16},(_,i)=>String(2010+i)).map(y=>{const a=d.arf_episodes.filter(r=>yr(r.onset_date)===y),ai=a.filter(r=>p.get(r.patient_id).indigenous_status==='Indigenous'),pop=d.population.filter(r=>r.year===y&&r.indigenous_status==='Indigenous').reduce((s,r)=>s+ +r.population,0),ad=d.adherence_summary.filter(r=>r.year===y),ds=d.prophylaxis_doses.filter(r=>yr(r.scheduled_date)===y);return {year:y,arf:a.length,recurrent:a.filter(r=>r.episode_type==='Recurrent').length,indigenousArf:ai.length,indigenousRate:round(ai.length/pop*1e5),rhd:d.rhd_diagnoses.filter(r=>yr(r.diagnosis_date)===y).length,deaths:d.patients.filter(r=>yr(r.death_date)===y).length,surgery:d.surgery.filter(r=>yr(r.surgery_date)===y).length,scheduled:ds.length,givenPct:pct(ds.filter(r=>r.given_date).length,ds.length),patients80Pct:pct(ad.filter(r=>r.met_80pct_target==='Y').length,ad.length),visits:d.gas_visits.filter(r=>yr(r.visit_date)===y).length};});
const ageBand=n=>n<5?'0-4':n<15?'5-14':n<25?'15-24':n<35?'25-34':n<45?'35-44':'45+';
result.arfAge=[...group(d.arf_episodes,r=>ageBand(+r.age_at_onset))].map(([age,a])=>({age,n:a.length,recurrentPct:pct(a.filter(r=>r.episode_type==='Recurrent').length,a.length)}));
result.arfSex=count(d.arf_episodes,r=>p.get(r.patient_id).sex);
result.arfCertainty=count(d.arf_episodes,'diagnosis_certainty');
result.arfFeatures=Object.fromEntries(['carditis','polyarthritis','chorea'].map(k=>[k,count(d.arf_episodes,k)]));
result.months=Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')).map(m=>({month:m,arf:d.arf_episodes.filter(r=>r.onset_date.slice(5,7)===m).length,...testSummary(d.gas_tests.filter(r=>r.sample_collection_date.slice(5,7)===m))}));
const gaps=[];for(const a of arfByP.values()){a.sort((a,b)=>a.onset_date.localeCompare(b.onset_date));for(let i=1;i<a.length;i++)gaps.push(days(a[i].onset_date,a[i-1].onset_date));}
result.recurrence={episodesPerPatient:count([...arfByP.values()],a=>a.length),medianGapDays:median(gaps),minGap:Math.min(...gaps),maxGap:Math.max(...gaps)};
const rhdGaps=[];let rhdNoPrior=0,rhdAfter=0,rhdSameDay=0,rhdBefore=0;for(const r of d.rhd_diagnoses){const a=arfByP.get(r.patient_id)||[];const prior=a.filter(x=>x.onset_date<r.diagnosis_date);if(prior.length){rhdAfter++;rhdGaps.push(days(r.diagnosis_date,prior[0].onset_date));}else if(a.some(x=>x.onset_date===r.diagnosis_date))rhdSameDay++;else if(a.length)rhdBefore++;else rhdNoPrior++;}
result.rhdSequence={afterRecordedArf:rhdAfter,sameDay:rhdSameDay,beforeAllRecordedArf:rhdBefore,noRecordedArf:rhdNoPrior,medianDaysFirstArfToRhd:median(rhdGaps),severity:count(d.rhd_diagnoses,'severity_at_diagnosis')};
const severity={Mild:1,Moderate:2,Severe:3};let transitions={},latestMismatch=0,progressionGaps=[];for(const [id,all]of echoByP){const a=all.filter(r=>r.severity_finding).sort((a,b)=>a.echo_date.localeCompare(b.echo_date));if(!a.length)continue;const first=a[0],last=a.at(-1),key=first.severity_finding+' → '+last.severity_finding;transitions[key]=(transitions[key]||0)+1;if(p.get(id).current_priority!==last.priority)latestMismatch++;const next=a.find(r=>severity[r.severity_finding]>severity[first.severity_finding]);if(next)progressionGaps.push(days(next.echo_date,first.echo_date));}
const rhd=index(d.rhd_diagnoses,'patient_id');
result.echo={firstToLast:transitions,currentPriorityDiffersFromLatestEcho:latestMismatch,medianDaysToFirstObservedWorsening:median(progressionGaps)};
result.surgery={types:count(d.surgery,'procedure_type'),medianDaysAfterRhdDiagnosis:median(d.surgery.map(r=>days(r.surgery_date,rhd.get(r.patient_id).diagnosis_date))),beforeRhd:d.surgery.filter(r=>r.surgery_date<rhd.get(r.patient_id).diagnosis_date).length,diagnosisSeverity:count(d.surgery,r=>rhd.get(r.patient_id).severity_at_diagnosis)};
result.prophylaxis={status:count(d.prophylaxis_doses,'status'),interval:count(d.prophylaxis_doses,'interval_days'),delayDays:count(d.prophylaxis_doses.filter(r=>r.given_date),r=>days(r.given_date,r.scheduled_date)),deliveryBand:count(d.adherence_summary,'delivery_band')};
// A descriptive event-level view, restricted to episodes with at least 90 preceding days of register observation.
result.recurrentPriorDoses={};for(const r of d.arf_episodes.filter(r=>r.episode_type==='Recurrent'&&days(r.onset_date,p.get(r.patient_id).register_entry_date)>=90)){const a=(doseByP.get(r.patient_id)||[]).filter(x=>{const gap=days(r.onset_date,x.scheduled_date);return gap>0&&gap<=90;});const key=!a.length?'no scheduled doses in prior 90 days':a.some(x=>!x.given_date||x.given_date>=r.onset_date)?'at least one preceding dose not given before onset':'all preceding doses given before onset';result.recurrentPriorDoses[key]=(result.recurrentPriorDoses[key]||0)+1;}
result.testing={byYear:[...group(d.gas_tests,t=>yr(t.sample_collection_date))].map(([year,a])=>({year,...testSummary(a)})),byType:[...group(d.gas_tests,'test_type')].map(([type,a])=>({type,...testSummary(a)})),byDiagnosis:[...group(d.gas_tests,t=>v.get(t.visit_id).diagnosis)].map(([diagnosis,a])=>({diagnosis,...testSummary(a)})),byProtocol:[...group(d.gas_tests.filter(t=>t.test_type==='PoCT'),'collected_according_to_protocol')].map(([protocol,a])=>({protocol,...testSummary(a)})),byDeviation:[...group(d.gas_tests.filter(t=>t.test_type==='PoCT'&&t.protocol_deviation_detail),'protocol_deviation_detail')].map(([deviation,a])=>({deviation,...testSummary(a)})),byRecruitment:[...group(d.gas_tests,t=>v.get(t.visit_id).recruitment_source)].map(([source,a])=>({source,...testSummary(a)}))};
result.testing.resultTreatment=[...group(d.gas_tests,t=>final(t))].map(([result,a])=>({result,...testSummary(a)}));
result.testing.repeatTransitions=count(d.gas_tests.filter(t=>t.result_2_if_repeat),t=>t.result_1+' → '+t.result_2_if_repeat);
result.testing.referralFollowup=[...group(d.gas_treatment,'referred_for_follow_up')].map(([referred,a])=>({referred,n:a.length,completed:a.filter(r=>out.get(r.visit_id).follow_up_completed==='Yes').length}));
result.testing.adverse={reported:d.gas_outcomes.filter(r=>r.adverse_event_reported==='Yes').length,logMissing:d.gas_outcomes.filter(r=>r.adverse_event_reported==='Yes'&&r.adverse_event_log_completed!=='Yes').length};
result.testing.repeatParticipants=count([...group(d.gas_visits,'participant_id').values()],a=>a.length);
result.testing.mobility={differentResidenceAndStay:d.gas_participants.filter(r=>r.community_of_residence!==r.community_currently_staying_in).length,multiClinicParticipants:[...group(d.gas_visits,'participant_id').values()].filter(a=>new Set(a.map(r=>r.community_id)).size>1).length};
const linked=d.arf_episodes.filter(r=>r.preceding_gas_visit_id);result.linkedArf=linked.map(r=>{let visit=v.get(r.preceding_gas_visit_id),t=testByVisit.get(visit.visit_id),treat=tx.get(visit.visit_id);return {episode:r.episode_id,visit:visit.visit_id,days:days(r.onset_date,visit.visit_date),episodeType:r.episode_type,diagnosis:visit.diagnosis,testType:t?.test_type,result:t?final(t):'no test',lab:t?.lab_culture_result,treated:treat?.treated_for_gas_skin_infection,daysToTreatment:treat?.days_to_treatment};});
result.linkedArfSummary={n:linked.length,days:count(result.linkedArf,'days'),diagnosis:count(result.linkedArf,'diagnosis'),testType:count(result.linkedArf,'testType'),result:count(result.linkedArf,'result'),treated:count(result.linkedArf,'treated'),episodeType:count(result.linkedArf,'episodeType')};
// Explicit 24-month windows immediately before/after each initiative start.
result.initiatives=d.initiatives.map(r=>{const ids=new Set(r.region_ids.split(';'));let start=r.start_date,before=new Date(start),after=new Date(start);before.setUTCFullYear(before.getUTCFullYear()-2);after.setUTCFullYear(after.getUTCFullYear()+2);const bounds=[before.toISOString().slice(0,10),start,after.toISOString().slice(0,10)];const windows=[];for(let i=0;i<2;i++){let low=bounds[i],high=bounds[i+1];let a=d.arf_episodes.filter(x=>ids.has(p.get(x.patient_id).region_id)&&x.onset_date>=low&&x.onset_date<high);let doses=d.prophylaxis_doses.filter(x=>ids.has(p.get(x.patient_id).region_id)&&x.scheduled_date>=low&&x.scheduled_date<high);let denominators=0;for(const pop of d.population.filter(x=>ids.has(x.region_id)&&x.indigenous_status==='Indigenous')){const y=+pop.year,lo=Math.max(Date.parse(low),Date.parse(y+'-01-01')),hi=Math.min(Date.parse(high),Date.parse((y+1)+'-01-01'));if(hi>lo)denominators+= +pop.population*(hi-lo)/(Date.parse((y+1)+'-01-01')-Date.parse(y+'-01-01'));}let ind=a.filter(x=>p.get(x.patient_id).indigenous_status==='Indigenous');windows.push({from:low,toExclusive:high,arf:a.length,indigenousArf:ind.length,annualIndigenousRate:round(ind.length/denominators*1e5),scheduled:doses.length,givenPct:pct(doses.filter(x=>x.given_date).length,doses.length)});}return {...r,windows};});
// Paired clinic comparisons require >=10 tests on each side of PoCT rollout, within 12 months.
result.rollout=[];for(const community of c.values()){if(!community.poct_start_date)continue;let a=d.gas_tests.filter(t=>v.get(t.visit_id).community_id===community.community_id);let pre=a.filter(t=>{const gap=days(t.sample_collection_date,community.poct_start_date);return gap<0&&gap>=-365;}),post=a.filter(t=>{const gap=days(t.sample_collection_date,community.poct_start_date);return gap>=0&&gap<365;});if(pre.length>=10&&post.length>=10)result.rollout.push({community:community.community_id,pre:testSummary(pre),post:testSummary(post)});}
result.machine={software:[...group(d.gas_poct_runs,'software_version')].map(([version,a])=>({version,n:a.length,failed:a.filter(r=>!['Detected','Not Detected'].includes(r.interpretation)).length})),lots:[...group(d.gas_poct_runs,'tube_lot')].map(([lot,a])=>({lot,n:a.length,failed:a.filter(r=>!['Detected','Not Detected'].includes(r.interpretation)).length})),abort:count(d.gas_poct_runs.filter(r=>r.abort_reason),'abort_reason')};
result.testing.resultTreatment=result.testing.resultTreatment.map(({result,n,treated,meanDaysToTreatment,sameDayTreatmentPct,followupPct})=>({result,n,treated,meanDaysToTreatment,sameDayTreatmentPct,followupPct}));
result.testing.poctShareByYear=[...group(d.gas_tests,t=>yr(t.sample_collection_date))].map(([year,a])=>({year,n:a.length,poct:a.filter(t=>t.test_type==='PoCT').length,poctPct:pct(a.filter(t=>t.test_type==='PoCT').length,a.length)}));
result.testing.positiveTreatmentByType=[...group(d.gas_tests.filter(t=>final(t)===positive),'test_type')].map(([type,a])=>({type,n:a.length,treated:a.filter(t=>tx.get(t.visit_id).treated_for_gas_skin_infection==='Yes').length,medianDaysToTreatment:median(a.filter(t=>tx.get(t.visit_id).treatment_date).map(t=>+tx.get(t.visit_id).days_to_treatment))}));
const visitGaps=[],positiveGaps=[];let repeatedPositiveParticipants=0;
for(const all of group(d.gas_visits,'participant_id').values()){const a=[...all].sort((a,b)=>a.visit_date.localeCompare(b.visit_date));for(let i=1;i<a.length;i++)visitGaps.push(days(a[i].visit_date,a[i-1].visit_date));const pos=a.filter(r=>testByVisit.has(r.visit_id)&&final(testByVisit.get(r.visit_id))===positive);if(pos.length>1)repeatedPositiveParticipants++;for(let i=1;i<pos.length;i++)positiveGaps.push(days(pos[i].visit_date,pos[i-1].visit_date));}
result.testing.repeatIntervals={medianVisitGap:median(visitGaps),sameDayVisitPairs:visitGaps.filter(x=>x===0).length,repeatedPositiveParticipants,medianPositiveGap:median(positiveGaps),positivePairsWithin14Days:positiveGaps.filter(x=>x<=14).length};
result.ageRates=d.population.filter(r=>r.year==='2010'&&r.region_id==='R01'&&r.indigenous_status==='Indigenous').map(b=>{const a=d.arf_episodes.filter(r=>p.get(r.patient_id).indigenous_status==='Indigenous'&&ageBand(+r.age_at_onset)===b.age_band);const personYears=d.population.filter(r=>r.indigenous_status==='Indigenous'&&r.age_band===b.age_band).reduce((s,r)=>s+ +r.population,0);return {age:b.age_band,episodes:a.length,annualRate:round(a.length/personYears*1e5)};});
result.rhdSurgeryBySeverity=[...group(d.rhd_diagnoses,'severity_at_diagnosis')].map(([severity,a])=>{const ids=new Set(a.map(r=>r.patient_id));const n=d.surgery.filter(r=>ids.has(r.patient_id)).length;return {severity,diagnoses:a.length,surgeries:n,pct:pct(n,a.length)};});
// Completeness and chronology checks; discrepancies are flags, not automatic corrections.
result.quality={testsWithDelayedSampleDeviationBelow2h:d.gas_tests.filter(t=>t.protocol_deviation_detail==='Sample delayed more than 2 hours before testing'&&+t.result_turnaround_hours<2).length,
  finalInvalidWithLab:d.gas_tests.filter(t=>![positive,negative].includes(final(t))&&t.lab_culture_result).length,
  arfCertaintyMissing:d.arf_episodes.filter(r=>!r.diagnosis_certainty).length,
  echoSeverityMissing:d.echocardiograms.filter(r=>!r.severity_finding).length,
  diagnosesBeforeRegisterEntry:d.rhd_diagnoses.filter(r=>r.diagnosis_date<p.get(r.patient_id).register_entry_date).length};
const text=JSON.stringify(result,null,2);
if(process.argv[2]) fs.writeFileSync(process.argv[2],text+'\n','utf8'); else console.log(text);
