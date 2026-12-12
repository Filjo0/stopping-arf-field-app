import { useEffect, useRef, useState } from 'react';
import { Activity, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Database, HeartPulse, Info, Layers3, LoaderCircle, MapPin, Search, ShieldCheck, SlidersHorizontal, TestTubeDiagonal, UsersRound, X } from 'lucide-react';
import AustraliaMap,{ type MapGeometry } from './Map';
import Trend from './Trend';
import {api,post,previewAs,fmt,displayCount,date,resultLabel} from './api';
import type {Bootstrap,Summary,PeopleResponse,Person,InboxItem,Receive,Stats} from './types';

function ResultBadge({value}:{value:string}) {return <span className={`result-badge ${value.replaceAll(' ','-')}`}><i/>{resultLabel(value)}</span>}
function Loading(){return <div className="loading-state"><LoaderCircle size={22} className="spin"/><span>Connecting the records…</span></div>}
function Empty({title,children}:{title:string;children:React.ReactNode}){return <div className="empty-state"><Database size={26}/><h3>{title}</h3><p>{children}</p></div>}

function Pathway({s}:{s:Stats}) {
  return <section className="pathway-section"><div className="section-heading"><div><span className="eyebrow">THE RECORDED PATHWAY</span><h3>From visit to result</h3></div><span className="subtle-label">Visit-level counts</span></div>
    <div className="pathway">{[{name:'Visits',n:s.visits},{name:'Eligible',n:s.eligible},{name:'Tested',n:s.tests},{name:'Valid result',n:s.valid}].map((p,i)=><div key={p.name} className="pathway-step"><span>{p.name}</span><strong>{displayCount(p.n)}</strong><div className="pathway-track"><i style={{width:p.n<0||s.visits<0?0:`${Math.max(3,100*p.n/Math.max(s.visits,1))}%`}}/></div>{i<3&&<ChevronRight size={13}/>}</div>)}</div>
    <div className="followup-line"><span><CheckCheck size={15}/>Follow-up</span><strong>{displayCount(s.completed)} <small>completed of</small> {displayCount(s.referred)} <small>referred</small></strong></div>
    {s.followupUnknown>0&&<p className="chart-note">{displayCount(s.followupUnknown)} referred records have unknown completion.</p>}
  </section>
}

function People({community,revision,onPerson}:{community:string;revision:number;onPerson:(id:string)=>void}) {
  const [data,setData]=useState<PeopleResponse|null>(null);const [error,setError]=useState('');
  const [q,setQ]=useState(''); const [result,setResult]=useState('');const [condition,setCondition]=useState(''); const [followup,setFollowup]=useState(''); const [sort,setSort]=useState('id');const [page,setPage]=useState(1);
  useEffect(()=>{setPage(1)},[q,result,condition,followup,sort,community]);
  useEffect(()=>{const controller=new AbortController();setError('');setData(null);const timer=setTimeout(()=>{
    const params=new URLSearchParams({community,q,result,condition,followup,sort,page:String(page)});
    api<PeopleResponse>(`people?${params}`,controller.signal).then(setData).catch(e=>{if(e.name!=='AbortError')setError(e.message)});
  },q?180:0);return()=>{clearTimeout(timer);controller.abort()}},[community,q,result,condition,followup,sort,page,revision]);
  return <section className="people-section"><div className="section-heading"><div><span className="eyebrow">CONNECTED RECORDS</span><h3>People in this community</h3></div><UsersRound size={19}/></div>
    <p className="section-description">Latest known test across observed history. Unlinked histories stay separate.</p>
    <label className="search-field"><Search size={16}/><input aria-label="Search people by synthetic ID" placeholder="Find a person by ID…" value={q} onChange={e=>setQ(e.target.value)}/>{q&&<button aria-label="Clear person search" onClick={()=>setQ('')}><X size={14}/></button>}</label>
    <div className="person-filters"><select aria-label="Filter by latest test" value={result} onChange={e=>setResult(e.target.value)}><option value="">All test results</option><option value="positive">Detected</option><option value="negative">Not detected</option><option value="no valid result">Unresolved</option><option value="no test">No test</option></select><select aria-label="Filter by recorded history" value={condition} onChange={e=>setCondition(e.target.value)}><option value="">All histories</option><option value="ARF">ARF recorded</option><option value="RHD">RHD recorded</option></select><select aria-label="Filter follow-up" value={followup} onChange={e=>setFollowup(e.target.value)}><option value="">All follow-up</option><option>Open</option><option>Completed</option><option>Unknown</option><option>Not referred</option></select></div>
    <div className="table-topline"><span>{data?`${fmt(data.total)} people`:'Loading…'}</span><label><SlidersHorizontal size={12}/><select aria-label="Sort people" value={sort} onChange={e=>setSort(e.target.value)}><option value="id">ID order</option><option value="recent">Latest test first</option></select></label></div>
    {error?<p className="error-text" role="alert">{error}</p>:!data?<Loading/>:!data.people.length?<Empty title="No matching records">Try clearing a filter or searching another ID.</Empty>:<><div className="table-wrap"><table className="people-table"><thead><tr><th>Person ID</th><th>Latest recorded test</th><th aria-label="Open record"/></tr></thead><tbody>{data.people.map(p=><tr key={p.id}><td><button className="person-link" onClick={()=>onPerson(p.id)}>{p.id}</button></td><td><ResultBadge value={p.latestResult}/><small>{p.latestDate?date(p.latestDate):'No linked testing record'}</small></td><td><button aria-label={`Open ${p.id}`} className="icon-button" onClick={()=>onPerson(p.id)}><ArrowUpRight size={15}/></button></td></tr>)}</tbody></table></div><div className="pagination"><span>Page {data.page} of {data.pages}</span><div><button aria-label="Previous people page" disabled={page<=1} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={16}/></button><button aria-label="Next people page" disabled={page>=data.pages} onClick={()=>setPage(p=>p+1)}><ChevronRight size={16}/></button></div></div></>}
  </section>
}

