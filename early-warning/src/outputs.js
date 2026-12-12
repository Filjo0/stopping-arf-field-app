// What the app shows for one place in one week. Pure functions over the pipeline's results, so they can be tested without a browser.
// Nothing here estimates anything new: it selects, hides small counts, and words what the pipeline already computed.

export const STATUS = [
  { label: 'Normal activity', color: 'var(--st-normal)' },
  { label: 'More testing, positivity stable', color: 'var(--st-testing)' },
  { label: 'Insufficient surveillance coverage', color: 'var(--st-insufficient)' },
  { label: 'Increasing observed burden', color: 'var(--st-increasing)' },
  { label: 'Unusual positivity, review', color: 'var(--st-outbreak)' },
];
export const INSUFFICIENT = 2;

// Short actions for the tiles, in the same order as the full sentences from explain().
export const ACTIONS = [
  ['Routine testing'],
  ['Log the testing activity'],
  ['Check device, staff, reporting', 'Treat as unmonitored'],
  ['Test more presentations', 'Review next week'],
  ['Refer to public health unit', 'Community-led outreach', 'Check supplies and staff'],
];
export const CONFIDENCE = ['Low', 'Medium', 'High'];

// Counts from 1 to 4 are never shown for a single community.
export const small = (v, level) => level === 'communities' && v > 0 && v < 5;
export const countText = (v, level) => (small(v, level) ? 'under 5' : String(v));
export const pct = v => (v == null || Number.isNaN(v) ? 'n/a' : Math.round(v * 100) + '%');

// Confidence is how much recent evidence there is: tests in the window against the number needed to tell a doubling from chance.
export function confidenceLevel(tests, needed) {
  const r = needed > 0 ? tests / needed : 0;
  return r >= 1 ? 2 : r >= 0.5 ? 1 : 0;
}

// Observed burden over the 12 months ending in the selected week's month. A floor: only people who were tested can be counted.
export function observedBurden(unit, week, meta, level) {
  const mi = meta.months.indexOf(meta.weeks[week].slice(0, 7)), a = Math.max(0, mi - 11);
  const sum = v => v.slice(a, mi + 1).reduce((x, c) => x + c, 0);
  const n = sum(unit.monthly.n), y = sum(unit.monthly.y);
  if (!n || small(y, level) || small(n - y, level)) return { rate: null, share: null };
  return { rate: (y / unit.pop) * 1000, share: y / n };
}

export function outputsFor(unit, week, meta, level) {
  const w = unit.weekly, status = w.status[week], tests = w.n8[week];
  return {
    status,
    // With too little testing the probability only reflects the prior, so it is not shown.
    probability: status === INSUFFICIENT ? null : w.p_rise[week],
    confidence: confidenceLevel(tests, unit.tests_needed),
    tests, needed: unit.tests_needed,
    burden: observedBurden(unit, week, meta, level),
    actions: ACTIONS[status],
  };
}

