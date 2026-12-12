import {Compare,Share,focusSection,params,remember,tour} from './Flow';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Database, HeartPulse, Info, Layers3, LoaderCircle, MapPin, Search, ShieldCheck, SlidersHorizontal, TestTubeDiagonal, UsersRound, X } from 'lucide-react';
import AustraliaMap,{ type MapGeometry } from './Map';
import Trend from './Trend';
import Planning from './Planning';
import {api,displayCount,date} from './api';
import type {Bootstrap,Summary,Stats} from './types';

function Loading(){return <div className="loading-state"><LoaderCircle size={22} className="spin"/><span>Connecting the records…</span></div>}
function Empty({title,children}:{title:string;children:React.ReactNode}){return <div className="empty-state"><Database size={26}/><h3>{title}</h3><p>{children}</p></div>}

function Pathway({s}:{s:Stats}) {
  return <section className="pathway-section"><div className="section-heading"><div><span className="eyebrow">THE RECORDED PATHWAY</span><h3>From visit to result</h3></div><span className="subtle-label">Visit-level counts</span></div>
    <div className="pathway">{[{name:'Visits',n:s.visits},{name:'Eligible',n:s.eligible},{name:'Tested',n:s.tests},{name:'Valid result',n:s.valid}].map((p,i)=><div key={p.name} className="pathway-step"><span>{p.name}</span><strong>{displayCount(p.n)}</strong><div className="pathway-track"><i style={{width:p.n<0||s.visits<0?0:`${Math.max(3,100*p.n/Math.max(s.visits,1))}%`}}/></div>{i<3&&<ChevronRight size={13}/>}</div>)}</div>
    <div className="followup-line"><span><CheckCheck size={15}/>Follow-up</span><strong>{displayCount(s.completed)} <small>completed of</small> {displayCount(s.referred)} <small>referred</small></strong></div>
    {s.followupUnknown>0&&<p className="chart-note">{displayCount(s.followupUnknown)} referred records have unknown completion.</p>}
  </section>
}