function PersonDetail({id,revision,onBack}:{id:string;revision:number;onBack:()=>void}) {
  const [person,setPerson]=useState<Person|null>(null);const [error,setError]=useState('');const [limit,setLimit]=useState(10);
  useEffect(()=>{setPerson(null);setLimit(10);setError('');const c=new AbortController();api<Person>(`person/${id}`,c.signal).then(setPerson).catch(e=>{if(e.name!=='AbortError')setError(e.message)});return()=>c.abort()},[id,revision]);
  if(error)return <Empty title="Record unavailable">{error}</Empty>;
  if(!person)return <Loading/>;
  const t=person.latest;
  return <div className="person-detail"><button className="back-link" onClick={onBack}><ArrowLeft size={14}/>Community records</button><div className="person-heading"><div className="avatar"><UsersRound size={24}/></div><div><span className="eyebrow">SYNTHETIC PERSON</span><h2>{person.id}</h2><p>Age band {person.ageBand}</p></div></div>
    <div className="person-context"><MapPin size={15}/><span>{person.community.community_name}<small>{person.community.clinic_name}</small></span></div>
    <div className="identity-links"><span>{person.source}</span>{person.participantIds.map(id=><span key={id}>{id}</span>)}{person.history.map(h=><span className="history-tag" key={h}>{h} recorded</span>)}</div>
    {!person.patientId&&<p className="chart-note"><Info size={13}/>No linked register record. This does not establish absence of ARF or RHD.</p>}
    <section className="latest-card"><div className="section-heading"><span className="eyebrow">LATEST RECORDED TEST</span>{t&&<span className="subtle-label">{date(t.visit_date)}</span>}</div>{t?<><ResultBadge value={t.result_class}/><p>{t.test_type} · {t.test_id}{t.was_repeated?' · repeat run':''}</p><dl><div><dt>Treatment</dt><dd>{t.treated===null?'Not yet recorded':t.treated?'Recorded':'Recorded as not treated'}</dd></div><div><dt>Follow-up referral</dt><dd>{t.referred===null?'Not yet recorded':t.referred?'Referred':'Not referred'}</dd></div><div><dt>Follow-up completion</dt><dd>{t.follow_up_completed===null?'Unknown':t.follow_up_completed?'Completed':'Not recorded as completed'}</dd></div>{t.lab_culture_result&&<div><dt>Laboratory comparator</dt><dd>{t.lab_culture_result}</dd></div>}</dl>{t.result_resolution_status==='unresolved'&&<div className="notice"><Info size={14}/>Instrument result unresolved. Review the testing record; this is not a negative result.</div>}{t.demo_received&&<div className="demo-note"><Activity size={14}/>Received in the simulated replay. Later source outcomes are withheld.</div>}</>:<p>No testing record is linked to this person.</p>}</section>
    <section className="timeline-section"><div className="section-heading"><div><span className="eyebrow">IN ORDER</span><h3>Recorded history</h3></div><span className="subtle-label">Most recent first</span></div>{!person.events.length?<p className="muted">No dated events in the observed period.</p>:<ol className="timeline">{person.events.slice(0,limit).map(e=><li key={e.id}><span className={`timeline-dot ${e.type}`}>{e.type==='test'?<TestTubeDiagonal size={13}/>:e.type==='treatment'?<Check size={13}/>:<HeartPulse size={13}/>}</span><time>{date(e.date)}</time><strong>{e.title}{e.demo&&<span className="tiny-demo">REPLAY</span>}</strong><p>{e.detail}</p></li>)}</ol>}{person.events.length>limit&&<button className="text-button" onClick={()=>setLimit(n=>n+15)}>Show earlier history <ChevronDown size={14}/></button>}</section>
    {person.doses.length>0&&<details className="disclosure"><summary>Historical injection records <ChevronDown size={14}/></summary><div className="dose-summary">{person.doses.map(d=><div key={d.status}><strong>{fmt(d.count)}</strong><span>{d.status}</span></div>)}</div><p className="chart-note">Historical records through 31 Oct 2025, not a current dosing schedule.</p></details>}
  </div>
}

