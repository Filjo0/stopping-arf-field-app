// The pipeline's output (surveillance/out/results.json) and the map outline.
// Synthetic data only: every number describes the hackathon generator, not a real place.
import DATA from '@results';
import GEO from './geo/australia.json';

export { DATA, GEO };
export const META = DATA.meta;
export const PARAMS = DATA.meta.params;
export const COMM = Object.fromEntries(DATA.communities.map(c => [c.id, c]));
export const REG = Object.fromEntries(DATA.regions.map(r => [r.id, r]));
export const LAST_WEEK = DATA.meta.weeks.length - 1;

export const fmtDate = s => new Date(s + 'T00:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
export const byName = (a, b) => a.name.localeCompare(b.name);
export const fmtMonth = s => new Date(s + '-01T00:00:00').toLocaleDateString('en-AU', { month: 'short', year: '2-digit' });
export const WEEK_LABELS = DATA.meta.weeks.map(s => fmtDate(s).replace(/ \d{4}$/, ''));
