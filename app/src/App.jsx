import { useEffect, useState } from 'react';
import MapView from './components/MapView.jsx';
import OutputCard, { NetworkCard } from './components/OutputCard.jsx';
import StatusKey from './components/StatusKey.jsx';
import { DATA, META, COMM, REG, LAST_WEEK, fmtDate } from './data.js';

// Links can open a place, a week or a theme: #unit=C013, #unit=R01, #week=30, #level=regions, #theme=dark (joined with &).
function readHash() {
  const q = new URLSearchParams(window.location.hash.slice(1)), unit = q.get('unit'), week = Number(q.get('week'));
  const s = { level: q.get('level') === 'regions' ? 'regions' : 'communities', unit: null, zoom: null, week: q.has('week') && META.weeks[week] ? week : LAST_WEEK, theme: ['light', 'dark'].includes(q.get('theme')) ? q.get('theme') : null };
  if (COMM[unit]) Object.assign(s, { level: 'communities', unit, zoom: COMM[unit].region });
  else if (REG[unit]) Object.assign(s, { level: 'regions', unit });
  return s;
}
const systemTheme = () => (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

export default function App() {
  const [init] = useState(readHash);
  const [level, setLevel] = useState(init.level), [week, setWeek] = useState(init.week);
  const [unitId, setUnitId] = useState(init.unit), [zoom, setZoom] = useState(init.zoom);
  const [filter, setFilter] = useState(null), [playing, setPlaying] = useState(false), [theme, setTheme] = useState(init.theme);
  const shownTheme = theme || systemTheme();

  useEffect(() => { document.documentElement.dataset.theme = shownTheme; }, [shownTheme]);
  useEffect(() => {
    const q = new URLSearchParams();
    if (unitId) q.set('unit', unitId); else if (level === 'regions') q.set('level', 'regions');
    if (week !== LAST_WEEK) q.set('week', week);
    if (theme) q.set('theme', theme);
    try { window.history.replaceState(null, '', '#' + q.toString()); } catch (e) { /* some browsers refuse on file: pages; the app still works */ }
  }, [unitId, level, week, theme]);
  // Play steps one week at a time and stops at the latest week.
  useEffect(() => {
    if (!playing) return undefined;
    if (week >= LAST_WEEK) { setPlaying(false); return undefined; }
    const t = setTimeout(() => setWeek(week + 1), 220);
    return () => clearTimeout(t);
  }, [playing, week]);

  const units = DATA[level], unit = units.find(u => u.id === unitId) || null;
  const select = id => {
    if (COMM[id]) { setLevel('communities'); setZoom(COMM[id].region); } else { setLevel('regions'); setZoom(null); }
    setUnitId(id);
  };
  const switchLevel = v => { if (v === level) return; setLevel(v); setUnitId(null); setZoom(null); setFilter(null); };
  const play = () => { if (playing) return setPlaying(false); if (week >= LAST_WEEK) setWeek(0); setPlaying(true); };

  return (
    <>
      <header>
        <div className="hin row between">
          <h1>Strep A surveillance and early warning</h1>
          <div className="row tags">
            <span className="tag sim">Synthetic data</span><span className="tag">Decision support, not diagnosis</span><span className="tag">Data to {fmtDate(META.data.to)}</span>
            <button className="ghost" type="button" onClick={() => setTheme(shownTheme === 'dark' ? 'light' : 'dark')}>{shownTheme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
          </div>
        </div>
      </header>
      <main>
        <div className="row controls">
          <div className="seg" role="group" aria-label="Show">
            {[['communities', 'Communities'], ['regions', 'Regions']].map(([v, label]) => <button key={v} type="button" aria-pressed={level === v} onClick={() => switchLevel(v)}>{label}</button>)}
          </div>
          <label>Week of <b>{fmtDate(META.weeks[week])}</b>
            <input type="range" min="0" max={LAST_WEEK} step="1" value={week} aria-label="Week shown" onChange={e => { setPlaying(false); setWeek(Number(e.target.value)); }} />
          </label>
          <button className="playbtn" type="button" onClick={play}>{playing ? '❚❚ Pause' : '▶ Play'}</button>
        </div>
        <div className="sit">
          <div className="card mapcard">
            <h2>Status by {level === 'communities' ? 'community' : 'region'}, week of {fmtDate(META.weeks[week])}</h2>
            <MapView level={level} week={week} unitId={unitId} zoom={zoom} filter={filter} onSelect={select} onZoom={setZoom} />
          </div>
          <div className="side">
            {unit ? <OutputCard unit={unit} week={week} level={level} /> : <NetworkCard />}
            <StatusKey units={units} level={level} week={week} filter={filter} onFilter={setFilter} />
          </div>
        </div>
      </main>
    </>
  );
}