function Inbox({onClose,onImported,revision}:{onClose:()=>void;onImported:(result:Receive)=>void;revision:number}) {
  const ref=useRef<HTMLDialogElement>(null);const [items,setItems]=useState<InboxItem[]>([]);const [selected,setSelected]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [result,setResult]=useState<Receive|null>(null);
  useEffect(()=>{ref.current?.showModal()},[]);
  useEffect(()=>{api<InboxItem[]>('inbox').then(a=>{setItems(a);setSelected(s=>s||a[0]?.testId||'')}).catch(e=>setError(e.message))},[revision]);
  const item=items.find(i=>i.testId===selected);
  async function receive(){if(!item)return;setBusy(true);setError('');try{const r=await post<Receive>('receive',{testId:item.testId,messageId:item.messageId});setResult(r);onImported(r);setItems(await api<InboxItem[]>('inbox'))}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
  return <dialog className="inbox-dialog" ref={ref} onCancel={onClose}><div className="dialog-top"><div className="dialog-icon"><ArrowDownToLine size={21}/></div><button className="icon-button" aria-label="Close result inbox" onClick={onClose}><X size={20}/></button></div><span className="eyebrow">SIMULATED INSTRUMENT FEED</span><h2>One result. A connected record.</h2><p className="section-description">Receive a result for an existing participant. Sample IDs connect the analyser to the clinic record.</p>
    <div className="inbox-layout"><div className="sample-list" role="group" aria-label="Pending samples">{items.map(i=><button className={`sample-choice ${selected===i.testId?'selected':''}`} key={i.testId} onClick={()=>{setSelected(i.testId);setResult(null)}}><TestTubeDiagonal size={17}/><span><strong>{i.sampleId}</strong><small>{i.community}</small></span><span className={`sample-status ${i.status==='received'?'received':''}`}>{i.status==='received'?<CheckCheck size={15}/>:i.status==='repeat ready'?'Repeat':'Ready'}</span></button>)}</div><div className="sample-preview">{item?<><span className="eyebrow">LINKED CLINIC RECORD</span><h3>{item.personId}</h3><dl><div><dt>Community</dt><dd>{item.community}</dd></div><div><dt>Collection date</dt><dd>{date(item.date)}</dd></div><div><dt>Sample / run</dt><dd>{item.sampleId} / {item.runSequence}</dd></div></dl><div className="instrument-state"><span className="live-dot"/><span>{item.status==='received'?'Message already received':item.status==='repeat ready'?'Repeat-run message available':'Result message ready to receive'}</span></div><p className="chart-note">Results are revealed on receipt. Treatment and follow-up are not automatically populated.</p></>:<p>No samples for this clinic. Choose a clinic marked “replay” to try the inbox.</p>}</div></div>
    {error&&<p role="alert" className="error-text">{error}</p>}{result&&<div role="status" className={`import-result ${result.duplicate?'duplicate':''}`}><ShieldCheck size={18}/><div><strong>{result.duplicate?'Duplicate safely ignored':result.interpretation}</strong><p>{result.message}</p></div>{!result.duplicate&&<button onClick={()=>{onImported({...result,message:'open'});onClose()}}>View person <ArrowUpRight size={14}/></button>}</div>}
    <div className="dialog-footer"><span><Database size={13}/>Synthetic data only · local replay</span><button className="primary-button" disabled={!item||busy} onClick={receive}>{busy?<LoaderCircle className="spin" size={16}/>:<ArrowDownToLine size={16}/>} {item?.status==='received'?'Resend to test deduplication':item?.status==='repeat ready'?'Receive repeat run':'Receive result'}</button></div>
  </dialog>
}

function Workspace({clinic,initialState}:{clinic:string;initialState:string}){
  const canSeePeople = (id:string) => !!clinic && id===clinic;
  const [boot,setBoot]=useState<Bootstrap|null>(null);const [geometry,setGeometry]=useState<MapGeometry|null>(null);
  const [summary,setSummary]=useState<Summary|null>(null);const [state,setState]=useState(initialState);const [community,setCommunity]=useState(clinic);const [person,setPerson]=useState('');const [period,setPeriod]=useState('last12');const [tab,setTab]=useState<'overview'|'people'>('overview');
  const [revision,setRevision]=useState(0);const [error,setError]=useState('');const [loading,setLoading]=useState(true);const [inbox,setInbox]=useState(false);const [search,setSearch]=useState('');const [info,setInfo]=useState(false);const [resetConfirm,setResetConfirm]=useState(false);const [toast,setToast]=useState('');
  const panel=useRef<HTMLElement>(null);
  useEffect(()=>{Promise.all([api<Bootstrap>('bootstrap'),api<MapGeometry>('geometry')]).then(([b,g])=>{setBoot(b);setGeometry(g)}).catch(e=>{setError(e.message);setLoading(false)})},[]);
  useEffect(()=>{const c=new AbortController();setLoading(true);setError('');const p=new URLSearchParams({state,community,period});api<Summary>(`summary?${p}`,c.signal).then(s=>{setSummary(s);setLoading(false)}).catch(e=>{if(e.name!=='AbortError'){setError(e.message);setLoading(false)}});return()=>c.abort()},[state,community,period,revision]);
  useEffect(()=>{panel.current?.scrollTo({top:0,behavior:'smooth'})},[state,community,person,tab]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),5000);return()=>clearTimeout(t)},[toast]);
  function chooseState(id:string){setState(id);setCommunity('');setPerson('');setTab('overview');setSearch('')}
  function chooseCommunity(id:string){const c=boot?.communities.find(x=>x.community_id===id);if(!c)return;setState(c.state);setCommunity(id);setPerson('');setTab('overview');setSearch('')}
  async function refresh(){setRevision(n=>n+1);setBoot(await api<Bootstrap>('bootstrap'))}
  function imported(r:Receive){if(r.message==='open'&&r.communityId&&r.personId){chooseCommunity(r.communityId);setPerson(r.personId);return}refresh();setToast(r.message)}
  async function reset(){try{await post('reset',{});await refresh();setResetConfirm(false);setToast('Replay reset. The historical baseline is unchanged.')}catch(e){setToast((e as Error).message)}}
  const searched=boot?.communities.filter(c=>c.community_name.toLowerCase().includes(search.toLowerCase())||c.community_id.toLowerCase().includes(search.toLowerCase())).slice(0,7)||[];
  const communityData=boot?.communities.find(c=>c.community_id===community);
  const isCovered=!state||boot?.states.find(s=>s.id===state)?.hasData;
  return <div className="app-shell">
    <header className="app-header"><button className="brand" onClick={()=>chooseState('')} aria-label="Fieldwork home"><span className="brand-mark"><HeartPulse size={24} strokeWidth={1.8}/></span><span>fieldwork<small>STREP A OBSERVATORY</small></span></button><div className="header-search"><Search size={16}/><input aria-label="Find a community" placeholder="Find a community…" value={search} onChange={e=>setSearch(e.target.value)}/><kbd>⌕</kbd>{search&&<div className="search-results">{searched.length?searched.map(c=><button key={c.community_id} onClick={()=>chooseCommunity(c.community_id)}><MapPin size={14}/><span>{c.community_name}<small>{c.state} · {c.community_id}</small></span><ArrowUpRight size={14}/></button>):<p>No matching communities</p>}</div>}</div><div className="header-actions"><span className="synthetic-pill"><span/>Synthetic workspace</span>{clinic&&<button className="inbox-button" onClick={()=>setInbox(true)}><ArrowDownToLine size={16}/>Result inbox{boot&&<span>{boot.inboxCount}</span>}</button>}<button className="icon-button" aria-label="About this workspace" aria-expanded={info} onClick={()=>setInfo(x=>!x)}><CircleHelp size={19}/></button></div></header>
    <div className="context-bar"><nav aria-label="Breadcrumb"><button onClick={()=>chooseState('')}><Layers3 size={14}/>Australia</button>{state&&<><ChevronRight size={12}/><button onClick={()=>chooseState(state)}>{state}</button></>}{community&&<><ChevronRight size={12}/><button onClick={()=>{setPerson('');setTab('overview')}}>{communityData?.community_name}</button></>}{person&&<><ChevronRight size={12}/><span>{person}</span></>}</nav><div className="period-control"><CalendarDays size={14}/><select aria-label="Observation period" value={period} onChange={e=>setPeriod(e.target.value)}><option value="last12">Last 12 months</option><option value="last3">Last 3 months</option><option value="all">All observed history</option>{period.match(/^\d{4}-\d{2}$/)&&<option value={period}>{new Date(period+'-15').toLocaleDateString('en-AU',{month:'long',year:'numeric'})}</option>}</select><span className="period-date">Through {date(boot?.observedThrough||'2025-10-31')}</span></div></div>
    {info&&<div className="info-banner"><Info size={18}/><div><strong>A synthetic staff demonstration, not a clinical system.</strong><p>The historical baseline ends 31 Oct 2025. The inbox replays selected later results locally. No diagnosis, risk scoring, or real patient data. Laundry and weather measurements are not available. Counts of 1–4 are masked; individual records are synthetic staff-demo records.</p>{clinic&&<div className="reset-row">{resetConfirm?<><span>Remove only simulated imports?</span><button onClick={reset}>Reset replay</button><button onClick={()=>setResetConfirm(false)}>Cancel</button></>:<button onClick={()=>setResetConfirm(true)}>Reset simulated imports</button>}</div>}</div><button className="icon-button" aria-label="Close workspace information" onClick={()=>setInfo(false)}><X size={17}/></button></div>}
    <main className="workspace"><section className="map-panel" aria-label="Geographic explorer">{boot&&geometry?<AustraliaMap geometry={geometry} states={boot.states} points={summary?.communities||[]} state={state} community={community} onState={chooseState} onCommunity={chooseCommunity}/>:<Loading/>}<div className="simulation-note"><span className="live-dot"/><span>31 Oct 2025 baseline + simulated results</span><span className="local-indicator"><ShieldCheck size={12}/>Local workspace</span></div></section>
    <aside className="detail-panel" ref={panel} aria-label="Selected area details">
      {error?<div className="panel-content"><Empty title="Couldn’t connect to the records">{error} Make sure the local data server is running.</Empty><button className="primary-button" onClick={()=>window.location.reload()}>Try again</button></div>:person&&canSeePeople(community)?<PersonDetail id={person} revision={revision} onBack={()=>{setPerson('');setTab('people')}}/>:!summary||!boot?<Loading/>:<div className={`panel-content ${loading?'refreshing':''}`} aria-busy={loading}>
      <div className="panel-heading"><div><span className="eyebrow">{community?'COMMUNITY SNAPSHOT':state?'STATE SNAPSHOT':'NETWORK SNAPSHOT'}</span><h2>{community?summary.title:state?summary.title:'The whole picture.'}</h2><p>{community?communityData?.clinic_name:isCovered?`${summary.communityCount} synthetic communities · recorded activity`:'This dataset does not include records for this state.'}</p></div><span className="section-icon">{community?<MapPin size={20}/>:<Activity size={20}/>}</span></div>
      {!isCovered?<Empty title="No dataset coverage">The boundary is shown for context. No records here does not mean no disease. Choose WA, NT, QLD, SA, or NSW.</Empty>:<>
      <div className="metric-row"><div><span>Tests recorded</span><strong>{displayCount(summary.counts.tests)}</strong><small>Across the selected period</small></div><div><span>Positive results</span><strong>{displayCount(summary.counts.positives)}</strong><small>{summary.counts.positivitySuppressed?'Small-count rate hidden':summary.counts.positivity!==null?`${summary.counts.positivity}% of valid tests`:'No valid tests'}</small></div><div><span>Follow-ups open</span><strong>{displayCount(summary.counts.followupOpen)}</strong><small>Among referred visits</small></div></div>
      {canSeePeople(community)&&<div className="detail-tabs"><button className={tab==='overview'?'active':''} onClick={()=>setTab('overview')}><Activity size={14}/>Overview</button><button className={tab==='people'?'active':''} onClick={()=>setTab('people')}><UsersRound size={14}/>People & records</button></div>}
      {tab==='people'&&canSeePeople(community)?<People key={community} community={community} revision={revision} onPerson={setPerson}/>:<>
      <Trend data={summary} onMonth={setPeriod}/><Pathway s={summary.counts}/>
      {community?<>{canSeePeople(community)&&<button className="people-callout" onClick={()=>setTab('people')}><span className="callout-icon"><UsersRound size={21}/></span><span><strong>See the people behind the records</strong><small>Search people, recorded history, and follow-up.</small></span><ArrowRight size={18}/></button>}
      {summary.rollout&&<details className="disclosure"><summary><span><Clock3 size={14}/>Before and after PoCT</span><ChevronDown size={15}/></summary><p className="section-description">Introduced {date(summary.rollout.date)}. Up to 12 months on either side; observation lengths may differ.</p><div className="rollout-comparison"><div><span>Before</span><strong>{summary.rollout.before.labHours??'—'}<small> h</small></strong><small>Median laboratory turnaround · {displayCount(summary.rollout.before.tests)} tests</small></div><ArrowRight size={18}/><div><span>After</span><strong>{summary.rollout.after.poctHours??'—'}<small> h</small></strong><small>Median PoCT turnaround · {displayCount(summary.rollout.after.tests)} tests</small></div></div><p className="chart-note">Different test types and observation periods. A descriptive comparison, not proof of an intervention effect.</p></details>}
      </>:<section className="community-section"><div className="section-heading"><div><span className="eyebrow">EXPLORE A LITTLE CLOSER</span><h3>{state?'Communities':'Start with a state'}</h3></div><span className="subtle-label">Alphabetical</span></div>{state?<div className="community-list">{summary.communities.map(c=><button key={c.id} onClick={()=>chooseCommunity(c.id)}><span className="community-mini-icon"><MapPin size={14}/></span><span><strong>{c.name}</strong><small>{c.programme?c.clinic:'Register records only'}</small></span><ChevronRight size={15}/></button>)}</div>:<div className="state-list">{boot.states.filter(s=>s.hasData).sort((a,b)=>a.name.localeCompare(b.name)).map(s=><button key={s.id} onClick={()=>chooseState(s.id)}><span className="state-code">{s.id}</span><span>{s.name}</span><ArrowUpRight size={15}/></button>)}</div>}</section>}
      {summary.markers.length>0&&<details className="disclosure"><summary><span>Recorded programme changes</span><ChevronDown size={14}/></summary>{summary.markers.map(m=><div className="initiative" key={m.label}><span>{date(m.date)}</span><strong>{m.label}</strong></div>)}<p className="chart-note">Invented initiatives. No laundry-use, rainfall, or temperature measurements are available.</p></details>}
      </>}
      <footer className="panel-footer"><ShieldCheck size={13}/><span>Synthetic records · Hidden includes small counts and related values.</span></footer>
      </>}
      </div>}
    </aside></main>
    {inbox&&<Inbox onClose={()=>setInbox(false)} onImported={imported} revision={revision}/>}
    {toast&&<div className="toast" role="status"><Check size={17}/>{toast}<button aria-label="Dismiss notification" onClick={()=>setToast('')}><X size={14}/></button></div>}
  </div>
}


