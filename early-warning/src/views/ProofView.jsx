import { useEffect, useState } from 'react';
import Chart from '../components/Chart.jsx';
import Plane from '../components/Plane.jsx';
import { Seg, EqRow, LiveRows, StatusStrip, StripLegend, Answers, EvidenceCharts, Chip } from '../components/pieces.jsx';
import { DATA, PARAMS, COMM, REG, WEEK_LABELS as wl } from '../data.js';
import { STATUS, TRUTH, pct, explain, ratioPts } from '../outputs.js';

const demoIsRegion = D => (D.level || (REG[D.id] ? 'region' : 'community')) === 'region';
const endOf = (D, sc) => Math.min(sc.n.length - 1, D.start + sc.duration - 1);
// When a count alarm fired, in words relative to the start of the scenario.
const alarm = (D, sc, i) => (i == null ? { on: false, text: '' }
  : { on: true, text: i < D.start ? `in week ${i + 1}, before anything changed` : i < D.start + sc.duration ? `${i - D.start + 1} ${i === D.start ? 'week' : 'weeks'} in` : 'after the window' });

// One scenario week by week: tests done against expected, the status strip underneath, and what each method ended up saying.
function Pane({ D, sc, yMax }) {
  const band = { from: D.start, to: D.start + sc.duration }, a = alarm(D, sc, sc.count_cusum);
  const win = sc.status.slice(band.from, band.to), last = sc.status[endOf(D, sc)], weeksAt = code => `${win.filter(v => v === code).length} of ${win.length} weeks`;
  return (
    <div className="pane">
      <h3>{sc.label}</h3>
      <div className="truth"><span className="tag">Truth</span><b>{TRUTH[sc.truth]}</b><span className="sub">Tests per week, status underneath</span></div>
      <Chart labels={wl} band={band} xName="Week" yMax={yMax} height={164} width={440} title={`Valid tests per week, ${sc.label}`}
        series={[{ name: 'Tests done', type: 'bar', values: sc.n, color: 'var(--obs)', fmt: v => v }, { name: 'Expected', type: 'line', values: sc.mu, color: 'var(--exp)', fmt: v => v.toFixed(1) }]}
        flags={[{ at: sc.count_cusum, label: 'Count alarm' }]} below={<StatusStrip status={sc.status} band={band} labels={wl} />} />
      <div className="says">
        <div className="who">A count alarm says</div>
        <div className="what"><div className="said"><span className={'pill' + (a.on ? '' : ' off')}>{a.on ? 'Outbreak alarm' : 'No alarm'}</span><span className="txt">{a.text}</span></div><div className="sub">CUSUM on the count of positive results</div></div>
        <div className="who">The two-channel method says</div>
        <div className="what">
          <div className="said"><Chip code={last} size={22} /><span className="sub">{weeksAt(last)}</span></div>
          {[...new Set(win)].filter(v => v !== 0 && v !== last).map(code => <div key={code} className="said also"><span className="sub">Also:</span><Chip code={code} /><span className="sub">{weeksAt(code)}</span></div>)}
        </div>
      </div>
    </div>
  );
}

