import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Glyph, { Chip } from './Glyph.jsx';
import { DATA, GEO, COMM, REG, PARAMS, byName } from '../data.js';
import { STATUS, countText } from '../outputs.js';
import { proj, NATIONAL, STATE_LABELS, gridLines, boxOf, layout } from '../mapLayout.js';
import { DEFAULT_VIEW, FLAT_VIEW, MAX_PITCH, SLAB, PIN, parseRings, makeCamera, pathOf, lineOf, frame } from '../camera.js';

const RINGS = Object.values(GEO).flatMap(g => parseRings(g.d)), ALL_LAND = Object.values(GEO).map(g => g.d).join('');
const GRID5 = gridLines(5), GRID1 = gridLines(1);
const MAINLAND = [130, -40, 3760, 3010]; // the box the national view is fitted to, in projected units
const measure = (() => { let c; return t => { if (!c) c = document.createElement('canvas').getContext('2d'); c.font = '600 12px system-ui, -apple-system, "Segoe UI", sans-serif'; return c.measureText(t).width + 4; }; })();
const reducedMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const FRAME_MS = 20, ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function useSize(ref) {
  const [size, setSize] = useState({ W: 0, H: 0 });
  useLayoutEffect(() => {
    const node = ref.current, read = () => setSize(s => (s.W === node.clientWidth && s.H === node.clientHeight ? s : { W: node.clientWidth, H: node.clientHeight }));
    const ro = new ResizeObserver(read); ro.observe(node); read();
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

// Moves a set of numbers to `target`: a jump the first time and for people who ask for reduced motion, otherwise an ease.
// Timers, not animation frames, so the motion also runs where frames are not painted (tests, background tabs).
function useEased(target, ready, frames, mix) {
  const [value, setValue] = useState(target), now = useRef(target), started = useRef(false);
  useEffect(() => {
    if (!ready) return undefined;
    const from = now.current;
    if (!started.current || reducedMotion() || Object.keys(target).every(k => Math.abs(target[k] - from[k]) < 1e-3)) { started.current = true; now.current = target; setValue(target); return undefined; }
    let n = 0, timer;
    const step = () => {
      n += 1; now.current = n >= frames ? target : mix(from, target, ease(n / frames)); setValue(now.current);
      if (n < frames) timer = setTimeout(step, FRAME_MS);
    };
    timer = setTimeout(step, FRAME_MS);
    return () => clearTimeout(timer);
  }, [target, ready, frames, mix]);
  return [value, v => { now.current = v; setValue(v); }];
}
const mixFrame = (a, b, e) => ({ cx: a.cx + (b.cx - a.cx) * e, cy: a.cy + (b.cy - a.cy) * e, k: a.k * Math.pow(b.k / a.k, e), oy: a.oy + (b.oy - a.oy) * e });
const mixView = (a, b, e) => ({ yaw: a.yaw + (b.yaw - a.yaw) * e, pitch: a.pitch + (b.pitch - a.pitch) * e });
const turns = v => v - 2 * Math.PI * Math.round(v / (2 * Math.PI)); // the same direction, written between -180 and 180 degrees

function Tip({ x, y, h, W, H, children }) {
  const ref = useRef(null), [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    const tw = ref.current.offsetWidth, th = ref.current.offsetHeight, above = y - h / 2 - th - 10;
    const left = Math.max(6, Math.min(W - tw - 6, x - tw / 2)), top = above > 6 ? above : Math.min(H - th - 6, y + h / 2 + 10);
    setPos(p => (p && p.left === left && p.top === top ? p : { left, top }));
  });
  return <div className="tip maptip" ref={ref} style={{ left: pos ? pos.left : 0, top: pos ? pos.top : 0, visibility: pos ? 'visible' : 'hidden' }}>{children}</div>;
}

/* The map, in 3D. Australia is a slab seen in perspective; every place is a pin standing on it. Drag to turn and tilt.
   At national scale each region is one capsule holding one small status shape per community, in alphabetical order.
   Selecting a capsule zooms to that region, where each community is its own pin; selecting a shape goes straight to that community.
   Every pin is the same height and size, and the land is one flat colour: height, size, order and shade encode nothing.
   A status is a prompt for human review, not a ranking. */
export default function MapView({ level, week, unitId, zoom, filter, onSelect, onZoom }) {
  const box = useRef(null), { W, H } = useSize(box), [hover, setHover] = useState(null), [dragging, setDragging] = useState(false);
  const comm = level === 'communities', zr = comm ? REG[zoom] || null : null;
  const statusOf = u => u.weekly.status[week], dimmed = code => filter != null && code !== filter;

  // Where the camera sits: over the whole country, or over the selected region.
  const target = useMemo(() => {
    if (!zr) return frame(MAINLAND, W, H, { pad: [70, 16, 96, 16] }); // Tasmania hangs below this box, inside the bottom padding
    const px = Math.min(130, W * 0.17), py = Math.min(84, H * 0.16);
    return frame(boxOf(zr.members.map(id => proj(COMM[id].lat, COMM[id].lon))), W, H, { pad: [py + PIN * 0.8, px, py, px] });
  }, [zr, W, H]);
  const [at] = useEased(target, W > 0, 26, mixFrame);
  // How the camera is turned and tilted. It opens flat and tips into 3D, so the first thing seen is the familiar map.
  const [aim, setAim] = useState(() => (reducedMotion() ? DEFAULT_VIEW : FLAT_VIEW));
  const [view, setView] = useEased(aim, W > 0, 30, mixView);
  useEffect(() => { if (W > 0) setAim(a => (a === FLAT_VIEW ? DEFAULT_VIEW : a)); }, [W > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const flat = aim.pitch < 0.05 && Math.abs(turns(aim.yaw)) < 0.02;
  const cam = useMemo(() => (W ? makeCamera({ W, H, ...at, ...view }) : null), [W, H, at, view]);

  // Marker and label placement is worked out for the view being moved to, so nothing jumps while the camera eases.
  const placed = useMemo(() => {
    if (!W || !H) return { items: [], states: [] };
    const to = makeCamera({ W, H, ...target, ...view }), raw = [];
    const head = (X, Y) => { const p = to.project(X, Y, PIN); return { X, Y, px: p[0], py: p[1] }; };
    const marker = (u, size) => { const sel = u.id === unitId, w = size + 6 + (sel ? 8 : 0); return { id: u.id, unit: u, size, w, h: w, label: u.name, pod: false, ...head(...proj(u.lat, u.lon)) }; };
    DATA.regions.slice().sort(byName).forEach(r => {
      if (!comm) raw.push(marker(r, 26));
      else if (zr && r.id === zr.id) r.members.map(id => COMM[id]).sort(byName).forEach(c => raw.push(marker(c, 30)));
      else { const members = r.members.map(id => COMM[id]).sort(byName), n = members.length; raw.push({ id: r.id, region: r, members, w: n * 15 + (n - 1) * 3 + 14, h: 26, label: r.name, pod: true, ...head(...proj(r.lat, r.lon)) }); }
    });
    const states = STATE_LABELS.map(([name, lat, lon]) => { const [X, Y] = proj(lat, lon), p = to.project(X, Y); return { name, X, Y, px: p[0], py: p[1] }; });
    const fixed = [[0, H - 44, Math.min(W, 470), H], [0, 0, 256, zr ? 92 : comm ? 84 : 66], [W - 216, H - 48, W, H]].concat(zr ? [[W - 130, 0, W, 116]] : []);
    return layout(raw, W, H, measure, fixed, states);
  }, [comm, zr, unitId, target, view, W, H]);

  // The land: a soft shadow on the sea, the sides of the slab, then its top. The sea carries a 5-degree grid, the land a 1-degree grid when zoomed in.
  const scene = useMemo(() => cam && {
    shadow: pathOf(RINGS, cam, -SLAB, 9, 15),
    sides: [1, 0.8, 0.6, 0.4, 0.2].map(f => pathOf(RINGS, cam, -SLAB * f)),
    top: pathOf(RINGS, cam),
    sea: GRID5.map(l => lineOf(l, cam, -SLAB)).join(''),
    grid: zr ? GRID1.map(l => lineOf(l, cam)).join('') : '',
  }, [cam, zr]);

  const pins = cam ? placed.items.map(it => { const g = cam.project(it.X, it.Y), h = cam.project(it.X, it.Y, PIN); return { it, gx: g[0], gy: g[1], x: h[0] + it.ox, y: h[1] + it.oy }; }).sort((a, b) => a.gy - b.gy) : [];
  const hovered = hover ? pins.find(p => p.it.id === hover) : null;
  const hint = !comm ? 'Select a region. Drag to turn the map.' : zr ? `${zr.name}: select a community` : 'One capsule per region, one shape per community. Select either. Drag to turn the map.';
  const tipEvents = id => ({ onPointerEnter: () => setHover(id), onPointerLeave: () => setHover(null), onFocus: () => setHover(id), onBlur: () => setHover(null) });
  const matrix = (X, Y) => `matrix(${cam.ground(X, Y).map(v => v.toFixed(4)).join(' ')})`;

  // Dragging the background turns (left and right) and tilts (up and down). Markers keep their own clicks.
  const drag = useRef(null);
  const down = e => {
    if (e.button !== 0 || e.target.closest('button')) return;
    drag.current = { x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch, id: e.pointerId, moved: false };
  };
  const move = e => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved) { if (Math.hypot(dx, dy) < 4) return; d.moved = true; setDragging(true); setHover(null); try { box.current.setPointerCapture(d.id); } catch (err) { /* the pointer is already gone */ } }
    const v = { yaw: d.yaw - dx * 0.006, pitch: clamp(d.pitch - dy * 0.005, 0, MAX_PITCH) };
    setView(v); setAim(v);
  };
  const up = () => { if (drag.current && drag.current.moved) setDragging(false); drag.current = null; };
  const turn = dir => setAim(a => ({ yaw: a.yaw + dir * (Math.PI / 8), pitch: a.pitch < 0.05 ? DEFAULT_VIEW.pitch : a.pitch }));
  const reset = () => { const y = turns(view.yaw); setView({ yaw: y, pitch: view.pitch }); setAim({ ...DEFAULT_VIEW }); };

  return (
    <div className={'mapbox' + (zr ? ' zoomed' : '') + (dragging ? ' dragging' : '')} ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onKeyDown={e => { if (e.key === 'Escape' && zr) onZoom(null); }}>
      {scene && (
        <svg className="base" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Map of Australia in 3D with state and territory borders. Each place is a pin of the same height.">
          <defs>
            <filter id="mapblur" filterUnits="userSpaceOnUse" x="-40" y="-40" width={W + 80} height={H + 80}><feGaussianBlur stdDeviation="7" /></filter>
            {scene.grid && <clipPath id="landclip"><path d={scene.top} /></clipPath>}
          </defs>
          <path d={scene.sea} className="seagrid" />
          <path d={scene.shadow} className="shadow" filter={dragging ? undefined : 'url(#mapblur)'} />
          {scene.sides.map((d, i) => <path key={i} d={d} className="landside" />)}
          <path d={scene.top} className="land" />
          {scene.grid && <path d={scene.grid} className="landgrid" clipPath="url(#landclip)" />}
          <g aria-hidden="true">{placed.states.filter(s => s.show).map(s => <text key={s.name} className="stlab" transform={matrix(s.X, s.Y)} textAnchor="middle" dy="0.35em">{s.name}</text>)}</g>
          <g aria-hidden="true">
            {pins.map(({ it, gx, gy, x, y }) => {
              const sel = it.id === unitId || (it.pod && it.members.some(m => m.id === unitId)), dim = it.pod ? it.members.every(m => dimmed(statusOf(m))) : dimmed(statusOf(it.unit));
              return (
                <g key={it.id} className={'stem' + (sel ? ' sel' : '') + (dim ? ' dim' : '')}>
                  <circle r={sel ? 5.5 : 4} transform={matrix(it.X, it.Y)} />
                  <line x1={gx} y1={gy} x2={x} y2={y} />
                </g>
              );
            })}
          </g>
        </svg>
      )}
      <div className="pins">
        {pins.map(({ it, x, y }, rank) => {
          const z = { zIndex: it.id === hover ? 99 : rank + 1 };
          if (it.pod) {
            const sts = it.members.map(statusOf), tally = STATUS.map((s, c) => [sts.filter(v => v === c).length, s.label]).filter(v => v[0]).map(v => `${v[0]} ${v[1]}`).join(', ');
            return (
              <button key={it.id} type="button" className={'pod' + (it.members.some(m => m.id === unitId) ? ' sel' : '') + (sts.every(dimmed) ? ' dim' : '')} style={{ left: x, top: y, ...z }}
                aria-label={`${it.label}, ${it.members.length} communities: ${tally}. Zoom in.`} onClick={() => onZoom(it.id)} {...tipEvents(it.id)}>
                {it.members.map((m, i) => <span key={m.id} className="podm" onClick={e => { e.stopPropagation(); onSelect(m.id); }}><Glyph code={sts[i]} size={15} icon={false} dim={dimmed(sts[i])} /></span>)}
                <span className={'ml ' + it.side}>{it.label}</span>
              </button>
            );
          }
          const st = statusOf(it.unit), sel = it.id === unitId, w = it.unit.weekly;
          return (
            <button key={it.id} type="button" className={'mk' + (sel ? ' sel' : '') + (dimmed(st) ? ' dim' : '')} style={{ left: x, top: y, width: it.size + 6, height: it.size + 6, ...z }} aria-pressed={sel}
              aria-label={`${it.label}: ${STATUS[st].label}. ${countText(w.n8[week], level)} valid tests in the last ${PARAMS.window} weeks, about ${Math.round(w.mu8[week])} expected.`} onClick={() => onSelect(it.id)} {...tipEvents(it.id)}>
              <Glyph code={st} size={it.size} ring />
              <span className={'ml ' + it.side}>{it.label}</span>
            </button>
          );
        })}
      </div>
      <div className="maptl">
        {zr && <button className="mapbtn" type="button" onClick={() => onZoom(null)}>‹ Whole of Australia</button>}
        <div className="maphint">{hint}</div>
      </div>
      {zr && (
        <svg className="locator" aria-hidden="true" viewBox={`${NATIONAL[0] - 160} ${NATIONAL[1] - 160} ${NATIONAL[2] - NATIONAL[0] + 320} ${NATIONAL[3] - NATIONAL[1] + 320}`}>
          <path d={ALL_LAND} /><rect x={target.cx - W / 2 / target.k} y={target.cy - H / 2 / target.k} width={W / target.k} height={H / target.k} rx="30" />
        </svg>
      )}
      <div className="mapnote"><span className="tag sim">Synthetic data</span><span>Locations are approximate and invented. Names are not real places.</span></div>
      <div className="mapctl" role="group" aria-label="Map view">
        <button className="mapbtn ic" type="button" aria-label="Turn the map anticlockwise" title="Turn anticlockwise" onClick={() => turn(-1)}>⟲</button>
        <button className="mapbtn ic" type="button" aria-label="Turn the map clockwise" title="Turn clockwise" onClick={() => turn(1)}>⟳</button>
        <button className="mapbtn ic" type="button" aria-label="Reset the view, north up" title="Reset view" onClick={reset}>
          <svg viewBox="-12 -12 24 24" width="18" height="18" aria-hidden="true" style={{ transform: `rotate(${view.yaw}rad)` }}><path d="M0 -9L4.6 3.2H-4.6Z" fill="var(--st-outbreak)" /><path d="M0 9L4.6 3.2H-4.6Z" fill="var(--axis)" /></svg>
        </button>
        <div className="seg">
          <button type="button" aria-pressed={!flat} onClick={() => setAim({ ...DEFAULT_VIEW })}>3D</button>
          <button type="button" aria-pressed={flat} onClick={() => { setView({ yaw: turns(view.yaw), pitch: view.pitch }); setAim({ ...FLAT_VIEW }); }}>Flat</button>
        </div>
      </div>
      {hovered && (
        <Tip x={hovered.x} y={hovered.y} h={hovered.it.h} W={W} H={H}>
          {hovered.it.pod ? (
            <>
              <div><b>{hovered.it.label}</b></div>
              <div className="h">{hovered.it.members.length} communities, alphabetical</div>
              {hovered.it.members.map(c => <div key={c.id} className="trow"><Glyph code={statusOf(c)} size={14} /><span>{c.name}</span><span className="sub">{STATUS[statusOf(c)].label}</span></div>)}
            </>
          ) : (
            <>
              <div className="h">{hovered.it.unit.region_name ? `${hovered.it.label} · ${hovered.it.unit.region_name}` : hovered.it.label}</div>
              <Chip code={statusOf(hovered.it.unit)} />
              <div className="sub">{countText(hovered.it.unit.weekly.n8[week], level)} valid tests in the last {PARAMS.window} weeks, about {Math.round(hovered.it.unit.weekly.mu8[week])} expected</div>
            </>
          )}
        </Tip>
      )}
    </div>
  );
}