function ReviewQueue(){
  const [rows,setRows]=useState<{test:string;issues:string[]}[]|null>(null)
  const [filter,setFilter]=useState('')
  const [error,setError]=useState('')
  useEffect(()=>{const c=new AbortController()
    api<NonNullable<typeof rows>>('flags',c.signal).then(setRows).catch(e=>{if(!c.signal.aborted)setError(e.message)})
    return ()=>c.abort()
  },[])
  const shown=rows?.filter(r=>!filter||r.issues.includes(filter))
  return <main className="role-page"><span className="eyebrow">FIELDWORK · COORDINATOR</span>
    <h1>Records for review</h1><p>Check with the clinic before interpreting a documentation gap. Includes simulated imports.</p>
    {error?<p role="alert">{error}</p>:!shown?<Loading/>:<>
      <label>Review reason <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All flags</option>
        {[...new Set(rows?.flatMap(r=>r.issues))].map(issue=><option key={issue}>{issue}</option>)}</select></label>
      <p>{fmt(shown.length)} flagged test records</p>
      <table><thead><tr><th>Test ID</th><th>Review reason</th></tr></thead><tbody>
        {shown.map(r=><tr key={r.test}><td>{r.test}</td><td>{r.issues.join(' · ')}</td></tr>)}
      </tbody></table></>}
  </main>
}

