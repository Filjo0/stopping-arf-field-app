import {geoArea} from 'd3-geo';
import type {FeatureCollection,Geometry,Position} from 'geojson';
export type MapGeometry=FeatureCollection<Geometry,{state_name_2021:string;state_code_2021:string}>;
export const stateAbbreviations:Record<string,string>={'Western Australia':'WA','Northern Territory':'NT','Queensland':'QLD','South Australia':'SA','New South Wales':'NSW','Victoria':'VIC','Tasmania':'TAS','Australian Capital Territory':'ACT'};

export function prepareGeometry(geometry:MapGeometry):MapGeometry {
  function orient(polygon:Position[][]):Position[][]|null {
    if(!polygon[0]?.some(([x,y])=>x>=110&&x<=155&&y>=-44&&y<=-9))return null;
    let area=geoArea({type:'Polygon',coordinates:polygon});
    if(area>2*Math.PI){polygon=polygon.map(r=>[...r].reverse());area=geoArea({type:'Polygon',coordinates:polygon})}
    // Server simplification leaves some degenerate island rings; they must not become whole-globe polygons.
    return area>1e-10&&area<2*Math.PI?polygon:null;
  }
  const features=structuredClone(geometry.features).filter(f=>stateAbbreviations[f.properties?.state_name_2021]).map(f=>{
    if(f.geometry.type==='MultiPolygon')f.geometry.coordinates=f.geometry.coordinates.map(orient).filter((p):p is Position[][]=>p!==null);
    if(f.geometry.type==='Polygon')f.geometry.coordinates=orient(f.geometry.coordinates)||[];
    return f;
  });
  return {type:'FeatureCollection',features};
}
