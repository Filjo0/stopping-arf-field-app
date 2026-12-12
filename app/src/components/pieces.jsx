import Glyph, { Chip } from './Glyph.jsx';
import Chart from './Chart.jsx';
import { STATUS, mult } from '../outputs.js';

// A row of buttons where one is pressed.
export function Seg({ label, options, value, onChange, className = '' }) {
  return (
    <div className={'seg ' + className} role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

// The header's equation with live numbers: positives found = tests done × share positive, each against its usual value.
export function EqRow({ x, y }) {
  const Box = ({ cls = '', v, lab }) => <span className={'eqb ' + cls}><b>{mult(v)}</b><small>{lab}</small></span>;
  return (
    <div className="eq sm" role="img" aria-label={`Positives found ${mult(x * y)} usual, which is tests done ${mult(x)} usual times share positive ${mult(y)} usual`}>
      <Box v={x * y} lab="Positives found" /><span className="op" aria-hidden="true">=</span><Box cls="t" v={x} lab="Tests done" /><span className="op" aria-hidden="true">×</span><Box cls="s" v={y} lab="Share positive" />
    </div>
  );
}

// What each method says right now: a count alarm fires or stays silent, the two-channel method gives a status.
export function LiveRows({ on, status }) {
  return (
    <div className="live">
      <span className="who">A count alarm</span><span><span className={'pill' + (on ? '' : ' off')}>{on ? 'Fires' : 'Silent'}</span></span>
      <span className="who">Two-channel method</span><Chip code={status} size={20} />
    </div>
  );
}

// One cell per week, coloured and shaped by status. Normal weeks are a thin line, insufficient coverage is hollow, so it does not rest on colour.
export function StatusStrip({ status, band, labels }) {
  const runs = [];
  status.forEach((c, i) => { const last = runs[runs.length - 1]; if (last && last.c === c) last.to = i; else runs.push({ c, from: i, to: i }); });
  return (
    <div className="strip" role="img" aria-label={'Two-channel status week by week. ' + runs.map(r => `${labels[r.from]}${r.to > r.from ? ' to ' + labels[r.to] : ''}: ${STATUS[r.c].label}`).join('; ')}>
      {status.map((c, i) => <span key={i} className={'s' + c + (i >= band.from && i < band.to ? '' : ' out')} style={{ background: STATUS[c].color }} title={`${labels[i]}: ${STATUS[c].label}`} />)}
    </div>
  );
}
export function StripLegend({ codes = [0, 1, 2, 3, 4] }) {
  return <div className="legend">{codes.map(c => <span key={c}><i className={'k' + c} style={{ background: STATUS[c].color }} />{STATUS[c].label}</span>)}</div>;
}

// The plain-language reading: what is happening, is it genuine, how sure, what else is needed, what to consider.
export function Answers({ A, status, where }) {
  return (
    <div className="answers">
      <div className="q"><div className="k">What is happening</div><Chip code={status} /><p style={{ marginTop: 6 }}>{A.what}</p></div>
      {where}
      <div className="q"><div className="k">Is it likely a genuine increase in infection?</div><p>{A.genuine}</p></div>
      <div className="q"><div className="k">How confident are we?</div><p>{A.conf}</p><p className="sub">{A.power}</p></div>
      <div className="q"><div className="k">What additional information is needed?</div><ul>{A.need.map(s => <li key={s}>{s}</li>)}</ul></div>
      <div className={'q' + (where ? '' : ' wide')}><div className="k">What action should be considered? (for human review)</div><ul>{A.act.map(s => <li key={s}>{s}</li>)}</ul></div>
    </div>
  );
}

// The three running totals behind a status: positivity above expected, testing above expected, testing below expected.
export function EvidenceCharts({ weekly: w, h, labels, marker, band }) {
  const One = ({ title, values, limit, extra = [] }) => (
    <div>
      <h3>{title}</h3>
      <Chart labels={labels} series={[{ name: 'Evidence', type: 'line', values, color: 'var(--obs)' }]} hlines={[{ y: limit, label: 'Signal level', color: 'var(--st-outbreak)' }, ...extra]}
        marker={marker} band={band} height={150} width={420} table={false} yMax={Math.max(limit * 1.6, 1)} title={title} />
    </div>
  );
  return (
    <div className="charts3">
      <One title="Positivity above expected" values={w.s_pos} limit={h.pos} extra={[{ y: h.watch, label: 'Watch level', color: 'var(--st-increasing)' }]} />
      <One title="Testing above expected" values={w.s_up} limit={h.up} />
      <One title="Testing below expected" values={w.s_down} limit={h.down} />
    </div>
  );
}

export { Glyph, Chip };
