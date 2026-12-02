// ================= REALISTIC HUMAN RIG — core helpers =================
// Units: 1 head = 100 units (HU). Body space: origin on the ground between the feet, y grows DOWN (canvas),
// so the top of a 7.5-head figure is at y = -750. Head, torso and hands are built from 3D points
// (x right, y down, z toward the viewer) and projected orthographically, so turns stay anatomically correct.
const HU = 100;
const v3 = {
  ry: (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; }, // yaw: + turns the front toward screen right
  rx: (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; }, // pitch: + tips the front up
  rz: (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; },
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
const bump = (s, c, w) => Math.exp(-((s - c) / w) * ((s - c) / w));
function hull2(pts) {
  const p = pts.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function ellipsePts(cx, cy, rx, ry, rot = 0, n = 18) { const o = [], c = Math.cos(rot), s = Math.sin(rot); for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry; o.push([cx + x * c - y * s, cy + x * s + y * c]); } return o; }
const winding = p => area(p) < 0 ? p.slice().reverse() : p;

// Several shapes painted as ONE cel: a single inked silhouette around their union (no seams where they overlap),
// one shadow tone on the side away from the light, an optional rim of light, then designed shadows in o.after (clipped).
// o: { base, sh, sw (shadow offset px), rim, rw, rimA, L, line, lw (px), seed, after(g), la }
function celGroup(g, polys, o) {
  polys = polys.filter(p => p && p.length > 2).map(winding);
  if (!polys.length) return;
  const L = o.L || { lx: -0.6, ly: -0.8 }, lw = o.lw ?? 3;
  const trace = (ps, dx = 0, dy = 0) => { g.beginPath(); for (const p of ps) { g.moveTo(p[0][0] + dx, p[0][1] + dy); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0] + dx, p[i][1] + dy); g.closePath(); } };
  // o.inkOpen: ink this open path instead of the closed outlines (a seam that must stay invisible, e.g. a one-piece suit's hem)
  if (lw > 0 && o.inkOpen) ink(g, o.inkOpen, lw * 1.6, { col: o.line || P.ink, t0: 0.04, t1: 0.04, min: 0.3, seed: o.seed ?? 3, a: o.la });
  else if (lw > 0) polys.forEach((p, i) => inkLoop(g, p, lw * 3.2, { col: o.line || P.ink, lx: L.lx, ly: L.ly, seed: (o.seed ?? 3) + i * 7, bias: 0.55, jit: 0.16, a: o.la }));
  trace(polys); g.fillStyle = css(o.sw ? (o.sh || o.base) : o.base); g.fill('nonzero');
  g.save(); trace(polys); g.clip('nonzero');
  if (o.sw) { trace((o.basePolys || polys).filter(p => p && p.length > 2).map(winding), L.lx * o.sw, L.ly * o.sw); g.fillStyle = css(o.base); g.fill('nonzero'); } // o.basePolys: a taller copy so no shadow strip shows along an un-inked edge
  if (o.rim && o.rw) rimStrip(g, polys, L, o.rw, o.rim, o.rimA ?? 0.9);
  if (o.after) o.after(g);
  g.restore();
}
// Rim light on the lit edge of the UNION of polys (inner overlaps get none): drawn in an offscreen mask.
let _RIM = null;
function rimStrip(g, polys, L, rw, col, a) {
  const tr = g.getTransform(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of polys) for (const q of p) { const X = tr.a * q[0] + tr.c * q[1] + tr.e, Y = tr.b * q[0] + tr.d * q[1] + tr.f; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
  x0 = Math.floor(x0 - 4); y0 = Math.floor(y0 - 4); const w = Math.ceil(x1 - x0 + 8), h = Math.ceil(y1 - y0 + 8);
  if (w <= 0 || h <= 0 || w * h > 2.5e7) return;
  if (!_RIM || _RIM.width < w || _RIM.height < h) _RIM = mk(Math.max(w, _RIM ? _RIM.width : 0), Math.max(h, _RIM ? _RIM.height : 0));
  const c = _RIM.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h);
  c.setTransform(tr.a, tr.b, tr.c, tr.d, tr.e - x0, tr.f - y0);
  const trace = (dx, dy) => { c.beginPath(); for (const p of polys) { c.moveTo(p[0][0] + dx, p[0][1] + dy); for (let i = 1; i < p.length; i++) c.lineTo(p[i][0] + dx, p[i][1] + dy); c.closePath(); } };
  trace(0, 0); c.fillStyle = css(col); c.fill('nonzero');
  c.globalCompositeOperation = 'destination-out'; trace(-L.lx * rw, -L.ly * rw); c.fill('nonzero');
  c.globalCompositeOperation = 'source-over';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.drawImage(_RIM, 0, 0, w, h, x0, y0, w, h); g.restore();
}
// A limb segment from joint a to joint b. wl(s) / wr(s): half-widths (same units as a, b) on the left / right of a->b,
// s = 0 at a, 1 at b. Separate profiles let each side carry its own muscle (deltoid outside, biceps inside, ...).
function limbShape(a, b, wl, wr, n = 16) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux, out = [];
  for (let i = 0; i <= n; i++) { const s = i / n, w = wl(s); out.push([a[0] + dx * s + nx * w, a[1] + dy * s + ny * w]); }
  const cap = (p, l, r, dir) => { const c = [p[0] + nx * (l - r) / 2, p[1] + ny * (l - r) / 2], R = (l + r) / 2; for (let i = 1; i < 8; i++) { const an = Math.PI / 2 - Math.PI * i / 8; out.push([c[0] + (dir * ux * Math.cos(an) + nx * Math.sin(an)) * R, c[1] + (dir * uy * Math.cos(an) + ny * Math.sin(an)) * R]); } };
  cap(b, wl(1), wr(1), 1);
  for (let i = n; i >= 0; i--) { const s = i / n, w = wr(s); out.push([a[0] + dx * s - nx * w, a[1] + dy * s - ny * w]); }
  // cap at a (going from right side back to left side)
  { const l = wl(0), r = wr(0), c = [a[0] + nx * (l - r) / 2, a[1] + ny * (l - r) / 2], R = (l + r) / 2; for (let i = 1; i < 8; i++) { const an = -Math.PI / 2 - Math.PI * i / 8; out.push([c[0] + (ux * Math.cos(an) + nx * Math.sin(an)) * R, c[1] + (uy * Math.cos(an) + ny * Math.sin(an)) * R]); } }
  return out;
}
// two-bone IK in the screen plane: angles [a1, a2] that put the end of a (L1, L2) chain from `root` on `target`.
// bend = +1 / -1 picks which side the middle joint (elbow / knee) goes.
function ik2(root, target, L1, L2, bend = 1) {
  const dx = target[0] - root[0], dy = target[1] - root[1], d = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 0.5, L1 + L2 - 0.01);
  const base = Math.atan2(dy, dx), al = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const a1 = base - bend * al, el = pol(root, a1, L1);
  return [a1, Math.atan2(target[1] - el[1], target[0] - el[0])];
}
// skin tones: base, cel shadow, deep crease, rim light, nail, line color, lip, blush
const SKIN = {
  light:  { base: '#f0cdb0', sh: '#cf9f88', deep: '#a8705e', rim: '#fde6d2', nail: '#f6dcd2', line: '#4a2a22', lip: '#c98272', blush: '#e8988a' },
  medium: { base: '#d9a77f', sh: '#b07a5c', deep: '#875440', rim: '#f2cfae', nail: '#ecc9b6', line: '#3e2218', lip: '#b06a58', blush: '#d27e66' },
  tan:    { base: '#c48a62', sh: '#9a6346', deep: '#6e4030', rim: '#e8b892', nail: '#e2b8a0', line: '#36190f', lip: '#9c5a48', blush: '#c06a52' },
  deep:   { base: '#8a5a3c', sh: '#663e28', deep: '#43261a', rim: '#c48e66', nail: '#c99a80', line: '#26120a', lip: '#6e3a2c', blush: '#9a5038' },
};
