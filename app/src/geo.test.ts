import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {geoArea,geoBounds} from 'd3-geo';
import {prepareGeometry} from './geo';
describe('ABS state geometry',()=>{
  it('renders eight local state shapes instead of spherical complements',()=>{
    const original=JSON.parse(readFileSync(new URL('../../map/australia_states.geojson',import.meta.url),'utf8'));
    const prepared=prepareGeometry(original);
    expect(prepared.features).toHaveLength(8);
    for(const f of prepared.features){
      expect(geoArea(f)).toBeGreaterThan(0);
      expect(geoArea(f)).toBeLessThan(.2);
      const [[minx,miny],[maxx,maxy]]=geoBounds(f);
      expect(minx).toBeGreaterThan(110);expect(maxx).toBeLessThan(160);
      expect(miny).toBeGreaterThan(-45);expect(maxy).toBeLessThan(-9);
    }
    expect(geoArea(original.features[0])).toBeGreaterThan(2*Math.PI);
  });
});
