import {useState} from 'react'
import {displayCount, monthName} from './api'
import type {Summary, Month} from './types'

export const params=()=>new URLSearchParams(location.search)
export function remember(values:Record<string,string>){
  const u=new URL(location.href)
  for(const [key,value] of Object.entries(values)){
    if(value)u.searchParams.set(key,value)
    else u.searchParams.delete(key)
  }
  history.replaceState(null,'',u)
}
export function focusSection(id:string){
  requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:'start'}))
}
export function Compare({data}:{data:Summary}){
  const months=data.seasonal.flatMap(s=>s.months).filter(m=>m.observed&&m.complete)
  const [a,setA]=useState(params().get('from')||'')
  const [b,setB]=useState(params().get('to')||'')
  const recent=months.find(m=>m.month===b)||months.find(m=>m.month===data.end.slice(0,7))||months.at(-1)
  if(!recent)return null
  const earlier=months.find(m=>m.month===a)||months[months.indexOf(recent)-12]||months[months.indexOf(recent)-1]||months[0]
  const setPair=(first:string,last:string)=>{setA(first);setB(last);remember({from:first,to:last})}
  function picker(m:Month,first:boolean){
    return <label>{first?'Baseline':'Comparison'}<select value={m.month} onChange={e=>first?setPair(e.target.value,recent!.month):setPair(earlier.month,e.target.value)}>
      {months.map(t=><option key={t.month} value={t.month}>{monthName(t.month)}</option>)}</select></label>
  }
  const rate=(m:Month)=>m.positivitySuppressed?'Hidden':m.positivity===null?'No valid tests':m.positivity+'%'
  return <details className="disclosure compare" open={!!a||!!b}>
    <summary>Compare periods</summary>
    <p>Choose two complete months for this area. Matching calendar months helps account for seasonal demand.</p>
    <div className="quick">{picker(earlier,true)}{picker(recent,false)}</div>
    <div className="quick">{[1,12].map(offset=>{
      const prev=months[months.indexOf(recent)-offset]
      return <button key={offset} disabled={!prev} onClick={()=>setPair(prev.month,recent.month)}>{offset===1?'Previous month':'Same month last year'}</button>
    })}</div>
    {earlier===recent?<p>Choose two different months.</p>:<table><thead><tr><th>Measure</th><th>{monthName(earlier.month)}</th><th>{monthName(recent.month)}</th></tr></thead>
      <tbody>{([['Tests','tests'],['Positive results','positives'],['Valid results','valid']] as const).map(([label,key])=><tr key={key}><th>{label}</th><td>{displayCount(earlier[key])}</td><td>{displayCount(recent[key])}</td></tr>)}
      <tr><th>Positivity</th><td>{rate(earlier)}</td><td>{rate(recent)}</td></tr></tbody></table>}
  </details>
}

export const tour=[
  ['Explore & plan','Read the seasonal pattern','Across 24 tropical communities, estimated testing volume more than doubled from August to February. Check whether positivity rose too.','aggregate','season'],
  ['Prepare','Plan for demand','Change the supply buffer and watch the cartridge estimate. November 2025 is a historical planning exercise.','aggregate','supply'],
  ['Early warning','Test the alarm','During a simulated testing surge, compare regional false alarm rates of 84% and 2.4%. These are simulated results.','warning','view=methods'],
  ['Clinic & impact','Follow the care pathway','For NT Region A, 44 of 70 positive visits had same-day treatment recorded. That is 63%.','clinic','clinic'],
  ['Rollout','Check the comparison','September 2023 starters improved by 38.3 percentage points more than later adopters. An association in synthetic data cannot prove a treatment effect.','clinic','impact'],
  ['Community','Review before release','Select Community summary, check the draft and enter a reviewer role. Approve only when ready. Preview the exact text before sharing.','clinic','review']
]
export function Share(){
  const [link,setLink]=useState('')
  const [note,setNote]=useState('')
  async function copy(){
    const u=new URL(location.href)
    const allowed=new Set(['state','period','unit','clinic','tab','range','dg','cohort','warning','from','to','mode','outcome','window','intervention','start'])
    for(const k of Array.from(u.searchParams.keys()))if(!allowed.has(k))u.searchParams.delete(k)
    const frame=document.querySelector<HTMLIFrameElement>('iframe.workspace-frame')
    if(location.hash==='#warning'&&frame?.contentWindow)u.searchParams.set('warning',frame.contentWindow.location.hash.slice(1))
    if(location.hash==='#community'){u.search=''}
    setLink(u.href)
    try{await navigator.clipboard.writeText(u.href);setNote('Link copied.')}catch{setNote('Select and copy the link below.')}
  }
  return <><button onClick={copy}>Share this view</button>{link&&<dialog open className="link-pop"><strong>{note}</strong>
    <p>{location.hostname==='127.0.0.1'||location.hostname==='localhost'?'Local link. Only works on a device running the app.':'Includes the current view and area filters.'} Drafts, approvals, files and supply assumptions stay on this device.</p>
    <input aria-label="View link" readOnly value={link} onFocus={e=>e.target.select()}/>
    <button onClick={()=>setLink('')}>Close</button></dialog>}</>
}
