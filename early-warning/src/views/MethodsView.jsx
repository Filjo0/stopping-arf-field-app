import Chart from '../components/Chart.jsx';
import { Seg, StripLegend } from '../components/pieces.jsx';
import { DATA, META, fmtDate, fmtMonth } from '../data.js';
import { STATUS, TRUTH, pct } from '../outputs.js';

const Table = ({ head, rows }) => (
  <table>
    <thead><tr>{head.map(([text, num]) => <th key={text} className={num ? 'n' : ''}>{text}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={head[j][1] ? 'n' : head[j][2] || ''}>{c}</td>)}</tr>)}</tbody>
  </table>
);
const ci = v => `${(v[0] * 100).toFixed(1)}% (${(v[1] * 100).toFixed(1)} to ${(v[2] * 100).toFixed(1)})`;
const pv = p => (p < 0.001 ? '< 0.001' : p.toFixed(3));

/* How well it works. Sensitivity and lead time are simulated, because the provided data has no outbreaks to find. */
function Evaluation({ ui, setUi, onOpenScenario }) {
  const E = DATA.evaluation, F = DATA.forecast, R = E.real, level = ui.evalLevel;
  const row = k => E.community.rows.find(r => r.scenario === k), rrow = k => E.region.rows.find(r => r.scenario === k);
  const Tile = ({ v, label, sub }) => <div className="card"><div className="v">{v}</div><div>{label}</div><div className="sub">{sub}</div></div>;
  const surge = E[level].rows.find(r => r.scenario === "testing_surge");
  const bands = Object.keys(E.bands), ks = [...new Set(E.power_grid.map(g => g.k))];
  return (
    <>
      <div className="row" style={{ marginBottom: 10 }}>
        <span className="tag sim">Simulated</span>
        <span className="sub" style={{ flex: 1, minWidth: 260 }}>Sensitivity and lead time come from {E.community.reps.toLocaleString('en-AU')} simulated years per community, because the provided data has no outbreaks to find. False signals are also checked on the synthetic 2025 data below.</span>
      </div>
      <div className="stat">
        <Tile v={`${pct(surge.count_cusum.signal)} → ${(100*surge.two_channel.signal).toFixed(1)}%`} label="Simulated false outbreak alarms during a testing surge" sub={`Count CUSUM vs two-channel · ${level==='region'?'whole region':'single community'}`} />
        <Tile v={pct(rrow('testing_surge').labels['More testing, positivity stable'])} label="Testing surges correctly labelled as more testing" sub="Region level" />
        <Tile v={`${pct(rrow('outbreak_more').two_channel.signal)} in ${rrow('outbreak_more').two_channel.median_delay_weeks} wk`} label="Region-wide doubling flagged as unusual positivity" sub="Within 12 weeks; median weeks to signal" />
        <Tile v={pct(row('outbreak_flat').two_channel.signal)} label="Same doubling flagged in a single community" sub="Current testing rate is too low. See the table below." />
      </div>
      <div className="card">
        <div className="row between" style={{ marginBottom: 6 }}>
          <h2 style={{ margin: 0 }}>Stress tests: what each method says when we know the truth</h2>
          <Seg label="Level" options={[['community', 'Single community'], ['region', 'Whole region']]} value={level} onChange={v => setUi({ evalLevel: v })} />
        </div>
        <StripLegend />
        <div className="stress">
          {E[level].rows.map(r => {
            const shares = STATUS.map(s => r.end_state[s.label] || 0), top = shares.indexOf(Math.max(...shares));
            return (
              <button key={r.scenario} type="button" className="srow" title="Open this scenario" onClick={() => onOpenScenario(r.scenario, level)}>
                <span className="sl"><b>{r.label}</b><span className="sub">Truth: {TRUTH[r.truth].toLowerCase()}</span></span>
                <span className="sk">Count alarm</span><span className="track"><i style={{ width: r.count_cusum.signal * 100 + '%', background: 'var(--ink2)' }} /></span><span className="sv">{pct(r.count_cusum.signal)} fire</span>
                <span className="sk">Two-channel</span>
                <span className="stack">{shares.map((v, c) => (v >= 0.005 ? <i key={c} className={'k' + c} style={{ flex: `${v} 0 0`, background: STATUS[c].color }} title={`${STATUS[c].label}: ${pct(v)} of runs`} /> : null))}</span>
                <span className="sv">{pct(shares[top])} {STATUS[top].label}</span>
              </button>
            );
          })}
        </div>
        <p className="sub" style={{ marginTop: 8 }}>Count alarm: share of simulated runs in which a CUSUM on positive counts fires within 12 weeks. Two-channel: status at the end of the 12 weeks. Select a row to open that scenario.</p>
        <details>
          <summary>Full table</summary>
          <div className="scroll">
            <Table head={[['Scenario (12 weeks)'], ['Count rule alarms', 1], ['Count CUSUM alarms', 1], ['Two-channel: unusual positivity', 1], ['Median weeks to signal', 1], ['Two-channel: watch level reached', 1], ['Labelled more testing', 1], ['Labelled insufficient coverage', 1]]}
              rows={E[level].rows.map(r => [<><div>{r.label}</div><div className="sub">{r.note}</div></>, pct(r.count_threshold.signal), pct(r.count_cusum.signal), pct(r.two_channel.signal),
                r.two_channel.signal >= 0.1 ? r.two_channel.median_delay_weeks ?? '–' : '–', pct(r.labels['Increasing observed burden']), pct(r.labels['More testing, positivity stable']), pct(r.labels['Insufficient surveillance coverage'])])} />
          </div>
          <p className="sub" style={{ marginTop: 8 }}>The first row is a full year with no change, so it shows false signals per year. The count rule is the common "4-week count above mean + 2 SD". The count CUSUM is tuned to the same false-signal rate as the two-channel method. A count method cannot separate a testing surge from an outbreak: its alarm rates for the two are almost the same.</p>
        </details>
      </div>
      <div className="card">
        <div className="row between" style={{ marginBottom: 6 }}>
          <h2 style={{ margin: 0 }}>How much testing would community-level detection take?</h2>
          <Seg label="Outbreak size" options={ks.map(k => [k, `Infection ×${k}`])} value={ui.ksize} onChange={v => setUi({ ksize: v })} />
        </div>
        <p className="sub">Chance that a single community raises a potential-outbreak signal within 12 weeks, at the same false-signal rate. Darker is more likely.</p>
        <table className="heat">
          <thead><tr><th>Testing rate</th>{bands.map(b => <th key={b} className="n">{b} ({E.bands[b]} communities)</th>)}</tr></thead>
          <tbody>{E.power_grid.filter(g => g.k === ui.ksize).map(g => (
            <tr key={g.multiplier}><td>{g.multiplier === 1 ? `Today (${g.tests_per_1000} per 1,000 a year)` : `${g.multiplier}× today`}</td>
              {bands.map(b => <td key={b} className="n hc" title={`${pct(g.power[b])} of doublings flagged within 12 weeks`} style={{ background: `color-mix(in srgb, var(--obs) ${Math.round(g.power[b] * 90)}%, transparent)`, color: g.power[b] > 0.75 ? '#fff' : undefined }}>{pct(g.power[b])}</td>)}</tr>
          ))}</tbody>
        </table>
        <details>
          <summary>Full table</summary>
          <div className="scroll">
            <Table head={[['Tests per 1,000 people per year'], ['Outbreak size'], ...bands.map(b => [`${b} (${E.bands[b]} communities)`, 1]), ['Median weeks to signal', 1]]}
              rows={E.power_grid.map(g => [`${g.tests_per_1000}${g.multiplier === 1 ? ' (current)' : ` (${g.multiplier}x current)`}`, `Infection x${g.k}`, ...bands.map(b => pct(g.power[b])), g.delay ?? '–'])} />
          </div>
        </details>
      </div>
      <div className="card">
        <h2>Signals in the synthetic records</h2>
        <p className="sub">Positivity in the provided data is statistically constant (chi-square per degree of freedom {DATA.baseline.homogeneity['community-month'].chi2_per_df} over community-months), so every signal in it is a false signal. The baseline was learned on {fmtDate(META.train[0])} to {fmtDate(META.train[1])} and never saw the monitored weeks.</p>
        <Table head={[[`Synthetic records, ${R.weeks} monitored weeks, ${META.communities} communities`], ['Communities that signalled', 1], ['Expected by chance', 1]]}
          rows={[['Unusual positivity, review', R.outbreak, R.expected_false_per_channel], ['More testing, positivity stable', R.testing, '≤ ' + R.expected_false_per_channel], ['Insufficient surveillance coverage', R.insufficient, R.expected_false_per_channel], ['Increasing observed burden (watch level)', R.increasing, '≥ ' + R.expected_watch]]} />
      </div>
      <div className="card">
        <h2>Forecast accuracy for monthly positives in synthetic communities</h2>
        <p className="sub">Rolling-origin backtest, {fmtMonth(F.origins[0])} to {fmtMonth(F.origins[1])}: each forecast used only earlier months. A community averages {F.mean_monthly_positives} positives a month. Forecasting a community the model has never seen (its whole region held out) gives an error of {F.transfer.unseen} against {F.transfer.seen} when seen.</p>
        <div className="scroll">
          <Table head={[['Model'], ['Months ahead', 1], ['Mean absolute error', 1], ['Log score (lower is better)', 1], ['80% range covered', 1], ['95% range covered', 1]]}
            rows={F.table.map(r => [r.model, r.horizon, r.mae.toFixed(2), r.log_score.toFixed(2), pct(r.cover80), pct(r.cover95)])} />
        </div>
        <p className="sub" style={{ marginTop: 8 }}>The seasonal Poisson model beats every simple baseline and beats gradient boosting, so the simpler, explainable model is the one used.</p>
      </div>
    </>
  );
}