type Released = {scope:string;period:string;final_text:string;approved_at:string}
function CommunityReports(){
  const [rows,setRows]=useState<Released[]>([])
  const [error,setError]=useState('')
  async function load(file?:File) {
    setError('');setRows([])
    if(!file)return
    try{
      const data=JSON.parse(await file.text())
      if(data.format!=='fieldwork-community-v1'||!Array.isArray(data.summaries)||!data.summaries.length||
        !data.summaries.every((r:Released)=>r&&Object.keys(r).length===4&&
          [r.scope,r.period,r.final_text,r.approved_at].every(x=>typeof x==='string'&&x.trim())&&Number.isFinite(Date.parse(r.approved_at))))throw Error()
      setRows(data.summaries)
    }catch{setError('Select a community summary export from Clinic view. Internal logs are not supported.')}
  }
  return <main className="role-page"><span className="eyebrow">FIELDWORK · COMMUNITY</span>
    <h1>Approved summaries</h1><p>Open a community release from Clinic view. The file stays on this device. This prototype cannot authenticate the approval.</p>
    <input type="file" aria-label="Open approved summaries" accept=".json" onChange={e=>load(e.target.files?.[0])}/>
    {error&&<p role="alert">{error}</p>}
    {rows.map((r,i)=><article key={i}><h2>{r.scope}</h2><p>{r.period} · Approved {date(r.approved_at)}</p><p>{r.final_text}</p></article>)}
  </main>
}

