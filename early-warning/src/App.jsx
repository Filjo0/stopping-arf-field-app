import { useCallback, useEffect, useRef, useState } from 'react';
import MapView from './components/MapView.jsx';
import OutputCard, { NetworkCard } from './components/OutputCard.jsx';
import StatusKey from './components/StatusKey.jsx';
import PlaceEvidence from './components/PlaceEvidence.jsx';
import ProofView from './views/ProofView.jsx';
import MethodsView from './views/MethodsView.jsx';
import { DATA, META, COMM, REG, LAST_WEEK, fmtDate } from './data.js';

const VIEWS = [['map', '← Map'], ['proof', 'Does it work?'], ['methods', 'Evidence and methods']];
const UI = { demoLevel: DATA.demo_region ? 'region' : 'community', scenario: 'testing_surge', explore: false, mult: 1, ksize: 2, method: 'evaluation', evalLevel: 'region', jump: false };

/* Links can open any view. Joined with &:
   map:      #unit=C013 or #unit=R01, #level=regions, #week=30, #details=1
   proof:    #view=proof, #demo=community, #explore=1, #scenario=outbreak_more
   methods:  #view=methods, #section=burden or quality, #eval=region
   any:      #theme=dark or light */
function readHash() {
  const q = new URLSearchParams(window.location.hash.slice(1)), unit = q.get('unit'), week = Number(q.get('week'));
  const s = { view: VIEWS.some(v => v[0] === q.get('view')) ? q.get('view') : 'map', level: q.get('level') === 'regions' ? 'regions' : 'communities', unit: null, zoom: null, details: q.get('details') === '1',
    week: q.has('week') && META.weeks[week] ? week : LAST_WEEK, theme: ['light', 'dark'].includes(q.get('theme')) ? q.get('theme') : null, ui: { ...UI } };
  if (COMM[unit]) Object.assign(s, { level: 'communities', unit, zoom: COMM[unit].region });
  else if (REG[unit]) Object.assign(s, { level: 'regions', unit });
  if (q.get('demo') === 'community') s.ui.demoLevel = 'community';
  if (q.get('explore') === '1') s.ui.explore = true;
  if (DATA.demo.scenarios.some(x => x.key === q.get('scenario'))) s.ui.scenario = q.get('scenario');
  if (['burden', 'quality'].includes(q.get('section'))) s.ui.method = q.get('section');
  if (q.get('eval') === 'community') s.ui.evalLevel = 'community';
  return s;
}
const systemTheme = () => (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

export default function App() {
  const [init] = useState(readHash);
  const [view, setView] = useState(init.view), [level, setLevel] = useState(init.level), [week, setWeek] = useState(init.week);
  const [unitId, setUnitId] = useState(init.unit), [zoom, setZoom] = useState(init.zoom), [details, setDetails] = useState(init.details);
  const [filter, setFilter] = useState(null), [playing, setPlaying] = useState(false), [theme, setTheme] = useState(init.theme);
  const [ui, setUiState] = useState(init.ui), setUi = useCallback(patch => setUiState(s => ({ ...s, ...patch })), []);
  const shownTheme = theme || systemTheme(), toEvidence = useRef(false);

  useEffect(() => { document.documentElement.dataset.theme = shownTheme; }, [shownTheme]);
  useEffect(() => {
    const q = new URLSearchParams();
    if (view === 'map') {
      if (unitId) q.set('unit', unitId); else if (level === 'regions') q.set('level', 'regions');
      if (week !== LAST_WEEK) q.set('week', week);
      if (unitId && details) q.set('details', '1');
    } else {
      q.set('view', view);
      if (view === 'proof') { if (ui.demoLevel === 'community' && DATA.demo_region) q.set('demo', 'community'); if (ui.explore) { q.set('explore', '1'); q.set('scenario', ui.scenario); } }
      else { if (ui.method !== 'evaluation') q.set('section', ui.method); else if (ui.evalLevel === 'community') q.set('eval', 'community'); }
    }
    if (theme) q.set('theme', theme);
    try { window.history.replaceState(null, '', '#' + q.toString()); } catch (e) { /* some browsers refuse on file: pages; the app still works */ }
  }, [view, unitId, level, week, details, theme, ui]);
  // Play steps one week at a time and stops at the latest week.
  useEffect(() => {
    if (!playing) return undefined;
    if (week >= LAST_WEEK) { setPlaying(false); return undefined; }
    const t = setTimeout(() => setWeek(week + 1), 220);
    return () => clearTimeout(t);
  }, [playing, week]);
  // Opening the details brings them into view, because they sit under the map.
  useEffect(() => {
    if (!details || !toEvidence.current) return;
    toEvidence.current = false;
    const n = document.getElementById('evidence');
    if (n && n.scrollIntoView) n.scrollIntoView({ block: 'start', behavior: window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [details]);

  const units = DATA[level], unit = units.find(u => u.id === unitId) || null;
  const select = id => {
    if (COMM[id]) { setLevel('communities'); setZoom(COMM[id].region); } else { setLevel('regions'); setZoom(null); }
    setUnitId(id);
  };
  useEffect(()=>{
    if(view==='map' && window.parent!==window && location.protocol!=='file:'){
      window.parent.postMessage({type:'warning-unit',unit:unitId||'all'},location.origin)
    }
  },[unitId,view])
  const switchLevel = v => { if (v === level) return; setLevel(v); setUnitId(null); setZoom(null); setFilter(null); };
  const play = () => { if (playing) return setPlaying(false); if (week >= LAST_WEEK) setWeek(0); setPlaying(true); };
  const go = v => { setPlaying(false); setView(v); window.scrollTo(0, 0); };
  const openScenario = (scenario, evalLevel) => { setUi({ scenario, explore: true, demoLevel: evalLevel, jump: true }); setPlaying(false); setView('proof'); };

  return (
    <>
      <header>
        <div className="hin">
          <div className="row between">
            <div className="row">
              <h1>StreapAhead · Strep A surveillance</h1>
              {view !== 'map' && <nav aria-label="Views">{VIEWS.map(([v, label]) => <button key={v} type="button" aria-current={view === v ? 'page' : undefined} onClick={() => go(v)}>{label}</button>)}</nav>}
            </div>
            <div className="row tags">
              <span className="tag sim">Synthetic data</span><span className="tag">Decision support, not diagnosis</span><span className="tag">Data to {fmtDate(META.data.to)}</span>
              {view === 'map' && <button className="ghost" type="button" onClick={() => go('proof')}>How it works</button>
              }{view === 'map' && <button className="ghost" type="button" onClick={() => go('methods')}>Evidence and methods</button>}
              <button className="ghost" type="button" onClick={() => setTheme(shownTheme === 'dark' ? 'light' : 'dark')}>{shownTheme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
            </div>
          </div>
          {view !== 'map' && (
            <div className="pitch">
              <p className="lead"><b>More positives: outbreak, or just more testing?</b></p>
              <div className="eq" role="img" aria-label="Positives found equals tests done times share positive. Tests done changes with screening, staff and devices. Share positive changes with infection.">
                <span className="eqb">Positives found</span><span className="op">=</span>
                <span className="eqb t">Tests done<small>screening, staff, devices</small></span><span className="op">×</span>
                <span className="eqb s">Share positive<small>infection</small></span>
              </div>
            </div>
          )}
        </div>
      </header>
      <main>
        {view === 'map' && (
          <>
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
                {unit ? <OutputCard unit={unit} week={week} level={level} details={details} onDetails={v => { toEvidence.current = v; setDetails(v); }} /> : <NetworkCard />}
                <StatusKey units={units} level={level} week={week} filter={filter} onFilter={setFilter} />
              </div>
            </div>
            {unit && details && <PlaceEvidence unit={unit} week={week} level={level} onSelect={select} />}
          </>
        )}
        {view === 'proof' && <ProofView ui={ui} setUi={setUi} />}
        {view === 'methods' && <MethodsView ui={ui} setUi={setUi} onOpenScenario={openScenario} />}
      </main>
    </>
  );
}