// Every simulated scenario, one at a time: the truth, what a count rule says, what the two-channel method says and why.
function Explorer({ D, scenario, onScenario }) {
  const sc = D.scenarios.find(s => s.key === scenario) || D.scenarios[0], isRegion = demoIsRegion(D);
  const band = { from: D.start, to: D.start + sc.duration }, end = endOf(D, sc), seen = [...new Set(sc.status.slice(band.from, band.to))].sort();
  const when = i => (i == null ? 'No alarm' : i < D.start ? `Alarm in week ${i + 1}, before anything changed` : i < D.start + sc.duration ? `Alarm ${i - D.start + 1} ${i === D.start ? 'week' : 'weeks'} in` : 'Alarm after the window');
  const src = isRegion ? REG[D.id] : COMM[D.id];
  const fake = { ...D, weekly: sc, power: D.power ?? (src && src.power), tests_needed: D.tests_needed ?? (src && src.tests_needed), members: isRegion ? [] : undefined };
  const A = explain(fake, end, PARAMS, isRegion ? 'regions' : 'communities', false);
  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <div className="row" style={{ marginBottom: 6 }}><span className="tag sim">Simulated</span><h2 style={{ margin: 0 }}>What each method says when we know the truth</h2></div>
        <p className="sub">Each scenario is applied on top of the real 2025 series of {D.community} for the shaded weeks. Same random seed for every scenario; this is one example, the rates are under Evidence and methods.</p>
        <Seg label="Scenario" className="picker" options={D.scenarios.map(s => [s.key, s.label])} value={sc.key} onChange={onScenario} />
      </div>
      <div className="stat">
        <div className="card"><div className="sub">Truth</div><div className="v sm">{TRUTH[sc.truth]}</div><div className="sub">{sc.note}</div></div>
        <div className="card"><div className="sub">Count rule: 4-week positives above mean + 2 SD</div><div className="v sm">{when(sc.count_threshold)}</div></div>
        <div className="card"><div className="sub">Count CUSUM on positives</div><div className="v sm">{when(sc.count_cusum)}</div></div>
        <div className="card"><div className="sub">Two-channel status during the window</div>{seen.map(c => <div key={c} style={{ marginTop: 3 }}><Chip code={c} /></div>)}</div>
      </div>
      <div className="charts" style={{ marginBottom: 14 }}>
        <div>
          <h3>Valid tests per week, with the two-channel status for each week underneath</h3>
          <Chart labels={wl} band={band} xName="Week" below={<StatusStrip status={sc.status} band={band} labels={wl} />} title={`Valid tests per week, ${sc.label}`}
            series={[{ name: 'Tests done', type: 'bar', values: sc.n, color: 'var(--obs)', fmt: v => v }, { name: 'Expected', type: 'line', values: sc.mu, color: 'var(--exp)', fmt: v => v.toFixed(1) }]} />
          <StripLegend />
        </div>
        <div>
          <h3>Positive results, 4-week total (what a count rule watches)</h3>
          <Chart labels={wl} band={band} xName="Week" title={`Positive results in 4 weeks, ${sc.label}`} series={[{ name: 'Positives in 4 weeks', type: 'line', values: sc.pos4, color: 'var(--obs)', fmt: v => v }]}
            hlines={[{ y: D.count_limit ?? sc.count_limit, label: 'Count rule alarm level', color: 'var(--st-outbreak)' }]} />
        </div>
      </div>
      <h2>Why the two-channel method reads it that way</h2>
      <EvidenceCharts weekly={sc} h={D.h} labels={wl} marker={end} band={band} />
      <h2 style={{ marginTop: 16 }}>What the reviewer would see in the last week of the window</h2>
      <Answers A={A} status={sc.status[end]} />
    </div>
  );
}

/* Does it work? One place, the same weeks, two truths: only testing doubled, or infection doubled.
   A count alarm fires on both. On the two-channel plane one path moves right and the other moves up. */
