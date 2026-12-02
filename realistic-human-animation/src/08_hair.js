// ================= HAIR =================
// spec.hair: { style: 'short' | 'swept' | 'long' | 'bob' | 'bun' | 'buzz' | 'bald', col, sh, rim, volume (1), part (-1..1, side of the parting),
//              length (long/bob: 1), fringe (0..1) }. Drawn in three passes around the head:
//   hairBack (before the body: long hair behind the shoulders, the bun), hairCap (right after the face cel),
//   hairFront (after the eyes and mouth: fringe locks, the curtains that frame the face).
function hairCtx(hm, sc, spec, pose) {
  const H = { style: 'short', col: '#1e1618', volume: 1, part: 0.35, length: 1, fringe: 0.6, ...(spec.hair || {}) };
  H.sh = H.sh || mixv(H.col, '#000000', 0.45); H.rim = H.rim || mixv(H.col, '#c8d0ff', 0.35);
  const R = headProjector(pose), P2 = p => { const r = R(p); return [r[0], r[1]]; };
  const T2 = pts => xf(pts, hm), PS = pts => T2(pts.map(P2));
  const t = pose.t ?? 0, wind = pose.wind ?? 0.15, L = pose.L || { lx: -0.6, ly: -0.8 };
  const C = R([0, -0.115, -0.04]), rC = 0.388 * (1.06 + 0.05 * (H.volume - 1));
  const lw = Math.max(1.1, 0.011 * sc);
  return { H, R, P2, T2, PS, t, wind, L, C, rC, lw, sc, hr: Math.hypot(hm[0], hm[1]) };
}
const hairCel = (g, X, polys, seed, o = {}) => celGroup(g, polys, { base: X.H.col, sh: X.H.sh, sw: 0.03 * X.sc, rim: X.H.rim, rw: 0.012 * X.sc, rimA: 0.75, L: X.L, line: o.line || '#1a1014', lw: X.lw * (o.lwK ?? 1), seed, after: o.after });
// a lock of hair: a tapered ribbon along head-space 2D points, swaying with the wind from root (still) to tip
function hairLock(X, pts2, w, seed, sway = 1) {
  const c = catmull(pts2.map((p, i) => { const u = i / (pts2.length - 1); return [p[0] + (X.wind * 0.03 + 0.012 * Math.sin(X.t * 2.1 + seed)) * u * u * sway, p[1] - 0.006 * Math.sin(X.t * 1.7 + seed * 1.3) * u * sway]; }), false, 4);
  return rib(X.T2(c), w * X.hr, 0.3, 0.8);
}
function hairlinePts(X) {
  const male = X.H.style === 'short' || X.H.style === 'swept' || X.H.style === 'buzz';
  const rec = male ? 0.03 : 0;  // a little temple recession for men
  const half = [[0.372, 0.03, -0.04], [0.368, -0.1, 0.04], [0.33, -0.225 - rec, 0.13], [0.25, -0.3, 0.21], [0.13, -0.352, 0.275], [0.0, -0.362, 0.295]];
  return half.map(p => [-p[0], p[1], p[2]]).concat(half.slice(0, -1).reverse());
}
function capPoly(X, extra = 0, jag = 0) {
  let hl = catmull(hairlinePts(X).map(X.P2), false, 4);
  if (jag > 0) { // a fringe: the hairline breaks into soft points that fall over the forehead, swept away from the part
    const n = hl.length, dir = -Math.sign(X.H.part || 1);
    hl = hl.map((p, i) => { const u = i / (n - 1), mid = clamp(1 - Math.abs(u - 0.5) * 2.6); const tip = (i % 3 === 1) ? 1 : (i % 3 === 2 ? 0.35 : 0); return [p[0] + dir * mid * tip * 0.03 * jag, p[1] + mid * tip * (0.035 + 0.03 * hash(i, 5)) * jag]; });
  }
  const out = [], r = X.rC + extra, a0 = 0.38, a1 = -Math.PI - 0.38;
  for (let i = 0; i <= 26; i++) { const a = lerp(a0, a1, i / 26); out.push([X.C[0] + Math.cos(a) * r, X.C[1] + Math.sin(a) * r * 1.02]); }
  return hl.concat(out);
}
function drawHairBack(g, hm, sc, spec, pose) {
  const X = hairCtx(hm, sc, spec, pose), st = X.H.style;
  if (st === 'long' || st === 'bob') {
    const len = st === 'long' ? 0.55 + 0.6 * X.H.length : 0.42 * X.H.length, cx = X.C[0], sw = X.wind * 0.05;
    const pts = [];
    for (let i = 0; i <= 12; i++) { const a = lerp(0.1, -Math.PI - 0.1, i / 12); pts.push([cx + Math.cos(a) * (X.rC + 0.03), X.C[1] + Math.sin(a) * (X.rC + 0.03)]); }
    const wB = st === 'bob' ? 0.9 : 1, side = sd => [[cx + sd * 0.43 * wB, 0.1], [cx + sd * (0.5 + 0.03 * Math.sin(X.t * 1.4 + sd)) * wB + sw, 0.15 + len * 0.55], [cx + sd * 0.44 * wB + sw * 1.5, 0.1 + len]];
    const L = side(-1), Rr = side(1);
    const bottom = []; for (let i = 0; i <= 8; i++) { const u = i / 8; bottom.push([lerp(L[2][0], Rr[2][0], u), 0.1 + len + 0.035 * Math.sin(u * 17 + 1) + 0.02 * Math.sin(X.t * 2 + u * 9)]); }
    const poly = X.T2(catmull(pts.concat(Rr, bottom.reverse(), L.reverse()), true, 3));
    hairCel(g, X, [poly], 401, { after: gg => { for (let i = 0; i < 9; i++) { const x = cx + (i / 8 - 0.5) * 0.8; seam(gg, densify(X.T2([[x, 0.0], [x * 1.08 + X.wind * 0.03, 0.1 + len * 0.6], [x * 1.05 + X.wind * 0.05, 0.05 + len]]), false, 4), X.lw * 0.8, css(X.H.sh), 410 + i, 0.6); } } });
  }
  if (st === 'bun') {
    const b = X.R([0, -0.36, -0.36]);
    if (b[2] < 0.05) { const c = X.T2([[b[0], b[1]]])[0], r = 0.17 * Math.hypot(hm[0], hm[1]); hairCel(g, X, [ellipsePts(c[0], c[1], r, r * 0.9, 0, 22)], 420); }
  }
}
function drawHairCap(g, hm, sc, spec, pose) {
  const X = hairCtx(hm, sc, spec, pose), st = X.H.style;
  if (st === 'bald') return;
  const poly = X.T2(catmull(capPoly(X, st === 'buzz' ? -0.01 : 0, st === 'short' ? X.H.fringe : (st === 'swept' ? X.H.fringe * 0.3 : 0)), true, 2));
  if (st === 'buzz') { celGroup(g, [poly], { base: mixv(X.H.col, spec.skin?.base || '#d9a77f', 0.35), sh: mixv(X.H.col, '#000000', 0.2), sw: 0.02 * sc, L: X.L, line: '#2a1a14', lw: X.lw * 0.6, seed: 430 }); return; }
  hairCel(g, X, [poly], 431, { after: gg => {
    // strand flow lines from the crown, following the part
    for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5, x0 = X.H.part * 0.12; seam(gg, densify(X.PS([[x0, -0.5, 0.0], [x0 + u * 0.35, -0.42, 0.22], [u * 0.62, -0.27, 0.3]]), false, 4), X.lw * 0.75, css(X.H.sh), 440 + i, 0.55); }
    if (st === 'long' || st === 'bob' || st === 'bun') seam(gg, densify(X.PS([[X.H.part * 0.12, -0.36, 0.29], [X.H.part * 0.12, -0.47, 0.1], [X.H.part * 0.1, -0.5, -0.1]]), false, 4), X.lw * 1.2, css(spec.skin?.sh || '#b07a5c'), 449, 0.8);
  } });
  if (st === 'bun') { const b = X.R([0, -0.36, -0.36]); if (b[2] >= 0.05) { const c = X.T2([[b[0], b[1]]])[0], r = 0.17 * Math.hypot(hm[0], hm[1]); hairCel(g, X, [ellipsePts(c[0], c[1], r, r * 0.9, 0, 22)], 421); } }
}
function drawHairFront(g, hm, sc, spec, pose, phase = 'front') {
  const X = hairCtx(hm, sc, spec, pose), st = X.H.style;
  if (st === 'bald' || st === 'buzz') return;
  const pt = (x, y, z) => X.P2([x, y, z]);
  if (phase === 'front' && (st === 'short' || st === 'swept')) {
    // swept: a few long locks rooted at the part, falling across the forehead toward the other side
    const dir = -Math.sign(X.H.part || 1), locks = [];
    const n = st === 'swept' ? 3 : 0;
    for (let i = 0; i < n; i++) {
      const k = i / Math.max(1, n - 1), x0 = -dir * (0.12 - k * 0.1);
      locks.push(hairLock(X, [pt(x0, -0.47, 0.16), pt(x0 + dir * 0.1, -0.41, 0.27), pt(dir * (0.12 + k * 0.08), -0.33 + 0.03 * k, 0.31), pt(dir * (0.25 + k * 0.06), -0.22 + 0.05 * k * X.H.fringe, 0.26)], 0.1 - k * 0.02, i * 3.1));
    }
    if (locks.length) hairCel(g, X, locks, 460, { lwK: 0.8 });
    // sideburns
    for (const sd of [-1, 1]) { const z = X.R([sd * 0.37, 0, 0])[2]; if (z > -0.3) hairCel(g, X, [X.T2(catmull([pt(sd * 0.335, -0.17, 0.12), pt(sd * 0.372, -0.12, 0.04), pt(sd * 0.375, 0.04, -0.02), pt(sd * 0.36, 0.06, 0.0), pt(sd * 0.345, -0.05, 0.07)], true, 3))], 470 + sd, { lwK: 0.6 }); }
  }
  if (st === 'long' || st === 'bob') {
    const len = st === 'long' ? 0.55 + 0.6 * X.H.length : 0.42 * X.H.length;
    for (const sd of [-1, 1]) {
      const mid = X.R([sd * 0.4, 0.15, -0.02]);
      const behind = mid[2] < -0.12;
      if ((phase === 'front') === behind) continue;   // the far curtain goes behind the face
      const c = [pt(sd * 0.22, -0.38, 0.2), pt(sd * 0.37, -0.16, 0.06), pt(sd * 0.42, 0.12, -0.04), pt(sd * 0.44, 0.08 + len * 0.55, -0.1), pt(sd * 0.41, len + 0.08, -0.12)];
      const lock = hairLock(X, c, 0.13, 480 + sd, 1.3), lock2 = hairLock(X, c.map(p => [p[0] - sd * 0.04, p[1] + 0.03]), 0.08, 490 + sd, 1.6);
      hairCel(g, X, [lock, lock2], 480 + sd, { after: gg => seam(gg, densify(X.T2(catmull(c, false, 3)), false, 4), X.lw * 0.8, css(X.H.sh), 485 + sd, 0.6) });
    }
    if (phase === 'front' && X.H.fringe > 0) {
      const p0 = X.H.part * 0.12, dir = -Math.sign(X.H.part || 1), locks = [];
      for (let i = 0; i < 4; i++) { const k = i / 3; locks.push(hairLock(X, [pt(p0, -0.46, 0.18), pt(p0 + dir * (0.08 + k * 0.12), -0.37, 0.29), pt(dir * (0.12 + k * 0.17), -0.3 + X.H.fringe * 0.08 + k * 0.03, 0.3), pt(dir * (0.2 + k * 0.17), -0.22 + X.H.fringe * 0.1 + k * 0.05, 0.27)], 0.11 - k * 0.015, 500 + i)); }
      hairCel(g, X, locks, 500, { lwK: 0.8 });
    }
  }
}
