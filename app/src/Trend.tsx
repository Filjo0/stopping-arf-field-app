import { useState } from 'react';
import { Info } from 'lucide-react';
import type { Summary,Month } from './types';
import { displayCount,monthName } from './api';

export default function Trend({data,onMonth}:{data:Summary;onMonth:(month:string)=>void}) {
  const [mode,setMode]=useState<'counts'|'positivity'|'seasonal'>('counts');
  const [seasonMeasure,setSeasonMeasure]=useState<'tests'|'positives'|'positivity'>('tests');
  const [hover,setHover]=useState<Month|null>(null);
  const width=600,height=170,pad={top:18,right:12,bottom:28,left:30};
  const points=data.trend;
  const ymax=(mode==='positivity'||(mode==='seasonal'&&seasonMeasure==='positivity'))?100:Math.max(5,...(mode==='seasonal'?data.seasonal.flatMap(s=>s.months.filter(m=>m.observed&&m.complete).map(m=>m[seasonMeasure]||0)):points.map(m=>m.tests)))*1.15;
  const y=(v:number)=>height-pad.bottom-(v/ymax)*(height-pad.top-pad.bottom);
  const x=(i:number,n:number)=>pad.left+i*(width-pad.left-pad.right)/Math.max(n-1,1);
  const masked=(m:Month,field:'tests'|'positives'|'positivity')=>field==='positivity'?m.positivitySuppressed||m.positivity===null:m[field]!==0&&m[field]<5;
  const path=(ms:Month[],field:'tests'|'positives'|'positivity')=>{let fresh=true;return ms.map((m,i)=>{if(m.observed===false||masked(m,field)){fresh=true;return ''}const s=`${fresh?'M':'L'}${x(i,ms.length)},${y(m[field]||0)}`;fresh=false;return s}).join(' ')};
  return <section id="trend" className="trend-section"><div className="section-heading"><div><span className="eyebrow">OVER TIME</span><h3>Activity, in context</h3></div><div className="segment-control" aria-label="Trend measure">{(['counts','positivity','seasonal'] as const).map(m=><button id={m} key={m} className={mode===m?'active':''} onClick={()=>{setMode(m);setHover(null)}}>{m==='counts'?'Counts':m==='positivity'?'Positivity':'Compare years'}</button>)}</div></div>
    {mode==='seasonal'&&<label className="season-control">Compare calendar months <select aria-label="Seasonal measure" value={seasonMeasure} onChange={e=>setSeasonMeasure(e.target.value as typeof seasonMeasure)}><option value="tests">Tests</option><option value="positives">Positive results</option><option value="positivity">Positivity (%)</option></select></label>}
    <div className="chart-key">{mode==='counts'?<><span><i className="key tests"/>Tests</span><span><i className="key positives"/>Positive results</span></>:mode==='seasonal'?data.seasonal.map((s,i)=><span key={s.year}><i className={`key year-${i}`}/>{s.year}</span>):<span>Positive results / valid tests</span>}
    {hover&&mode!=='seasonal'&&<strong>{monthName(hover.month)} · {mode==='positivity'?(hover.positivitySuppressed?'Small count':`${hover.positivity??'—'}%`):`${displayCount(hover.tests)} tests · ${displayCount(hover.positives)} positive`}</strong>}</div>
    <svg className="trend-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={mode==='seasonal'?'Calendar-month comparison by year':mode==='counts'?'Monthly tests and positive results':'Monthly positivity among valid tests'}>
      {[0,.5,1].map(r=><g key={r}><line x1={pad.left} x2={width-pad.right} y1={y(ymax*r)} y2={y(ymax*r)} stroke="#e7ebe5" strokeDasharray={r?'3 4':''}/><text x={pad.left-8} y={y(ymax*r)+4} textAnchor="end" className="axis-label">{Math.round(ymax*r)}{mode==='positivity'||(mode==='seasonal'&&seasonMeasure==='positivity')?'%':''}</text></g>)}
      {mode==='seasonal'?<>{data.seasonal.map((s,i)=><path key={s.year} d={path(s.months.map(m=>({...m,observed:m.observed&&m.complete})),seasonMeasure)} fill="none" className={`chart-line year-${i}`}/>)}{['J','F','M','A','M','J','J','A','S','O','N','D'].map((s,i)=><text key={i} x={x(i,12)} y={height-6} className="axis-label" textAnchor="middle">{s}</text>)}</>:<>
        {points.map((m,i)=>!m.complete?<rect key={m.month} x={Math.max(pad.left,x(i,points.length)-12)} y={pad.top} width="24" height={height-pad.top-pad.bottom} fill="#f3ecdc"/>:null)}
        {mode==='counts'?<><path d={path(points,'tests')} className="chart-line tests" fill="none"/><path d={path(points,'positives')} className="chart-line positives" fill="none"/></>:<path d={path(points,'positivity')} className="chart-line positives" fill="none"/>}
        {data.markers.filter(m=>m.date>=data.start&&m.date<=data.end).map(m=>{const i=points.findIndex(p=>p.month===m.date.slice(0,7));return i>=0?<g key={m.label}><line x1={x(i,points.length)} x2={x(i,points.length)} y1={pad.top} y2={height-pad.bottom} stroke="#b99961" strokeDasharray="3 4"/><circle cx={x(i,points.length)} cy={pad.top} r="3" fill="#b99961"/><title>{m.label} · {m.date}</title></g>:null})}
        {points.map((m,i)=><g key={m.month}>{(i===0||i===points.length-1||i%Math.max(1,Math.ceil(points.length/5))===0)&&<text x={x(i,points.length)} y={height-6} className="axis-label" textAnchor="middle">{new Date(m.month+'-15').toLocaleDateString('en-AU',{month:'short'})}{i===0?` ’${m.month.slice(2,4)}`:''}</text>}<rect x={x(i,points.length)-Math.max(5,(width-pad.left-pad.right)/Math.max(points.length-1,1)/2)} y={pad.top} width={Math.max(10,(width-pad.left-pad.right)/Math.max(points.length-1,1))} height={height-pad.top-pad.bottom} fill="transparent" className="chart-hit" onMouseEnter={()=>setHover(m)} onMouseLeave={()=>setHover(null)} onClick={()=>onMonth(m.month)}><title>{monthName(m.month)}: {displayCount(m.tests)} tests, {displayCount(m.positives)} positive{!m.complete?' · incomplete/demo month':''}</title></rect></g>)}
      </>}
    </svg>
    {mode==='seasonal'&&<SeasonTable data={data}/>}
    <p className="chart-note"><Info size={12}/>{mode==='seasonal'?'Selected area, all observed years (independent of the period filter). Complete months only. Calendar patterns do not establish weather or intervention effects.':mode==='positivity'?'Positivity describes tested samples, not community prevalence. Small cells are hidden.':'Click a month to select its aggregate statistics. Small counts are hidden; amber shading marks a partial month.'}</p>
  </section>
}