/* Burden and limits: what the data can say (positivity among people tested), what it cannot (the underlying burden), and context. */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const EXPOSURE = { positives: 'Positive tests (count)', tests: 'Tests done (count)', positivity: 'Share positive' };
const LIMITS = [
  'The data is synthetic. Every number here describes the generator, not a real place.',
  'True infection burden is not identifiable. Only positivity among people tested and a floor on detected infections are.',
  'Sensitivity and lead time are simulated. The simulation assumes an outbreak raises the odds of a positive test; real outbreaks may look different.',
  'A single community tests too few people for timely detection at current rates. Region-level pooling assumes neighbouring communities move together.',
  'No environmental data. The seasonal pattern is calendar only.',
  'Positivity is among people who presented with a suspected infection. It is not prevalence in the community.',
  'Statuses are prompts for human review. The system does not diagnose, triage or recommend treatment, and does not score or rank communities.',
  'Community-level views belong with the community-controlled health service and the public health unit. Counts under 5 are never shown for a single community.',
];
function Burden() {
  const B = DATA.burden, a = B.accuracy, d = B.detection, S = DATA.context.seasonality, A = DATA.context.arf, rc = A.reporting_change;
  return (
    <>
      <div className="card">
        <h2>What the data can say: positivity among people tested</h2>
        <p className="sub">PoCT against culture on {a.pairs.toLocaleString('en-AU')} paired samples: sensitivity {ci(a.sensitivity)}, specificity {ci(a.specificity)}. Culture is the reference, not the truth. Ranges are 90% intervals.</p>
        <div className="scroll">
          <Table head={[['Presentation'], ['PoCT tests', 1], ['PoCT positive, as observed', 1], ['PoCT positive, corrected for test error', 1], ['Culture positive', 1]]}
            rows={B.positivity.map(r => [r.group, r.poct_tests.toLocaleString('en-AU'), ci(r.poct_observed), ci(r.poct_adjusted), ci(r.culture_observed)])} />
        </div>
      </div>
      <div className="card">
        <h2>What the data cannot say: the underlying burden</h2>
        <p>Detected infections: {d.detected_per_1000[0]} per 1,000 people per year. This is a floor. The data has no record of people with infection who did not present or were not tested, so the true burden cannot be estimated from it. The table shows what it would be under different assumptions; the data does not favour any row.</p>
        <Table head={[['If this share of infections is tested'], ['Implied infections per 1,000 people per year', 1]]}
          rows={d.scenarios.map(s => [pct(s.reached) + (s.reached === 1 ? ' (floor: only detected cases exist)' : ''), `${s.implied[0]} (${s.implied[1]} to ${s.implied[2]})`])} />
        <div className="note">What would make it estimable: a periodic survey that tests a known sample of the community whether or not they have symptoms, or recording how many people were screened in each outreach activity, not only those tested.</div>
      </div>
      <div className="card">
        <h2>Season: the only environmental signal available</h2>
        <p className="sub">In tropical communities, estimated February testing volume was {(S.volume_index_tropical[1]/S.volume_index_tropical[7]).toFixed(1)} times August volume. Plan staffing and supplies for higher demand. The dataset has no rainfall, temperature, humidity or flooding. Calendar season can be tested: testing volume is strongly seasonal in the {S.communities_north} communities in tropical regions (north of 20°S) and flat in the {S.communities_south} further south (difference p {S.volume_north_south.p < 0.001 ? '< 0.001' : '= ' + S.volume_north_south.p}). Positivity shows no seasonal pattern (p = {S.positivity.p}). This is an association with the calendar in synthetic data, not evidence about rainfall or any cause.</p>
        <Chart labels={MONTHS} xName="Month" height={200} width={1180} xEvery={1} yFmt={v => v.toFixed(1) + 'x'} title="Testing volume by calendar month, against the yearly average" series={[
          { name: 'Tropical regions', type: 'line', values: S.volume_index_tropical, color: 'var(--obs)' }, { name: 'Southern regions', type: 'line', values: S.volume_index_south, color: 'var(--alt)' }]} />
      </div>
      <div className="card">
        <div className="row" style={{ marginBottom: 6 }}><span className="tag">Experimental</span><h2 style={{ margin: 0 }}>Strep A and later ARF, by region and month</h2></div>
        <p className="sub">Only {A.linked_to_gas_visit} of {A.arf_episodes.toLocaleString('en-AU')} ARF episodes link to a Strep A visit, so a person-level link cannot be modelled. At region-month level ({A.region_months} region-months, region and season held fixed), ARF counts track how many tests were done about as well as how many were positive, and do not track the share positive. That pattern points to shared drivers of volume, not to a measurable infection-to-ARF effect. Nine tests were run, so one or two small p-values are expected by chance.</p>
        <div className="scroll">
          <Table head={[['Strep A measure'], ['Months before ARF', 1], ['Coefficient', 1], ['p', 1]]} rows={A.regression.map(r => [EXPOSURE[r.exposure], r.lag_months, r.coef, pv(r.p)])} />
        </div>
        <div className="note">A reporting change in the ARF register shows the same trap this system is built for. When notification started in {rc.year} in {rc.regions.length} regions, recorded ARF there went from {rc.affected[0]} to {rc.affected[1]} over three years (x{rc.affected_ratio}), against x{rc.other_ratio} elsewhere. More recorded cases, from better recording.</div>
      </div>
      <div className="card"><h2>Limits</h2><ul className="limits">{LIMITS.map(s => <li key={s}>{s}</li>)}</ul></div>
    </>
  );
}

