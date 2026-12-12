import { useLayoutEffect, useRef, useState } from 'react';
import Glyph from './Glyph.jsx';
import { PARAMS as P } from '../data.js';

/* The two-channel plane.
   x = tests done / tests expected, y = share positive / share expected, both on a log scale.
   Positives found = tests x share positive, so each diagonal is one number of positives: a count alarm sees only
   which diagonal a place is on, not whether it moved right (testing) or up (infection).
   The tinted zones are a reading guide drawn from the design settings. A unit's status comes from the weekly test, not the zone.
   paths: [{ pts: [{ x, y, title }], ghost, color, label, side: 'above' | 'below', end: status code, bell: index where a count alarm fires }]. */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const XT = [[0.25, '¼×'], [0.5, '½×'], [1, 'usual'], [2, '2×'], [3, '3×'], [4, '4×']], YT = [[0.5, '½×'], [1, 'usual'], [1.5, '1.5×'], [2, '2×']];

export default function Plane({ width: W = 440, height: H = 270, x: X = [0.25, 4], y: Y = [0.4, 2.5], iso, label, paths = [] }) {
  const host = useRef(null), tipRef = useRef(null), [tip, setTip] = useState(null);
  const m = { l: 52, r: 12, t: 10, b: 42 }, lg = Math.log2;
  const px = v => m.l + ((lg(clamp(v, X[0], X[1])) - lg(X[0])) / (lg(X[1]) - lg(X[0]))) * (W - m.l - m.r);
  const py = v => H - m.b - ((lg(clamp(v, Y[0], Y[1])) - lg(Y[0])) / (lg(Y[1]) - lg(Y[0]))) * (H - m.t - m.b);
  const zone = (x0, x1, y0, y1, fill) => <rect x={px(x0)} y={py(y1)} width={px(x1) - px(x0)} height={py(y0) - py(y1)} fill={fill} opacity=".17" />;
  const hot = text => (text ? {
    onPointerEnter: e => { const hb = host.current.getBoundingClientRect(), eb = e.currentTarget.getBoundingClientRect(); setTip({ text, x: eb.left - hb.left + eb.width / 2 + 10, y: Math.max(0, eb.top - hb.top - 32), w: hb.width }); },
    onPointerLeave: () => setTip(null),
  } : {});
  useLayoutEffect(() => { if (tip && tipRef.current) tipRef.current.style.left = clamp(tip.x, 0, Math.max(0, tip.w - tipRef.current.offsetWidth - 4)) + 'px'; });
  const xa = iso ? Math.max(X[0], iso / Y[1]) : 0, xb = iso ? Math.min(X[1], iso / Y[0]) : 0;

  return (
    <div className="viz" ref={host}>
      <svg viewBox={`0 0 ${W} ${H}`} className="plane" role="img" aria-label={label || 'Two-channel plane. Across: tests done against usual. Up: share of tests positive against usual. Right means more testing, up means a real increase, far left is a blind spot.'}>
        {zone(X[0], P.volume_down, Y[0], Y[1], 'var(--st-insufficient)')}
        {zone(P.volume_down, X[1], P.rise, Y[1], 'var(--st-outbreak)')}
        {zone(P.volume_up, X[1], Y[0], P.rise, 'var(--st-testing)')}
        {zone(P.volume_down, P.volume_up, Y[0], P.rise, 'var(--st-normal)')}
        <line x1={px(1)} x2={px(1)} y1={m.t} y2={H - m.b} stroke="var(--axis)" strokeWidth="1" />
        <line x1={m.l} x2={W - m.r} y1={py(1)} y2={py(1)} stroke="var(--axis)" strokeWidth="1" />
        {iso && <line x1={px(xa)} y1={py(iso / xa)} x2={px(xb)} y2={py(iso / xb)} stroke="var(--ink2)" strokeWidth="1.5" strokeDasharray="5 4" />}
        <line x1={m.l} x2={W - m.r} y1={H - m.b} y2={H - m.b} stroke="var(--obs)" strokeWidth="3" />
        <line x1={m.l} x2={m.l} y1={m.t} y2={H - m.b} stroke="var(--alt)" strokeWidth="3" />
        {XT.filter(([v]) => v >= X[0] && v <= X[1] && (v !== 3 || X[1] < 4)).map(([v, t]) => <text key={v} x={px(v)} y={H - m.b + 15} textAnchor={v === X[0] ? 'start' : v === X[1] ? 'end' : 'middle'}>{t}</text>)}
        {YT.filter(([v]) => v > Y[0] && v < Y[1] && (v !== 1.5 || Y[1] < 2.4)).map(([v, t]) => <text key={v} x={m.l - 7} y={py(v) + 4} textAnchor="end">{t}</text>)}
        <text x={(m.l + W - m.r) / 2} y={H - 7} textAnchor="middle" className="ax">Tests done →</text>
        <text x="13" y={(m.t + H - m.b) / 2} textAnchor="middle" className="ax" transform={`rotate(-90 13 ${(m.t + H - m.b) / 2})`}>Share positive →</text>
        <text x={W - m.r - 7} y={m.t + 17} textAnchor="end" className="zl">Real increase</text>
        <text x={W - m.r - 7} y={H - m.b - 9} textAnchor="end" className="zl">More testing</text>
        {px(P.volume_down) - m.l > 70 && <text x={m.l + 8} y={m.t + 17} className="zl">Blind spot</text>}
        <text x={(px(P.volume_down) + px(P.volume_up)) / 2} y={H - m.b - 9} textAnchor="middle" className="zl">Normal</text>
        {paths.map((pa, k) => {
          const base = pa.ghost || pa.pts; if (!base.length) return null;
          const at = d => [px(d.x), py(d.y)], q = pa.pts.map(at), gq = base.map(at), last = q[q.length - 1], line = v => v.map(c => c.join(',')).join(' ');
          const ys = gq.map(v => v[1]), bell = pa.bell >= 0 ? q[pa.bell] : null;
          return (
            <g key={k}>
              {pa.ghost && <polyline points={line(gq)} fill="none" stroke={pa.color} strokeWidth="2" strokeDasharray="1 6" strokeLinecap="round" opacity=".55" />}
              {q.length > 1 && <polyline points={line(q)} fill="none" stroke={pa.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
              {q.map((v, i) => {
                const hollow = i === 0;
                return (
                  <g key={i}>
                    <circle cx={v[0]} cy={v[1]} r={hollow ? 4 : 3} fill={hollow ? 'var(--surface)' : pa.color} stroke={hollow ? pa.color : 'var(--surface)'} strokeWidth={hollow ? 2 : 1} />
                    <circle cx={v[0]} cy={v[1]} r="9" fill="transparent" {...hot(pa.pts[i].title)} />
                  </g>
                );
              })}
              {bell && <rect x={bell[0] - 6} y={bell[1] - 6} width="12" height="12" fill="var(--ink)" stroke="var(--surface)" strokeWidth="2" transform={`rotate(45 ${bell[0]} ${bell[1]})`} {...hot('Count alarm fires here')} />}
              {last && pa.end != null && <Glyph code={pa.end} size={22} ring x={last[0] - 11} y={last[1] - 11} style={{ pointerEvents: 'none' }} />}
              {pa.label && <text x={gq[gq.length - 1][0]} y={pa.side === 'above' ? Math.min(...ys) - 12 : Math.max(...ys) + 24} textAnchor="middle" className="pl">{pa.label}</text>}
            </g>
          );
        })}
      </svg>
      {tip && <div className="tip" ref={tipRef} style={{ top: tip.y }}>{tip.text}</div>}
    </div>
  );
}
