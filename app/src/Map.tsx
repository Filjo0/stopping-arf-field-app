import { useMemo, useState } from 'react';
import { geoMercator,geoPath } from 'd3-geo';
import type { FeatureCollection, Feature } from 'geojson';
import {prepareGeometry,stateAbbreviations as abbrev,type MapGeometry} from './geo';
export type {MapGeometry} from './geo';
import { ArrowUpRight, Minus, Plus, RotateCcw } from 'lucide-react';
import { displayCount } from './api';
import type { MapPoint,State } from './types';

const labelCoords:Record<string,[number,number]>={WA:[121,-25.7],NT:[133,-19.5],QLD:[144,-23],SA:[135,-30],NSW:[147,-32],VIC:[144.6,-37],TAS:[146.6,-42],ACT:[151,-36.5]};

export default function AustraliaMap({geometry,states,points,state,community,onState,onCommunity}: {
  geometry:MapGeometry;states:State[];points:MapPoint[];state:string;community:string;
  onState:(id:string)=>void;onCommunity:(id:string)=>void;
}) {
  const [hover,setHover]=useState<MapPoint|null>(null);
  const [zoom,setZoom]=useState(1);
  const features=useMemo(()=>prepareGeometry(geometry).features,[geometry]);
  const {projection,path}=useMemo(()=>{
    const target:FeatureCollection={type:'FeatureCollection',features:features.filter(f=>!state||abbrev[f.properties.state_name_2021]===state) as Feature[]};
    const p=geoMercator().fitExtent([[64,55],[806,610]],target).precision(.4);
    return {projection:p,path:geoPath(p)};
  },[features,state]);
  const current=points.find(p=>p.id===community);
  return <div className="map-scene">
    <div className="map-heading"><span className="eyebrow">THE COMMUNITY PICTURE</span><h1>{state?states.find(s=>s.id===state)?.name:'Connected by place.'}</h1><p>{state?'Choose a community to see its recorded activity.':'Choose a state. Explore the story behind the records.'}</p></div>
    <svg className="australia-map" viewBox="0 0 870 680" role="group" aria-label="Interactive map of Australian states and synthetic communities">
      <defs><pattern id="ocean-grid" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".65" fill="#a8b9b1" opacity=".35"/></pattern><filter id="land-shadow"><feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#536d60" floodOpacity=".08"/></filter></defs>
      <rect width="870" height="680" fill="url(#ocean-grid)"/>
      <g transform={`translate(435 340) scale(${zoom}) translate(-435 -340)`}>
        <g className="land" filter="url(#land-shadow)">{features.map(f=>{
          const id=abbrev[f.properties.state_name_2021]; const covered=states.find(s=>s.id===id)?.hasData;
          return <path key={id} d={path(f)||''} className={`state-shape ${state===id?'selected':''} ${!covered?'no-coverage':''} ${state&&state!==id?'outside':''}`} tabIndex={0} role="button" aria-label={`${f.properties.state_name_2021}${!covered?', no dataset coverage':''}`} onClick={()=>{setZoom(1);onState(id)}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setZoom(1);onState(id)}}}><title>{f.properties.state_name_2021}{!covered?' — no dataset coverage':''}</title></path>
        })}</g>
        {!state&&Object.entries(labelCoords).map(([id,loc])=>{const xy=projection(loc);return xy?<text key={id} x={xy[0]} y={xy[1]} className="state-label">{id}</text>:null})}
        {points.filter(p=>!state||p.state===state).map(p=>{
          const xy=projection([p.lon,p.lat]);if(!xy)return null;
          const radius=p.tests===0?3.5:p.tests<5?4.5:Math.min(13,4+Math.sqrt(p.tests)*.45);
          return <g key={p.id} className={`community-point ${p.id===community?'active':''}`} tabIndex={0} role="button" aria-label={`${p.name}, ${displayCount(p.tests)} recorded tests`} onClick={()=>onCommunity(p.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onCommunity(p.id)}}} onMouseEnter={()=>setHover(p)} onMouseLeave={()=>setHover(null)} onFocus={()=>setHover(p)} onBlur={()=>setHover(null)}>
            <circle cx={xy[0]} cy={xy[1]} r={Math.max(12,radius+5)} fill="transparent"/>
            {p.id===community&&<circle className="point-halo" cx={xy[0]} cy={xy[1]} r={radius+8}/>}
            <circle cx={xy[0]} cy={xy[1]} r={radius} className={`point ${!p.programme?'register-only':''}`}/>
            {p.review>0&&<circle cx={xy[0]+radius} cy={xy[1]-radius} r="3.8" fill="#bf7d3d" stroke="#fafbf7" strokeWidth="1.5"/>}
          </g>
        })}
      </g>
      <text x="64" y="634" className="ocean-label">INDIAN OCEAN</text><text x="691" y="564" className="ocean-label">PACIFIC OCEAN</text>
    </svg>
    {(hover||current)&&<div className="map-tooltip"><div><strong>{(hover||current)!.name}</strong><span>{(hover||current)!.clinic}</span></div><span className="tooltip-count">{displayCount((hover||current)!.tests)}<small>tests</small></span><ArrowUpRight size={16}/></div>}
    <div className="map-bottom"><div className="map-legend"><span className="legend-dot"/><span>Recorded testing activity</span><span className="legend-small"/><span>Register only</span></div><div className="map-controls"><button aria-label="Zoom out" onClick={()=>setZoom(z=>Math.max(.7,z-.2))}><Minus size={16}/></button><button aria-label="Reset map zoom" onClick={()=>setZoom(1)}><RotateCcw size={14}/></button><button aria-label="Zoom in" onClick={()=>setZoom(z=>Math.min(2,z+.2))}><Plus size={16}/></button></div></div>
    <div className="map-caption">Locations are approximate and synthetic. Boundary source: ABS, ASGS Edition 3.</div>
  </div>
}