function AreaStats({s}:{s:Stats}) { return <section className="area-stats"><div className="section-heading"><div><span className="eyebrow">SELECTED AREA & PERIOD</span><h3>Care and testing summary</h3></div></div><div className="aggregate-grid">{[["Positive tests: treatment recorded",displayCount(s.treatedPositive)],["Positive tests: no treatment recorded",displayCount(s.untreatedPositive)],["Positive tests: treatment unknown",displayCount(s.treatmentUnknown)],["Unresolved results",displayCount(s.unresolved)],["Median PoCT turnaround",s.poctHours===null?"Unavailable":s.poctHours+" h"],["Median lab turnaround",s.labHours===null?"Unavailable":s.labHours+" h"]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><p className="chart-note">Counts describe testing episodes, not unique people. Treatment recording does not establish clinical need. Medians require five observations.</p></section> }
declare const __SEASON__: {volume_index_tropical:number[], positivity:{p:number}, communities_north:number}
function SeasonalFinding(){
  const {volume_index_tropical:v,positivity,communities_north}=__SEASON__
  return <section className="season-finding" id="season">
    <span className="eyebrow">Seasonal planning · {communities_north} tropical communities</span>
    <h3>Estimated February testing volume was {(v[1]/v[7]).toFixed(1)}× August’s</h3>
    <p>Across the synthetic network, we found no clear seasonal change in positivity (p = {positivity.p}). Check staffing and supplies before peak demand. Review positivity separately when tests rise.</p>
    <div className="quick">
      <button onClick={()=>{document.getElementById('prepare')?.click();focusSection('supply')}}>Review supplies</button>
      <button onClick={()=>{document.getElementById('seasonal')?.click();focusSection('trend')}}>Explore seasonal trends</button>
      <a href="#warning" onClick={()=>remember({warning:'view=methods&section=burden'})}>View evidence</a>
    </div>
    <details><summary>See monthly demand and climate limits</summary>
      <p>Modelled tropical testing volume relative to the annual average</p>
      {v.map((n,i)=><div className="season-bar" key={i}><span>{'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[i]}</span><div><i style={{width:100*n/Math.max(...v)+'%'}}/></div><b>{n.toFixed(2)}×</b></div>)}
      <p>Full surveillance history, independent of the period filter. Calendar months provide a seasonal comparison. The data contain no rainfall, humidity, flooding or temperature measurements, so we cannot attribute changes to weather.</p>
    </details>
  </section>
}
function Workspace({jump}:{jump:string}){
  const q=params()
  const unit=q.get('unit')||''
  const period0=q.get('period')||''
  const [ready,setReady]=useState(false)
  const [boot,setBoot]=useState<Bootstrap|null>(null);const [geometry,setGeometry]=useState<MapGeometry|null>(null);
  const [summary,setSummary]=useState<Summary|null>(null);const [state,setState]=useState('');const [community,setCommunity]=useState('');const [period,setPeriod]=useState(/^(last12|last3|all|202[345]-(0[1-9]|1[012]))$/.test(period0)&&(!period0.startsWith('2')||period0<='2025-10')?period0:'last12');
  const [error,setError]=useState('');const [loading,setLoading]=useState(true);const [search,setSearch]=useState('');const [info,setInfo]=useState(false);
  const panel=useRef<HTMLElement>(null);
  useEffect(()=>{Promise.all([api<Bootstrap>('bootstrap'),api<MapGeometry>('geometry')]).then(([b,g])=>{setBoot(b);setGeometry(g)
    const c=b.communities.find(c=>c.community_id===unit)
    setState(c?.state||(!unit&&b.states.some(s=>s.id===q.get('state'))?q.get('state')!:''))
    setCommunity(c?.community_id||'');setReady(true)}).catch(e=>{setError(e.message);setLoading(false)})},[]);
  useEffect(()=>{if(!ready)return
    remember({state,period})
    const c=new AbortController();setLoading(true);setError('');const p=new URLSearchParams({state,community,period});api<Summary>(`summary?${p}`,c.signal).then(s=>{setSummary(s);setLoading(false)}).catch(e=>{if(e.name!=='AbortError'){setError(e.message);setLoading(false)}});return()=>c.abort()},[state,community,period,ready]);
  useEffect(()=>{panel.current?.scrollTo({top:0,behavior:'smooth'})},[state,community]);
  useEffect(()=>{if(summary&&jump)focusSection(jump)},[summary,jump])
  function selectArea(id:string){
    const c=boot?.communities.find(x=>x.community_id===id)
    remember({unit:id,clinic:c?.in_gas_trial==='Yes'?id:'',warning:'',tab:'clinic',from:'',to:'',intervention:'',outcome:'',window:'',start:'',mode:''})
  }
  function chooseState(id:string){selectArea('');setState(id);setCommunity('');setSearch('')}
  function chooseCommunity(id:string){const c=boot?.communities.find(x=>x.community_id===id);if(!c)return;selectArea(id);setState(c.state);setCommunity(id);setSearch('')}
  const searched=boot?.communities.filter(c=>c.community_name.toLowerCase().includes(search.toLowerCase())||c.community_id.toLowerCase().includes(search.toLowerCase())).slice(0,7)||[];
  const communityData=boot?.communities.find(c=>c.community_id===community);
  const isCovered=!state||boot?.states.find(s=>s.id===state)?.hasData;
  return <div className="app-shell">
    <header className="app-header"><button className="brand" onClick={()=>chooseState('')} aria-label="StreapAhead home"><span className="brand-mark"><HeartPulse size={24} strokeWidth={1.8}/></span><span>StreapAhead<small>STREP A OBSERVATORY</small></span></button><div className="header-search"><Search size={16}/><input aria-label="Find a community" placeholder="Find a community…" value={search} onChange={e=>setSearch(e.target.value)}/><kbd>⌕</kbd>{search&&<div className="search-results">{searched.length?searched.map(c=><button key={c.community_id} onClick={()=>chooseCommunity(c.community_id)}><MapPin size={14}/><span>{c.community_name}<small>{c.state} · {c.community_id}</small></span><ArrowUpRight size={14}/></button>):<p>No matching communities</p>}</div>}</div><div className="header-actions"><span className="synthetic-pill"><span/>Synthetic workspace</span><button className="icon-button" aria-label="About this workspace" aria-expanded={info} onClick={()=>setInfo(x=>!x)}><CircleHelp size={19}/></button></div></header>
    <div className="context-bar"><nav aria-label="Breadcrumb"><button onClick={()=>chooseState('')}><Layers3 size={14}/>Australia</button>{state&&<><ChevronRight size={12}/><button onClick={()=>chooseState(state)}>{state}</button></>}{community&&<><ChevronRight size={12}/><button onClick={()=>chooseCommunity(community)}>{communityData?.community_name}</button></>}</nav><div className="period-control"><CalendarDays size={14}/><select aria-label="Observation period" value={period} onChange={e=>setPeriod(e.target.value)}><option value="last12">Last 12 months</option><option value="last3">Last 3 months</option><option value="all">All observed history</option>{period.match(/^\d{4}-\d{2}$/)&&<option value={period}>{new Date(period+'-15').toLocaleDateString('en-AU',{month:'long',year:'numeric'})}</option>}</select><span className="period-date">Through {date(boot?.observedThrough||'2025-10-31')}</span></div></div>
    {info&&<div className="info-banner"><Info size={18}/><div><strong>A synthetic staff demonstration, not a clinical system.</strong><p>Area-level statistics only. Historical baseline: 31 Oct 2025. No individual records or identifiers are exposed. Counts of 1 to 4 are masked. Laundry and weather measurements are not available.</p></div><button className="icon-button" aria-label="Close workspace information" onClick={()=>setInfo(false)}><X size={17}/></button></div>}
    <main className="workspace"><section className="map-panel" aria-label="Geographic explorer">{boot&&geometry?<AustraliaMap geometry={geometry} states={boot.states} points={summary?.communities||[]} state={state} community={community} onState={chooseState} onCommunity={chooseCommunity}/>:<Loading/>}<div className="simulation-note"><span className="live-dot"/><span>Area-level observations</span><span className="local-indicator"><ShieldCheck size={12}/>{import.meta.env.MODE==="pages"?"Public demo":"Local workspace"}</span></div></section>
    <aside className="detail-panel" ref={panel} aria-label="Selected area details">
      {error?<div className="panel-content"><Empty title="Couldn’t connect to the records">{error} Please reload the page.</Empty><button className="primary-button" onClick={()=>window.location.reload()}>Try again</button></div>:!summary||!boot?<Loading/>:<div className={`panel-content ${loading?'refreshing':''}`} aria-busy={loading}>
      <div className="panel-heading"><div><span className="eyebrow">{community?'COMMUNITY SNAPSHOT':state?'STATE SNAPSHOT':'NETWORK SNAPSHOT'}</span><h2>{community?summary.title:state?summary.title:'The whole picture.'}</h2><p>{community?communityData?.clinic_name:isCovered?`${summary.communityCount} synthetic communities · recorded activity`:'This dataset does not include records for this state.'}</p></div><span className="section-icon">{community?<MapPin size={20}/>:<Activity size={20}/>}</span></div>
      {!isCovered?<Empty title="No dataset coverage">The boundary is shown for context. No records here does not mean no disease. Choose WA, NT, QLD, SA, or NSW.</Empty>:<>
      <div className="metric-row"><div><span>Tests recorded</span><strong>{displayCount(summary.counts.tests)}</strong><small>Across the selected period</small></div><div><span>Positive results</span><strong>{displayCount(summary.counts.positives)}</strong><small>{summary.counts.positivitySuppressed?'Small-count rate hidden':summary.counts.positivity!==null?`${summary.counts.positivity}% of valid tests`:'No valid tests'}</small></div><div><span>Follow-ups open</span><strong>{displayCount(summary.counts.followupOpen)}</strong><small>Among referred visits</small></div></div>
      {communityData&&<div className="area-links">{communityData.in_gas_trial==='Yes'?<div className="quick"><a href="#clinic" onClick={()=>remember({clinic:community,tab:'clinic'})}>View clinic report →</a>
        <a href="#warning" onClick={()=>remember({warning:'unit='+community})}>Investigate signal →</a></div>:<p>Register data only. This community has no testing dashboard. Clinic &amp; impact opens the regional example.</p>}</div>}
      <details className="why"><summary>Why am I seeing this?</summary><p>These totals count recorded tests for this selection. Positivity uses only valid results. Open follow-ups are referrals without recorded completion. The map ends on 31 October 2025. Clinic reports use a separate period through 15 December. The seasonal model uses the full network history.</p></details>
      <Compare key={state+community+period} data={summary}/>
      {!state&&!community&&<SeasonalFinding/>}
      <Planning key={`${state}/${community}`} state={state} community={community}/>
      <Trend data={summary} onMonth={setPeriod}/><Pathway s={summary.counts}/><AreaStats s={summary.counts}/>
      {!community&&<section className="community-section"><div className="section-heading"><div><span className="eyebrow">EXPLORE A LITTLE CLOSER</span><h3>{state?'Communities':'Start with a state'}</h3></div><span className="subtle-label">Alphabetical</span></div>{state?<div className="community-list">{summary.communities.map(c=><button key={c.id} onClick={()=>chooseCommunity(c.id)}><span className="community-mini-icon"><MapPin size={14}/></span><span><strong>{c.name}</strong><small>{c.programme?c.clinic:'Register records only'}</small></span><ChevronRight size={15}/></button>)}</div>:<div className="state-list">{boot.states.filter(s=>s.hasData).sort((a,b)=>a.name.localeCompare(b.name)).map(s=><button key={s.id} onClick={()=>chooseState(s.id)}><span className="state-code">{s.id}</span><span>{s.name}</span><ArrowUpRight size={15}/></button>)}</div>}</section>}
      {summary.markers.length>0&&<details className="disclosure"><summary><span>Recorded programme changes</span><ChevronDown size={14}/></summary>{summary.markers.map(m=><div className="initiative" key={m.label}><span>{date(m.date)}</span><strong>{m.label}</strong></div>)}<p className="chart-note">Invented initiatives. No laundry-use, rainfall, or temperature measurements are available.</p></details>}
      <footer className="panel-footer"><ShieldCheck size={13}/><span>Synthetic aggregates. Planning estimates are not clinical predictions.</span></footer>
      </>}
      </div>}
    </aside></main>
  </div>
}

type Released = {scope:string;period:string;final_text:string;approved_at:string}
function CommunityReports({report}:{report:Released|null}){
  const [rows,setRows]=useState<Released[]>(report?[report]:[])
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
  return <main className="role-page"><span className="eyebrow">StreapAhead · Community</span>
    <h1>Approved summaries</h1><p>Open a community release from Clinic view. The file stays on this device. This prototype cannot authenticate the approval.</p>
    <div className="quick"><a href="#clinic" onClick={()=>remember({tab:'clinic'})}>Back to Clinic view</a>{report&&<button onClick={()=>{setRows([report]);setError('')}}>Show latest preview</button>}</div>
    <p>To create a release, choose Community summary in Clinic view, check the text, approve it and select Preview community summary. You can also open an exported summary below.</p>
    <input type="file"  aria-label="Open approved summaries" accept=".json" onChange={e=>load(e.target.files?.[0])}/>
    {error&&<p role="alert">{error}</p>}
    {rows.map((r,i)=><article key={i}><strong>Approved text · Synthetic demo</strong><h2>{r.scope}</h2><p>{r.period} · Approved {date(r.approved_at)}</p><p>{r.final_text}</p></article>)}
  </main>
}


const sections = [
  ['aggregate','Explore & plan'], ['clinic','Clinic & impact'],
  ['warning','Early warning'], ['community','Approved summaries']
]
function currentSection(){
  const key = location.hash.slice(1)
  return sections.some(([id])=>id===key) ? key : 'aggregate'
}
export default function App(){
  const [view,setView]=useState(currentSection)
  const [step,setStep]=useState(-1)
  const [serial,setSerial]=useState(0)
  const [report,setReport]=useState<Released|null>(null)
  const [mapKey,setMapKey]=useState(0)
  const [requested,setRequested]=useState('')
  const frame=useRef<HTMLIFrameElement>(null)
  const nav=useRef<HTMLElement>(null)
  useEffect(()=>{
    const size=new ResizeObserver(()=>document.documentElement.style.setProperty('--nav-height',nav.current!.offsetHeight+'px'))
    size.observe(nav.current!)
    function switchSection(){
      setView(currentSection());setSerial(v=>v+1);window.scrollTo(0,0)
    }
    function sync(event:MessageEvent){
      if(event.origin!==location.origin || event.source!==frame.current?.contentWindow)return
      const d=event.data
      if(d?.type==='clinic-view'){
        if(d.tab==='clinic')setReport(null)
        remember({clinic:d.scope,tab:d.tab,range:d.period,dg:d.dg,cohort:d.cohort||''})
        if(d.unit && d.unit!==params().get('unit')){
          remember({unit:d.unit,warning:'',intervention:'',outcome:'',start:'',mode:'',window:'',from:'',to:''})
          setMapKey(k=>k+1)
        }
      }
      if(d?.type==='warning-unit'&&d.unit&&d.unit!==params().get('unit')){
        remember({unit:d.unit,clinic:d.unit,warning:'',tab:'clinic',intervention:'',outcome:'',start:'',mode:'',window:'',from:'',to:''});setMapKey(k=>k+1)
      }
      if(d?.type==='release' && typeof d.report?.final_text==='string'){
        setReport(d.report);setStep(-1);location.hash='community'
      }
      if(d?.type==='warning-link'){remember({warning:d.page||''});location.hash='warning'}
    }
    window.addEventListener('message',sync);window.addEventListener('hashchange',switchSection)
    return ()=>{size.disconnect();window.removeEventListener('hashchange',switchSection);window.removeEventListener('message',sync)}
  },[])
  function guide(i:number){
    if(i<0||i>=tour.length){setStep(-1);return}
    const [,,,page,action]=tour[i]
    setStep(i);setRequested(action)
    if(page==='aggregate'){
      remember({state:'',unit:'',period:'',mode:action==='supply'?'prepare':'evaluate',from:'',to:'',intervention:'',outcome:'',window:'',start:''})
      setMapKey(v=>v+1)
    }
    if(page==='clinic')remember({warning:'',clinic:'R01',tab:action==='impact'?'impact':'clinic',range:'3m',dg:'all',cohort:'2023-09',unit:'R01'})
    if(page==='warning')remember({warning:action})
    if(currentSection()===page)setSerial(v=>v+1)
    else location.hash=page
  }
  // Keep an open frame stable while its own filters change.
  const source=useMemo(()=>{
    const q=params()
    if(view==='warning')return './early-warning.html#'+(q.get('warning')||new URLSearchParams({unit:q.get('unit')||''}).toString())
    const f=new URLSearchParams()
    for(const k of ['clinic','tab','range','dg','cohort'])if(q.get(k))f.set(k,q.get(k)!)
    if(step>=0&&requested==='review')f.set('review','1')
    return './clinic.html?'+f
  },[view,serial])
  return <>
    <header className="flow-head" ref={nav}>
      <nav className="workspaces" aria-label="Workspaces">
        <strong>StreapAhead</strong>
        {sections.map(([id,name])=><a key={id} href={'#'+id} onClick={()=>setStep(-1)} aria-current={id===view?'page':undefined}>{name}</a>)}
        <div className="tools">
          <button onClick={()=>guide(0)}>Start guided demo</button>
          <Share key={view}/>
          <a className="tab-help" href="https://github.com/Filjo0/stopping-arf-field-app/blob/main/docs/TAB_GUIDE.md" target="_blank" rel="noreferrer">Tab guide ↗</a>
          <button onClick={()=>(history.replaceState(null,'',location.pathname),location.reload())}>Reset view</button>
        </div>
      </nav>
      {step>=0&&<section className="guide" aria-live="polite">
        <div><strong>{step+1} / {tour.length} · {tour[step][1]}</strong> {tour[step][2]}</div>
        <div className="quick"><button disabled={!step} onClick={()=>guide(step-1)}>Back</button>
          <button className="strong" onClick={()=>guide(step+1)}>{step===tour.length-1?'Finish':'Next →'}</button>
          <button onClick={()=>setStep(-1)}>Exit</button></div>
      </section>}
    </header>
    <div hidden={view!=='aggregate'}><Workspace key={mapKey} jump={step>=0?requested:''}/></div>
    {(view==='clinic'||view==='warning')&&<iframe key={view+serial} ref={frame} className="workspace-frame" title={view==='clinic'?'Clinic reporting and intervention impact':'Early warning map'} src={source}/>}
    {view==='community'&&<CommunityReports report={report}/>}
  </>
}
