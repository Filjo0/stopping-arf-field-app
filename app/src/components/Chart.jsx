import { useLayoutEffect, useRef, useState } from 'react';
import { small } from '../outputs.js';

/* One chart for the whole app: bars, lines, dots with intervals, reference lines, a shaded band, a marker and flags.
   One y axis. Hovering shows every series at that position; "Show as table" gives the same numbers as text.
   series: [{ name, type: 'bar' | 'line' | 'dot', values, color, lo, hi, fmt, count }]. `count` marks a series of people counts:
   with level = 'communities', values from 1 to 4 are drawn faint at a fixed height and read as "under 5". */
export default function Chart({ labels, tipLabels, series, hlines, band, marker, flags: allFlags, below, width: W = 640, height: H = 190, yMax, yFmt, xEvery, xName, title, table = true, level }) {
  const host = useRef(null), plot = useRef(null), tip = useRef(null), [hover, setHover] = useState(null);
  const flags = (allFlags || []).filter(f => f.at != null), m = { l: 38, r: 10, t: flags.length ? 20 : 8, b: 22 };
  const n = labels.length, bw = (W - m.l - m.r) / n;
  const vals = series.flatMap(s => [...s.values, ...(s.hi || [])]).concat((hlines || []).map(h => h.y)).filter(v => v != null);
  let max = yMax || Math.max(1e-9, ...vals) * 1.08;
  const raw = max / 4, p10 = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(k => k * p10).find(k => k >= raw);
  if (!yMax) max = Math.ceil(max / step) * step;
  const x = i => m.l + bw * (i + 0.5), y = v => H - m.b - (v / max) * (H - m.t - m.b);
  const yf = yFmt || (v => +v.toFixed(2)), ticks = []; for (let v = 0; v <= max + 1e-9; v += step) ticks.push(v);
  const every = xEvery || Math.ceil(n / 9), names = tipLabels || labels;
  const show = (s, v, i) => (v == null ? s.na || 'n/a' : s.count && small(v, level) ? 'under 5' : (s.fmt || yf)(v, i));
  const flagsAt = i => flags.filter(f => f.at === i);

  useLayoutEffect(() => {
    if (hover == null || !tip.current) return;
    const g = plot.current.getBoundingClientRect(), h = host.current.getBoundingClientRect();
    tip.current.style.left = Math.min((x(hover) / W) * g.width + 12, g.width - tip.current.offsetWidth - 4) + 'px';
    tip.current.style.top = g.top - h.top + 6 + 'px';
  });
  const onMove = e => { const g = plot.current.getBoundingClientRect(), px = ((e.clientX - g.left) / g.width) * W; setHover(Math.max(0, Math.min(n - 1, Math.floor((px - m.l) / bw)))); };

  return (
    <div className="viz" ref={host}>
      {(series.length > 1 || hlines) && (
        <div className="legend">
          {series.map(s => <span key={s.name}><i className={s.type === 'bar' ? '' : 'ln'} style={{ background: s.color }} />{s.name}</span>)}
          {(hlines || []).map(h => <span key={h.label}><i className="ln" style={{ background: h.color || 'var(--axis)' }} />{h.label}</span>)}
        </div>
      )}
      <svg ref={plot} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title || 'chart'}>
        {band && <rect x={m.l + bw * band.from} y={m.t} width={bw * (band.to - band.from)} height={H - m.t - m.b} fill="var(--band)" />}
        {ticks.map(v => <g key={v}><line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke={v === 0 ? 'var(--axis)' : 'var(--grid)'} strokeWidth="1" /><text x={m.l - 6} y={y(v) + 4} textAnchor="end">{yf(v)}</text></g>)}
        {labels.map((lb, i) => (i % every === 0 ? <text key={i} x={x(i)} y={H - 6} textAnchor="middle">{lb}</text> : null))}
        {(hlines || []).map(h => <line key={h.label} x1={m.l} x2={W - m.r} y1={y(h.y)} y2={y(h.y)} stroke={h.color || 'var(--axis)'} strokeWidth="1.5" />)}
        {series.map(s => {
          if (s.type === 'bar') {
            const w = Math.max(2, Math.min(24, bw - 2));
            return <g key={s.name}>{s.values.map((v, i) => {
              if (v == null || v <= 0) return null;
              const hid = s.count && small(v, level), top = y(hid ? 2.5 : v), h = y(0) - top, r = Math.min(4, w / 2, h);
              return <path key={i} d={`M${x(i) - w / 2},${y(0)}V${top + r}q0,${-r} ${r},${-r}H${x(i) + w / 2 - r}q${r},0 ${r},${r}V${y(0)}Z`} fill={s.color} opacity={hid ? 0.35 : 1} />;
            })}</g>;
          }
          if (s.type === 'line') {
            let d = '', pen = false;
            s.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i) + ',' + y(v); pen = true; });
            return <path key={s.name} d={d} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />;
          }
          return <g key={s.name}>{s.values.map((v, i) => (v == null ? null : (
            <g key={i}>
              {s.lo && <line x1={x(i)} x2={x(i)} y1={y(Math.min(max, s.hi[i]))} y2={y(s.lo[i])} stroke={s.color} strokeWidth="1.5" opacity="0.45" />}
              <circle cx={x(i)} cy={y(v)} r="4" fill={s.color} stroke="var(--surface)" strokeWidth="2" />
            </g>
          )))}</g>;
        })}
        {marker != null && <line x1={x(marker)} x2={x(marker)} y1={m.t} y2={H - m.b} stroke="var(--ink)" strokeWidth="1" opacity="0.5" />}
        {flags.map(f => {
          const right = x(f.at) > W * 0.7;
          return <g key={f.label}><line x1={x(f.at)} x2={x(f.at)} y1={m.t - 4} y2={H - m.b} stroke="var(--ink)" strokeWidth="1.5" /><text x={x(f.at) + (right ? -5 : 5)} y={m.t - 8} textAnchor={right ? 'end' : 'start'} className="flag">{f.label}</text></g>;
        })}
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={m.t} y2={H - m.b} stroke="var(--ink2)" strokeWidth="1" />}
        <rect x={m.l} y={m.t} width={W - m.l - m.r} height={H - m.t - m.b} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
      </svg>
      {below && <div style={{ marginLeft: (m.l / W) * 100 + '%', marginRight: (m.r / W) * 100 + '%' }}>{below}</div>}
      {hover != null && (
        <div className="tip" ref={tip}>
          <div className="h">{names[hover]}</div>
          {series.map(s => <div key={s.name}><b>{show(s, s.values[hover], hover)}</b> {s.name}</div>)}
          {flagsAt(hover).map(f => <div key={f.label}><b>{f.label}</b></div>)}
        </div>
      )}
      {table && (
        <details>
          <summary>Show as table</summary>
          <div className="scroll">
            <table>
              <thead><tr><th>{xName || 'Period'}</th>{series.map(s => <th key={s.name} className="n">{s.name}</th>)}</tr></thead>
              <tbody>{labels.map((lb, i) => <tr key={i}><td>{names[i] + (flagsAt(i).length ? ' (' + flagsAt(i).map(f => f.label).join(', ') + ')' : '')}</td>{series.map(s => <td key={s.name} className="n">{show(s, s.values[i], i)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
