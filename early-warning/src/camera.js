// A small perspective camera for the 3D map. The map is an ordinary 2D SVG: every point is projected here, so it is sharp
// at any zoom and looks the same in every browser.
// World: X east and Y south in the units of proj() (mapLayout.js), z up in screen pixels.
// The camera looks at (cx, cy) from the south, turned by `yaw` about the vertical and tilted by `pitch` from straight down.

export const DEFAULT_VIEW = { yaw: -0.16, pitch: 0.94 }; // about -9 and 54 degrees
export const FLAT_VIEW = { yaw: 0, pitch: 0 };
export const MAX_PITCH = 1.22; // about 70 degrees
export const SLAB = 13; // thickness of the land, pixels
export const PIN = 46; // height of every marker above the land, pixels. The same for all: height encodes nothing.

// "M x,y l dx,dy ... z" outlines to rings of absolute coordinates [x0, y0, x1, y1, ...].
export function parseRings(d) {
  const rings = [], re = /([Mlz])|(-?\d*\.?\d+)/g;
  let ring = null, x = 0, y = 0, cmd = '', first = null, m;
  while ((m = re.exec(d))) {
    if (m[1]) { cmd = m[1]; continue; }
    if (first == null) { first = +m[2]; continue; }
    if (cmd === 'l') { x += first; y += +m[2]; ring.push(x, y); } else { x = first; y = +m[2]; if (cmd === 'M') { ring = [x, y]; rings.push(ring); cmd = 'L'; } else ring.push(x, y); }
    first = null;
  }
  return rings;
}

export function makeCamera({ W, H, cx, cy, k, oy = 0, yaw = 0, pitch = 0, dist }) {
  const D = dist || Math.max(900, 1.9 * Math.max(W, H)), near = 0.6 * D; // points closer than `near` are off screen; holding them there keeps the arithmetic finite
  const ca = Math.cos(yaw), sa = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), hx = W / 2, hy = H / 2 + oy;
  const project = (X, Y, z = 0) => {
    const dx = (X - cx) * k, dy = (Y - cy) * k, x1 = dx * ca - dy * sa, y1 = dx * sa + dy * ca;
    const s = D / (D - Math.min(near, y1 * sp + z * cp));
    return [hx + x1 * s, hy + (y1 * cp - z * sp) * s, s];
  };
  // The 2D matrix that lays something flat on the land at (X, Y): one unit across is one pixel east, one unit down is one pixel south.
  const ground = (X, Y) => {
    const o = project(X, Y), e = project(X + 1 / k, Y), s = project(X, Y + 1 / k);
    return [e[0] - o[0], e[1] - o[1], s[0] - o[0], s[1] - o[1], o[0], o[1]];
  };
  return { W, H, cx, cy, k, oy, yaw, pitch, D, project, ground };
}

const r1 = v => Math.round(v * 10) / 10;
// An SVG path for rings at height z, optionally shifted by (sx, sy) pixels on the ground.
export function pathOf(rings, cam, z = 0, sx = 0, sy = 0) {
  const ox = sx / cam.k, oy = sy / cam.k;
  let d = '';
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 2) { const p = cam.project(ring[i] + ox, ring[i + 1] + oy, z); d += (i ? 'L' : 'M') + r1(p[0]) + ',' + r1(p[1]); }
    d += 'Z';
  }
  return d;
}
export function lineOf(points, cam, z = 0) {
  let d = '';
  for (let i = 0; i < points.length; i += 2) { const p = cam.project(points[i], points[i + 1], z); d += (i ? 'L' : 'M') + r1(p[0]) + ',' + r1(p[1]); }
  return d;
}

/* Where to put the camera so the box `b` (projected units) fills a W x H view at the default tilt, leaving `pad` pixels
   clear ([top, right, bottom, left]). Turning or tilting the view afterwards does not move or rescale it. */
export function frame(b, W, H, { pitch = DEFAULT_VIEW.pitch, pad = [20, 20, 20, 20], maxK = 4 } = {}) {
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, bw = Math.max(1, b[2] - b[0]), bh = Math.max(1, b[3] - b[1]);
  const aw = Math.max(40, W - pad[1] - pad[3]), ah = Math.max(40, H - pad[0] - pad[2]);
  const corners = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]];
  // The size on screen of the box seen with scale k: [width, height, top edge].
  const seen = k => {
    const cam = makeCamera({ W, H, cx, cy, k, pitch }), q = corners.map(c => cam.project(c[0], c[1])), xs = q.map(p => p[0]), ys = q.map(p => p[1]);
    return [Math.max(1, Math.max(...xs) - Math.min(...xs)), Math.max(1, Math.max(...ys) - Math.min(...ys)), Math.min(...ys)];
  };
  let k = Math.min(maxK, aw / bw, ah / (bh * Math.max(0.2, Math.cos(pitch))));
  for (let n = 0; n < 8; n++) {
    const [sw, sh] = seen(k), f = Math.min(aw / sw, ah / sh);
    if (Math.abs(f - 1) < 0.004 || (f > 1 && k >= maxK)) break;
    k = Math.min(maxK, k * f);
  }
  const [, sh, top] = seen(k);
  return { cx, cy, k, oy: pad[0] + (ah - sh) / 2 - top };
}
