import { useEffect, useRef } from 'react';
import Chart from './Chart.jsx';
import { Answers, EvidenceCharts } from './pieces.jsx';
import { META, PARAMS, COMM, LAST_WEEK, WEEK_LABELS, byName, fmtDate, fmtMonth } from '../data.js';
import { explain, whereLine, interval, small } from '../outputs.js';

// Everything behind one place's outputs: the reading in words, tests and positivity by month, the running evidence, and the outlook.
export default function PlaceEvidence({ unit: u, week, level, onSelect }) {
  const top = useRef(null);
  useEffect(() => { if (top.current && top.current.scrollIntoView) top.current.scrollIntoView({ block: 'start', behavior: window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, []);
  const A = explain(u, week, PARAMS, level), st = u.weekly.status[week];
  const keep = META.months.indexOf(META.weeks[week].slice(0, 7)) + 1, months = META.months.slice(0, keep), ml = months.map(fmtMonth), M = u.monthly;
  // A month's share positive is not drawn when it would reveal a count under 5 in a single community.
  const hide = i => level === 'communities' && (M.n[i] < 5 || small(M.y[i], level) || small(M.n[i] - M.y[i], level));
  const share = months.map((_, i) => (M.n[i] > 0 && !hide(i) ? M.y[i] / M.n[i] : null)), iv = months.map((_, i) => interval(M.y[i], M.n[i]));
  const ch = u.seasonal_change;
  const where = (
    <div className="q">
      <div className="k">Where</div><p>{whereLine(u)}</p>
      {COMM[u.id]
        ? <p>Read together with its region: <button type="button" className="link" onClick={() => onSelect(u.region)}>{u.region_name}</button>.</p>
        : <p>Communities in this region: {u.members.map(id => COMM[id]).sort(byName).map((c, i) => <span key={c.id}>{i ? ', ' : ''}<button type="button" className="link" onClick={() => onSelect(c.id)}>{c.name}</button></span>)}.</p>}
      <p className="sub">Shown on the map. The location is approximate and synthetic.</p>
    </div>
  );
  return (
    <div className="evidence" ref={top}>
      <div className="card">
        <div className="row between" style={{ marginBottom: 10 }}><h2 style={{ margin: 0 }}>Evidence: {u.name}</h2><span className="tag">Week of {fmtDate(META.weeks[week])}</span></div>
        <Answers A={A} status={st} where={where} />
      </div>
      <div className="card">
        <div className="charts">
          <div>
            <h3>Valid tests per month</h3>
            <Chart labels={ml} xName="Month" level={level} title={`Valid tests per month, ${u.name}`} series={[
              { name: 'Tests done', type: 'bar', values: M.n.slice(0, keep), color: 'var(--obs)', count: true, fmt: v => v },
              { name: 'Expected from population and season', type: 'line', values: M.mu.slice(0, keep), color: 'var(--exp)', fmt: v => v.toFixed(1) }]} />
          </div>
          <div>
            <h3>Share of tests positive, with 90% interval</h3>
            <Chart labels={ml} xName="Month" yMax={1} yFmt={v => Math.round(v * 100) + '%'} title={`Share of tests positive by month, ${u.name}`} series={[
              { name: 'Positive', type: 'dot', values: share, lo: iv.map(v => v[0]), hi: iv.map(v => v[1]), color: 'var(--obs)' },
              { name: 'Expected for the presentations tested', type: 'line', values: months.map((_, i) => (M.n[i] > 0 ? M.e[i] / M.n[i] : u.p_bar)), color: 'var(--exp)' }]} />
          </div>
        </div>
      </div>
      <div className="card">
        <h2>Accumulated evidence, week by week</h2>
        <p className="sub">Each line adds up weekly evidence and falls back when weeks look normal. Crossing the signal level happens by chance about once in {Math.round(1 / PARAMS.false_alarm)} years per unit.</p>
        <EvidenceCharts weekly={u.weekly} h={u.h} labels={WEEK_LABELS} marker={week} />
      </div>
      {u.forecast && week === LAST_WEEK && (
        <div className="card">
          <h2>Outlook if nothing unusual happens</h2>
          <p>{ch >= 1.15 ? `Seasonal rise expected: about ${Math.round((ch - 1) * 100)}% more presentations over the next 3 months than the last 3. Consider checking testing supplies and staffing ahead of it.`
            : ch <= 0.87 ? `Seasonal fall expected: about ${Math.round((1 - ch) * 100)}% fewer presentations over the next 3 months.` : 'No seasonal change expected over the next 3 months.'}</p>
          <table>
            <thead><tr><th>Month</th><th className="n">Tests expected (80% range)</th><th className="n">Positives expected (80% range)</th></tr></thead>
            <tbody>{META.forecast_months.map((mth, i) => (
              <tr key={mth}><td>{fmtMonth(mth)}</td>
                <td className="n">{Math.round(u.forecast.tests.mean[i])} ({u.forecast.tests.lo[i]} to {u.forecast.tests.hi[i]})</td>
                <td className="n">{Math.round(u.forecast.positives.mean[i])} ({u.forecast.positives.lo[i]} to {u.forecast.positives.hi[i]})</td></tr>
            ))}</tbody>
          </table>
          <p className="sub" style={{ marginTop: 6 }}>A forecast of detected cases at normal testing, not of infections. Counts outside the range are a prompt to look, not proof of a change.</p>
        </div>
      )}
    </div>
  );
}