/* Data quality: what was checked on the way in, and what the baseline learned. */
const MARK = { ok: '✓ ', warn: '! ', info: '' };
function Quality() {
  const b = DATA.baseline, h = b.homogeneity;
  return (
    <>
      <div className="card">
        <h2>Data ingestion and quality</h2>
        <p className="sub">{META.communities} program communities in {META.regions} regions, weekly from {fmtDate(META.data.from)} to {fmtDate(META.data.to)}.</p>
        <div className="scroll">
          <Table head={[['Check'], ['Result', 1], ['What it means', 0, 'sub']]} rows={DATA.qa.map(q => [MARK[q.level] + q.check, typeof q.value === 'number' ? q.value.toLocaleString('en-AU') : q.value, q.note])} />
        </div>
      </div>
      <div className="card">
        <h2>What the baseline learned</h2>
        <Table head={[['Baseline fact (training period)'], ['Value', 1]]} rows={[
          ['Valid tests per 1,000 people per year', b.rate_per_1000], ['Expected positivity: skin sores (impetigo)', pct(b.p_network[0])], ['Expected positivity: sore throat (pharyngitis)', pct(b.p_network[1])],
          ['Spread of weekly test counts against a Poisson model (1 = no extra spread)', b.dispersion], ['Between-community spread in testing rate, beyond chance', b.rate_sd === 0 ? 'none detected' : b.rate_sd], ['Between-community spread in positivity, beyond chance', b.pos_sd === 0 ? 'none detected' : b.pos_sd],
          ['Positivity varies across community-months beyond chance? (chi-square per df, p)', `${h['community-month'].chi2_per_df}, p = ${h['community-month'].p}`], ['Tests in monitored weeks against the baseline forecast', b.monitor_obs_over_exp + 'x']]} />
        <p className="sub" style={{ marginTop: 8 }}>Community rates are partially pooled: a community is pulled toward the network value in proportion to how little data it has. Here the data shows no community differences beyond chance, so every community takes the network value. With real data the same code keeps genuine differences.</p>
      </div>
    </>
  );
}

const SECTIONS = [['evaluation', 'How well it works'], ['burden', 'Burden and limits'], ['quality', 'Data quality']];
export default function MethodsView({ ui, setUi, onOpenScenario }) {
  const section = SECTIONS.some(s => s[0] === ui.method) ? ui.method : 'evaluation';
  return (
    <>
      <div className="row controls"><Seg label="Section" options={SECTIONS} value={section} onChange={v => setUi({ method: v })} /><span className="sub">The full tables, the limits and the data checks behind the first two views.</span></div>
      {section === 'evaluation' ? <Evaluation ui={ui} setUi={setUi} onOpenScenario={onOpenScenario} /> : section === 'burden' ? <Burden /> : <Quality />}
    </>
  );
}
