import { useEffect, useState } from 'react';
import Glyph, { Chip } from './Glyph.jsx';
import { DATA, META, PARAMS, fmtDate } from '../data.js';
import { STATUS, CONFIDENCE, outputsFor, explain, whereLine, countText, pct } from '../outputs.js';

const Tile = ({ title, wide, hint, children }) => <div className={'out' + (wide ? ' wide' : '')} title={hint}><div className="k">{title}</div>{children}</div>;

// The solid part is what was detected. The hatched part stands for infections in people who were not tested, which the data cannot count.
function Burden({ title, rate, share }) {
  return (
    <Tile wide title={title} hint="Detected infections only. People with infection who were not tested are not counted, so the true burden is higher by an unknown amount.">
      <div className="bigrow">
        <span className="big">{rate == null ? 'Not shown' : '≥ ' + rate.toFixed(1)}<small>{rate == null ? 'fewer than 5 detected' : 'detected per 1,000 a year'}</small></span>
        {share != null && <span className="big second">{pct(share)}<small>of tests positive</small></span>}
      </div>
      <div className="floor" role="img" aria-label={rate == null ? 'Not shown' : `At least ${rate.toFixed(1)} detected infections per 1,000 people a year. Infections in people not tested are unknown.`}>
        <i style={{ width: (rate == null ? 0 : Math.round(Math.min(0.85, Math.max(0.03, rate / 25)) * 100)) + '%' }} />
        <span>not tested: unknown</span>
      </div>
    </Tile>
  );
}

// Shown before a place is selected: the one output that exists for the whole network.
export function NetworkCard() {
  const B = DATA.burden, all = B.positivity.find(r => r.group === 'All presentations') || B.positivity[0];
  return (
    <div className="card verdict">
      <div className="vhead"><div><h2>All {META.communities} communities</h2><div className="sub">Select a place on the map for its outbreak probability, confidence and what to consider.</div></div></div>
      <div className="outs"><Burden title={`Observed burden, ${META.data.from.slice(0, 4)} to ${META.data.to.slice(0, 4)}`} rate={B.detection.detected_per_1000[0]} share={all.poct_observed[0]} /></div>
    </div>
  );
}

// The outputs for one place: status, outbreak probability, confidence, observed burden, what to consider.
export default function OutputCard({ unit, week, level }) {
  const o = outputsFor(unit, week, META, level), A = explain(unit, week, PARAMS, level);
  const [open, setOpen] = useState(null), [details, setDetails] = useState(false);
  useEffect(() => { setOpen(null); }, [unit.id, week]);
  return (
    <div className="card verdict">
      <div className="vhead"><div><h2>{unit.name}</h2><div className="sub">{whereLine(unit)}</div></div></div>
      <div className="vstatus" style={{ boxShadow: `inset 4px 0 0 ${STATUS[o.status].color}` }}>
        <Glyph code={o.status} size={34} />
        <div><div>{STATUS[o.status].label}</div><div className="sub plain">Week of {fmtDate(META.weeks[week])}</div></div>
      </div>
      <div className="outs">
        <Tile title="Outbreak probability" hint={A.conf}>
          <div className="big">{o.probability == null ? '–' : pct(o.probability)}</div>
          <span className="track"><i style={{ width: (o.probability == null ? 0 : Math.round(o.probability * 100)) + '%' }} /></span>
          <div className="sub">{o.probability == null ? 'Too few tests to tell' : 'Chance of a real rise in infection'}</div>
        </Tile>
        <Tile title="Confidence" hint={A.need[0]}>
          <div className="big">{CONFIDENCE[o.confidence]}</div>
          <div className="lvl" aria-hidden="true">{[0, 1, 2].map(i => <i key={i} className={i <= o.confidence ? 'on' : ''} />)}</div>
          <div className="sub">{countText(o.tests, level)} of {o.needed} tests needed</div>
        </Tile>
        <Burden title="Observed burden, last 12 months" rate={o.burden.rate} share={o.burden.share} />
        <Tile wide title="Consider (for human review)">
          <div className="acts">
            {o.actions.map((a, i) => <button key={a} type="button" className="act" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{a}</button>)}
            <div className="actfull" aria-live="polite">{open == null ? '' : A.act[open] || A.act[0]}</div>
          </div>
        </Tile>
      </div>
      <button type="button" className="evbtn" aria-expanded={details} onClick={() => setDetails(!details)}><span>{details ? 'Hide details' : 'Details'}</span><span className="car" aria-hidden="true">▼</span></button>
      {details && (
        <div className="details">
          <div className="q"><div className="k">What is happening</div><Chip code={o.status} /><p>{A.what}</p></div>
          <div className="q"><div className="k">Is it likely a genuine increase in infection?</div><p>{A.genuine}</p></div>
          <div className="q"><div className="k">How confident are we?</div><p>{A.conf}</p><p className="sub">{A.power}</p></div>
          <div className="q"><div className="k">What additional information is needed?</div><ul>{A.need.map(s => <li key={s}>{s}</li>)}</ul></div>
          <div className="q"><div className="k">What action should be considered? (for human review)</div><ul>{A.act.map(s => <li key={s}>{s}</li>)}</ul></div>
        </div>
      )}
    </div>
  );
}