export default function ProofView({ ui, setUi }) {
  const D = ui.demoLevel === 'region' && DATA.demo_region ? DATA.demo_region : DATA.demo, isRegion = demoIsRegion(D), E = DATA.evaluation;
  const pair = ['testing_surge', 'outbreak_more'].map(k => D.scenarios.find(s => s.key === k)), steps = pair[0].duration;
  const [step, setStep] = useState(steps), [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return undefined;
    if (step >= steps) { setPlaying(false); return undefined; }
    const t = setTimeout(() => setStep(step + 1), 550);
    return () => clearTimeout(t);
  }, [playing, step, steps]);
  // Arriving from a stress-test row: go straight to the scenario explorer.
  useEffect(() => { if (ui.jump) { const x = document.getElementById('explorer'); if (x && x.scrollIntoView) x.scrollIntoView({ block: 'start' }); setUi({ jump: false }); } }, [ui.jump, setUi]);
  const play = () => { if (playing) return setPlaying(false); if (step >= steps) setStep(0); setPlaying(true); };

  const i = D.start - 1 + step;
  const SC = [[pair[0], 'var(--st-testing)', 'Only testing doubled', 'below'], [pair[1], 'var(--st-outbreak)', 'Infection doubled', 'above']];
  const paths = SC.map(([sc, color, label, side]) => {
    const all = ratioPts(sc, D.start - 1, endOf(D, sc), wl), pts = all.filter(d => d.i <= i);
    return { pts, ghost: all, color, label, side, end: sc.status[Math.min(i, endOf(D, sc))], bell: pts.findIndex(d => d.i === sc.count_cusum) };
  });
  const yMax = (() => { const m = Math.max(...pair.flatMap(s => [...s.n, ...s.mu])) * 1.08, raw = m / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw); return Math.ceil(m / st) * st; })();
  const [a0, a1] = pair.map(s => s.count_cusum != null), [e0, e1] = pair.map(s => STATUS[s.status[endOf(D, s)]].label);
  const take = a0 && a1 && e0 !== e1 ? 'Same count alarm. Different truth.'
    : (a0 && a1 ? 'A count alarm fires in both. ' : a0 || a1 ? `A count alarm fires in ${a0 ? 'the first' : 'the second'} only. ` : 'A count alarm fires in neither. ') + (e0 !== e1 ? 'The two-channel method tells them apart.' : `The two-channel method ends both on "${e0}".`);

  const R = k => E.region.rows.find(r => r.scenario === k), ts = R('testing_surge'), om = R('outbreak_more');
  const bands = Object.keys(E.bands), mults = [...new Set(E.power_grid.map(g => g.multiplier))];
  const g = E.power_grid.find(x => x.multiplier === ui.mult && x.k === 2) || E.power_grid[0];

  return (
    <>
      <div className="card">
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div style={{ flex: 1, minWidth: 280 }}>
            <h2 className="takeaway">{take}</h2>
            <div className="row" style={{ gap: 8 }}><span className="tag sim">Simulated</span><span className="sub">{D.community}, same weeks, two truths. Press Play.</span></div>
          </div>
          {DATA.demo_region && <Seg label="Example shown" options={[['region', 'Whole region'], ['community', 'Single community']]} value={isRegion ? 'region' : 'community'} onChange={v => { setPlaying(false); setUi({ demoLevel: v }); }} />}
        </div>
        <div className="top">
          <div className="pane planebox">
            <Plane width={760} height={330} x={[0.4, 3]} y={[0.62, 2.1]} iso={2} paths={paths}
              label={`Two simulated scenarios in ${D.community} on the two-channel plane, week ${step} of ${steps}. When only testing doubles the path moves right. When infection doubles the path moves up. A count alarm fires on both.`} />
            <div className="scrub">
              <button type="button" className="playbtn" onClick={play}>{playing ? '❚❚ Pause' : '▶ Play'}</button>
              <input type="range" min="0" max={steps} step="1" value={step} aria-label="Week of the scenario" onChange={e => { setPlaying(false); setStep(Number(e.target.value)); }} />
              <b className="wk">{step ? `Week ${step} of ${steps}` : 'Before it starts'}</b>
            </div>
            <div className="pleg"><span><i />Count alarm fires</span><span><i className="dash" /> Same number of positives along this line</span><span>One dot per week (8-week window)</span></div>
          </div>
          <div className="livecol">
            {SC.map(([sc, color, label]) => {
              const j = Math.min(i, endOf(D, sc)), x = sc.mu8[j] > 0 ? sc.n8[j] / sc.mu8[j] : 0, y = sc.e8[j] > 0 ? sc.y8[j] / sc.e8[j] : 0;
              return <div key={sc.key} className="pane livecard"><h3><i className="sw" style={{ background: color }} />{label}</h3><EqRow x={x} y={y} /><LiveRows on={sc.count_cusum != null && sc.count_cusum <= j} status={sc.status[j]} /></div>;
            })}
          </div>
        </div>
        <div className="nums3">
          <div className="numt hero">
            <div className="big"><span>{pct(ts.count_cusum.signal)}<small>count alarm</small></span><span className="arrow" aria-hidden="true">→</span><span>{pct(ts.two_channel.signal)}<small>ours</small></span></div>
            <div className="lab">False outbreak alarms when only testing doubles</div><div className="sub">Region, 12 weeks</div>
          </div>
          <div className="numt hero">
            <div className="big"><span>{pct(om.two_channel.signal)}</span><span className="unit2">in {om.two_channel.median_delay_weeks} weeks</span></div>
            <div className="lab">Real doublings flagged</div><div className="sub">Region, median weeks to signal</div>
          </div>
          <div className="numt">
            <div className="lab strong">One community alone: how much testing does it take?</div>
            <Seg label="Testing rate" options={mults.map(mu => [mu, mu === 1 ? 'Today' : mu + '× testing'])} value={g.multiplier} onChange={v => setUi({ mult: v })} />
            <div className="pbars">{bands.map(bn => <div key={bn} className="meter"><span className="mlab">{bn}</span><span className="track"><i style={{ width: Math.round(g.power[bn] * 100) + '%' }} /></span><b>{pct(g.power[bn])}</b></div>)}</div>
            <div className="sub" style={{ marginTop: 8 }}>Share of doublings flagged in 12 weeks, by population served</div>
          </div>
        </div>
        <p className="sub" style={{ margin: '12px 2px 0' }}>Injected into {D.community}'s real 2025 data. One example, same seed; the rates are in the figures above.</p>
      </div>
      <details className="card explore">
        <summary>Week by week: tests done and status</summary>
        <div><StripLegend /><div className="cmp"><Pane D={D} sc={pair[0]} yMax={yMax} /><Pane D={D} sc={pair[1]} yMax={yMax} /></div></div>
      </details>
      <details className="card explore" id="explorer" open={ui.explore} onToggle={e => { if (e.currentTarget.open !== ui.explore) setUi({ explore: e.currentTarget.open }); }}>
        <summary>All {D.scenarios.length} scenarios, one at a time</summary>
        {ui.explore && <Explorer D={D} scenario={ui.scenario} onScenario={k => setUi({ scenario: k })} />}
      </details>
    </>
  );
}