export default function App(){
  const [role,setRole]=useState('public')
  const [clinic,setClinic]=useState('')
  const [locations,setLocations]=useState<Bootstrap|null>(null)
  const [error,setError]=useState('')
  function switchRole(next:string,id=''){
    previewAs(next,id);setRole(next);setClinic(id);setError('')
    if(next==='nurse'&&!locations)api<Bootstrap>('bootstrap').then(setLocations).catch(e=>setError(e.message))
  }
  const selected=locations?.communities.find(c=>c.community_id===clinic)
  return <>
    <div className="role-strip">
      <label>Signed in as (prototype) <select value={role} onChange={e=>switchRole(e.target.value)}>
        <option value="public">Public health</option><option value="nurse">Clinic nurse / AHP</option>
        <option value="coordinator">Coordinator</option><option value="community">Community</option>
      </select></label>
      {role==='nurse'&&<label>Clinic <select value={clinic} onChange={e=>switchRole('nurse',e.target.value)}>
        <option value="">Choose a community</option>
        {locations?.communities.slice().sort((a,b)=>a.community_name.localeCompare(b.community_name)).map(c=>
          <option key={c.community_id} value={c.community_id}>{c.community_name}{locations.replayClinics?.includes(c.community_id)?' · replay':''}</option>)}
      </select></label>}
      <span>Synthetic demo · 31 Oct 2025 replay baseline · No authentication or real access control</span>
    </div>
    {role==='coordinator'?<ReviewQueue/>:role==='community'?<CommunityReports/>:
      role==='nurse'&&!selected?<main className="role-page"><h2>Choose your clinic</h2><p>{error||'Select a community above to see its records. Clinics marked “replay” have analyser samples.'}</p></main>:
      <Workspace key={role+clinic} clinic={clinic} initialState={selected?.state||''}/>}
  </>
}
