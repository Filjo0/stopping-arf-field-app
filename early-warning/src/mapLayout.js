// Map geometry: the projection the outline was drawn in, and the placement of markers and labels so that none overlap.
// Outline: Natural Earth, Admin 1 - States, Provinces, 1:10m (public domain), simplified. Projection: equirectangular with
// longitude scaled by cos(26 degrees S). x = (lon - 112) * cos(26deg) * 100, y = (-9 - lat) * 100.

export const KLON = Math.cos((26 * Math.PI) / 180) * 100;
export const proj = (lat, lon) => [(lon - 112) * KLON, (-9 - lat) * 100];
export const NATIONAL = [-90, -70, 3920, 3540]; // x0, y0, x1, y1 in projected units
export const STATE_LABELS = [['WA', -25.4, 121.9], ['NT', -17.2, 131.1], ['SA', -30.0, 135.4], ['QLD', -23.6, 144.6], ['NSW', -32.9, 146.8], ['VIC', -37.0, 144.3], ['TAS', -42.1, 146.6]];

// Lines of latitude and longitude every `step` degrees, each as a run of short pieces [x0, y0, x1, y1, ...] so they stay straight in perspective.
export function gridLines(step) {
  const lines = [];
  for (let lon = 100; lon <= 165; lon += step) { const l = []; for (let lat = 0; lat >= -52; lat -= 2) l.push(...proj(lat, lon)); lines.push(l); }
  for (let lat = 0; lat >= -52; lat -= step) { const l = []; for (let lon = 100; lon <= 165; lon += 2.5) l.push(...proj(lat, lon)); lines.push(l); }
  return lines;
}

// The box around a set of projected points.
export function boxOf(points) {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

// Markers that would touch are nudged apart by a few pixels, so every one stays separately visible and clickable.
export function spread(items) {
  for (let n = 0; n < 80; n++) {
    let moved = false;
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j], ox = (a.w + b.w) / 2 + 5 - Math.abs(a.px - b.px), oy = (a.h + b.h) / 2 + 5 - Math.abs(a.py - b.py);
      if (ox <= 0 || oy <= 0) continue;
      moved = true;
      if (ox < oy) { const d = ((a.px <= b.px ? -1 : 1) * ox) / 2; a.px += d; b.px -= d; } else { const d = ((a.py <= b.py ? -1 : 1) * oy) / 2; a.py += d; b.py -= d; }
    }
    if (!moved) break;
  }
}

const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/* Places markers and their labels in a W x H box.
   items: [{ id, px, py, w, h, label, pod }]: where each marker's head sits on screen, and its size, in pixels.
   measure(text) gives a label's width in pixels. fixed: pixel boxes that labels must avoid (the hint, the note, the controls).
   states: [{ name, px, py }], the state names drawn on the land.
   Returns each item with ox, oy (how far it was nudged) and side (which side of the marker its label sits on), and which state names to show. */
export function layout(items, W, H, measure, fixed = [], states = []) {
  const out = items.map(it => ({ ...it, px0: it.px, py0: it.py }));
  const on = it => it.px > -20 && it.px < W + 20 && it.py > -20 && it.py < H + 20;
  spread(out.filter(on));
  const mboxes = out.map(it => [it.px - it.w / 2 - 3, it.py - it.h / 2 - 3, it.px + it.w / 2 + 3, it.py + it.h / 2 + 3]);
  const placed = [];
  const shown = states.map(s => {
    const w = measure(s.name) + 8, b = [s.px - w / 2, s.py - 8, s.px + w / 2, s.py + 8];
    const show = !mboxes.some(m => hit(b, m)) && !fixed.some(m => hit(b, m));
    if (show) placed.push(b);
    return { ...s, show };
  });
  out.forEach((it, i) => {
    const lw = measure(it.label), lh = 16, g = 4;
    const cand = { r: [it.px + it.w / 2 + g, it.py - lh / 2], l: [it.px - it.w / 2 - g - lw, it.py - lh / 2], t: [it.px - lw / 2, it.py - it.h / 2 - g - lh], b: [it.px - lw / 2, it.py + it.h / 2 + g] };
    let best = null, bestBad = Infinity;
    for (const k of it.pod ? ['t', 'r', 'l', 'b'] : ['r', 'l', 't', 'b']) {
      const [x, y] = cand[k], b = [x - 1, y, x + lw + 1, y + lh];
      let bad = k === 'b' ? 1 : 0; // below the head is where the stem is, so it is the last choice
      mboxes.forEach((m, j) => { if (j !== i && hit(b, m)) bad += 10; });
      placed.forEach(p => { if (hit([b[0] - 12, b[1], b[2] + 12, b[3]], p)) bad += 10; });
      fixed.forEach(p => { if (hit(b, p)) bad += 10; });
      if (x < 4 || y < 4 || x + lw > W - 4 || y + lh > H - 4) bad += 6;
      if (bad < bestBad) { bestBad = bad; best = k; }
      if (!bad) break;
    }
    if (on(it)) { const [x, y] = cand[best]; placed.push([x - 1, y, x + lw + 1, y + lh]); }
    it.side = best;
    it.ox = it.px - it.px0;
    it.oy = it.py - it.py0;
  });
  return { items: out, states: shown };
}