function SeasonTable({data}:{data:Summary}) {
  const seasons=[{name:'Summer',months:[12,1,2]},{name:'Autumn',months:[3,4,5]},{name:'Winter',months:[6,7,8]},{name:'Spring',months:[9,10,11]}];
  return <details className="disclosure"><summary>Seasonal workload and positivity</summary><p className="chart-note">Australian calendar seasons. Summer is December of the previous year plus January?February. Only seasons with all three months observed are included; these are not local wet/dry-season definitions.</p><div className="table-wrap"><table className="people-table"><thead><tr><th>Season / year</th><th>Tests</th><th>Positive</th><th>Positivity</th></tr></thead><tbody>{data.seasonal.flatMap(y=>seasons.map(season=>{
    const months=season.months.map(m=>data.seasonal.find(s=>s.year===String(Number(y.year)-(m===12?1:0)))?.months[m-1]);
    if(months.some(m=>!m?.complete||!m.observed))return null;
    const suppressed=months.some(m=>m!.tests<0||m!.positives<0||m!.valid<0);
    const sum=(key:'tests'|'positives'|'valid')=>months.reduce((n,m)=>n+(m?.[key]||0),0);
    const n=sum('valid'),p=sum('positives'),hidden=[n,p,n-p].some(v=>v>0&&v<5);
    return <tr key={season.name+y.year}><td>{season.name} {y.year}</td><td>{suppressed?'Hidden':displayCount(sum('tests'))}</td><td>{suppressed?'Hidden':displayCount(p)}</td><td>{hidden||suppressed?'Hidden':n?(100*p/n).toFixed(1)+'%':'?'}</td></tr>
  }))}</tbody></table></div><p className="chart-note">Positivity = positive / valid tests, pooled across the season. More positive results may reflect more testing; compare both measures. No laundry or weather exposure data is available to estimate their impact.</p></details>;
}