// The plain-language reading behind the tiles: what is happening, whether it is likely genuine, how sure, what else is needed, what to consider.
export function explain(unit, week, params, level, suppress = true) {
  const w = unit.weekly, h = unit.h, st = w.status[week];
  const n8 = w.n8[week], y8 = w.y8[week], e8 = w.e8[week], mu8 = w.mu8[week], pr = w.p_rise[week];
  const obs = n8 ? y8 / n8 : null, exp = n8 ? e8 / n8 : unit.p_bar;
  const up = w.s_up[week] > h.up, down = w.s_down[week] > h.down;
  const count = v => (suppress ? countText(v, level) : String(v)); // simulated scenarios have no people in them, so nothing is hidden there
  const tests = `${count(n8)} valid tests in the last ${params.window} weeks, about ${Math.round(mu8)} expected`;
  const hidePos = suppress && level === 'communities' && (n8 < 5 || small(y8, level) || small(n8 - y8, level));
  const posTxt = hidePos
    ? `share positive not shown because a count is under 5; ${pct(exp)} expected for the mix of presentations tested`
    : `${pct(obs)} positive, ${pct(exp)} expected for the mix of presentations tested`;
  const conf = pr >= 0.9 ? 'very likely' : pr >= 0.75 ? 'likely' : pr >= 0.25 ? 'uncertain' : 'unlikely';
  const lowPower = unit.power < 0.5;
  const nearby = unit.members ? 'Whether neighbouring regions show the same pattern.' : 'Whether nearby communities show the same pattern (switch to Regions).';
  const A = { what: '', genuine: '', need: [], act: [] };
  if (st === 0) {
    A.what = `Testing and positivity are both within the expected range (${tests}; ${posTxt}).`;
    A.genuine = 'No evidence of an increase.' + (lowPower ? ' Detection power here is limited, so a quiet status is weak reassurance.' : '');
    A.act.push('No action indicated. Continue routine testing.');
    if (lowPower && level === 'communities') A.act.push('Read this community together with its region, where pooled data can detect smaller changes.');
  } else if (st === 1) {
    A.what = `More tests than expected (${tests}). Positivity is in line with expected (${posTxt}).`;
    A.genuine = 'Probably not. The extra positive results are what more testing produces at the usual positivity.' + (w.active8 ? ` ${count(w.active8[week])} of the recent tests came from screening, outreach or research visits.` : '');
    A.need.push('Confirm with the clinic whether a screening or outreach activity took place.');
    A.act.push('Record the testing activity. No outbreak response indicated.');
  } else if (st === 2) {
    A.what = `Fewer tests than expected (${tests}). There is too little recent data to say whether infection has changed.`;
    A.genuine = 'Cannot tell. Fewer detected cases here reflects less testing, not less infection.';
    A.need.push('Whether the analyser is working, trained staff are available and results are being sent.');
    A.act.push('Review testing resources and reporting with the clinic.', 'Treat this unit as unmonitored until testing recovers.');
  } else if (st === 3) {
    A.what = up
      ? `More tests than expected and positivity may be higher (${tests}; ${posTxt}). It is not yet clear which is driving the rise in detected cases.`
      : `Positivity has been running above expected (${posTxt}; ${tests}). The evidence has passed the watch level but not the signal level.`;
    A.genuine = `Possibly. ${up ? 'Part of the rise in detected cases is explained by more testing.' : 'Testing volume is normal, so more testing does not explain it.'} About 1 in ${Math.round(1 / params.watch_alarm)} units reaches this level in a year by chance.`;
    A.need.push('More valid tests over the next 2 to 4 weeks would settle it.', nearby);
    A.act.push('Increase surveillance: test more presentations with skin sores or sore throat.', 'Review again next week.');
  } else {
    A.what = `Positivity is well above expected after allowing for who was tested (${posTxt}; ${tests}). The evidence has passed the signal level.`;
    A.genuine = `Likely. More of the people tested are positive, which more testing alone does not cause.${up ? ' Testing is also up, so the rise in detected cases overstates the rise in infection.' : ''}${down ? ' Testing is below expected, so detected cases understate it.' : ''}`;
    A.need.push('Whether presentations cluster by household, school or age group (not in this data).', nearby);
    A.act.push('Refer for investigation by the public health unit together with the community-controlled health service.', 'Consider prioritising community outreach, led with the community.', 'Review testing supplies and staffing for the coming weeks.');
  }
  A.conf = `Positivity at least ${Math.round((params.rise - 1) * 100)}% above expected is ${conf} (probability ${pct(pr)}), from ${count(n8)} recent tests.`;
  A.power = `At the usual testing rate here, a doubling of infection would raise a signal within 12 weeks about ${pct(unit.power)} of the time (simulated).`;
  A.need.unshift(`About ${unit.tests_needed} valid tests in ${params.window} weeks are needed to tell a doubling from chance. The usual number here is about ${Math.round(mu8)}.`);
  return A;
}

export const whereLine = u => [u.region_name, u.jurisdiction, 'population served about ' + (Math.round(u.pop / 100) * 100).toLocaleString('en-AU'), u.tropical ? 'tropical zone' : null].filter(Boolean).join(' · ');

// 90% interval for a proportion (Jeffreys, normal approximation).
export function interval(y, n) {
  const a = y + 0.5, b = n - y + 0.5, mean = a / (a + b), sd = Math.sqrt((a * b) / ((a + b) ** 2 * (a + b + 1)));
  return [Math.max(0, mean - 1.645 * sd), Math.min(1, mean + 1.645 * sd)];
}

// "1.8×": a number of times the usual.
export const mult = v => (v >= 9.95 ? v.toFixed(0) : v.toFixed(1)) + '×';

// One point per week for the two-channel plane: tests done against expected (x) and share positive against expected (y), over the window.
export function ratioPts(w, from, to, labels) {
  const pts = [];
  for (let i = Math.max(0, from); i <= to; i++) {
    if (!(w.n8[i] > 0 && w.e8[i] > 0 && w.mu8[i] > 0)) continue;
    const x = w.n8[i] / w.mu8[i], y = w.y8[i] / w.e8[i];
    pts.push({ x, y, i, title: `${labels ? labels[i] + ': ' : ''}tests ${x.toFixed(1)}× usual, share positive ${y.toFixed(1)}× usual` });
  }
  return pts;
}

// What was really changed in each simulated scenario.
export const TRUTH = { none: 'Nothing changed', testing: 'Only testing changed', outbreak: 'Infection doubled', coverage: 'Only coverage changed' };
