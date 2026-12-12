import Glyph from './Glyph.jsx';
import { STATUS } from '../outputs.js';
import { META, fmtDate } from '../data.js';

// How many places are in each status this week. Selecting a row highlights that status on the map.
export default function StatusKey({ units, level, week, filter, onFilter }) {
  return (
    <div className="card key">
      <h3>{units.length} {level}, week of {fmtDate(META.weeks[week])}</h3>
      {STATUS.map((s, code) => {
        const k = units.filter(u => u.weekly.status[week] === code).length;
        return (
          <button key={code} type="button" className={'keyrow' + (k ? '' : ' zero')} aria-pressed={filter === code} onClick={() => onFilter(filter === code ? null : code)}>
            <Glyph code={code} size={22} /><span className="lab">{s.label}</span><span className="num">{k}</span>
          </button>
        );
      })}
      <div className="sub note">Select to highlight. Prompts for human review, not a ranking.</div>
    </div>
  );
}
