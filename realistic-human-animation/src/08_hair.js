// ================= HAIR =================
// spec.hair: { style: 'short' | 'swept' | 'long' | 'bob' | 'bun' | 'buzz' | 'bald', col, sh, rim, volume (1), part (-1..1, side of the parting),
//              length (long/bob: 1), fringe (0..1) }. Drawn in three passes around the head:
//   hairBack (before the body: long hair behind the shoulders, the bun), hairCap (right after the face cel),
//   hairFront (after the eyes and mouth: fringe locks, the curtains that frame the face).
function hairCtx(hm, sc, spec, pose) {
  if (pose.headW == null && spec.face?.headW) pose = { ...pose, headW: spec.face.headW };
  const H = { style: 'short', col: '#1e1618', volume: 1, part: 0.35, length: 1, fringe: 0.6, ...(spec.hair || {}) };
  H.sh = H.sh || mixv(H.col, '#000000', 0.45); H.rim = H.rim || mixv(H.col, '#c8d0ff', 0.35);
  const R = headProjector(pose), P2 = p => { const r = R(p); return [r[0], r[1]]; };
  const T2 = pts => xf(pts, hm), PS = pts => T2(pts.map(P2));
  const t = pose.t ?? 0, wind = pose.wind ?? 0.15, L = pose.L || { lx: -0.6, ly: -0.8 };
  const C = R([0, -0.115, -0.04]), rC = 0.388 * (1.06 + 0.05 * (H.volume - 1));
  const lw = Math.max(1.1, 0.011 * sc);
  return { H, R, P2, T2, PS, t, wind, L, C, rC, lw, sc, hr: Math.hypot(hm[0], hm[1]), kw: pose.headW ?? 1 };
}
const hairCel = (g, X, polys, seed, o = {}) => celGroup(g, polys, { base: X.H.col, sh: X.H.sh, sw: 0.03 * X.sc, rim: X.H.rim, rw: 0.012 * X.sc, rimA: 0.75, L: X.L, line: o.line || '#1a1014', lw: X.lw * (o.lwK ?? 1), seed, after: o.after, inkOpen: o.inkOpen });
// a lock of hair: a tapered ribbon along head-space 2D points, swaying with the wind from root (still) to tip
function hairLock(X, pts2, w, seed, sway = 1) {
  const c = catmull(pts2.map((p, i) => { const u = i / (pts2.length - 1); return [p[0] + (X.wind * 0.03 + 0.012 * Math.sin(X.t * 2.1 + seed)) * u * u * sway, p[1] - 0.006 * Math.sin(X.t * 1.7 + seed * 1.3) * u * sway]; }), false, 4);
  return rib(X.T2(c), w * X.hr, 0.3, 0.8);
}
function hairlinePts(X) {
  const male = ['short', 'swept', 'buzz', 'spiky'].includes(X.H.style);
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
  for (let i = 0; i <= 26; i++) { const a = lerp(a0, a1, i / 26); out.push([X.C[0] + Math.cos(a) * r * X.kw, X.C[1] + Math.sin(a) * r * 1.02]); }
  return hl.concat(out);
}
// ---------- spiky (anime action-hero) hair: tapered locks rooted on the skull, swept up and to one side ----------
// spec.hair: { style: 'spiky', sweep (-1..1: which way the crown sweeps), volume (lock length), fringe (0..1: locks on the
// forehead), messy (0..1: spread of angles), seed }. Each lock is a 3D ribbon (root on the skull, bent tip) projected with
// the head, so the silhouette changes correctly as the head turns.
function spikyLocks(X) {
  const H = X.H, r = RNG(H.seed ?? 17), sw = H.sweep ?? 0.6, vol = H.volume ?? 1, mess = H.messy ?? 0.5, locks = [];
  const add = (th, ph, len, w, up, side, back, grp) => locks.push({ th: th + (r() - 0.5) * 0.12 * mess, ph, len: len * vol * (0.85 + 0.3 * r()), w, up, side: side + (r() - 0.5) * 0.4 * mess, back, grp, bend: (r() - 0.3) * 0.5 });
  // crown: a fan of big locks from the hairline back over the top, rising, sweeping toward `sw`
  for (let i = 0; i < 9; i++) { const u = i / 8; add(-1.5 + u * 3.0, 0.55 + 0.75 * Math.sin(u * Math.PI), (0.2 + 0.12 * Math.sin(u * Math.PI)) * (0.75 + 0.5 * r()), 0.17 * (0.8 + 0.4 * r()), 0.55 + 0.4 * Math.sin(u * Math.PI), sw * 0.8 + (u - 0.5) * 1.6, 0.3, 'crown'); }
  // front of the crown: big locks that lift off the hairline and fold back toward the sweep (the quiff)
  for (let i = 0; i < 4; i++) { const u = i / 3; add(-0.55 + u * 1.1, 0.62, 0.22 + 0.08 * Math.sin(u * Math.PI), 0.14 * (0.8 + 0.4 * r()), 1.3, sw * 1.15 + (u - 0.5) * 0.5, 0.05, 'crown'); }
  // back and sides: shorter, pointing back and down over the nape, flaring out over the ears
  for (let i = 0; i < 10; i++) { const u = i / 9, th = Math.PI * (0.55 + 0.9 * u); add(th, 0.15 + 0.45 * Math.sin(u * Math.PI), 0.16, 0.08, -0.1, 0, 0.6, 'back'); }
  for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) add(sd * (1.25 + i * 0.3), 0.25 + i * 0.1, 0.11, 0.065, -0.5, sd * 0.4, 0.5, 'side');
  // fringe: a few locks falling onto the forehead from the parting, toward the sweep side
  const nf = Math.round(3 * (H.fringe ?? 0.5));
  for (let i = 0; i < nf; i++) add(sw * (0.08 + 0.16 * i) - 0.1, 0.66 - 0.05 * i, 0.22 + 0.05 * i, 0.045 - 0.006 * i, -0.9, sw * 0.5, -0.35, 'fringe');
  return locks;
}
function spikyPoly(X, k) {
  const n = [Math.sin(k.th) * Math.cos(k.ph), -Math.sin(k.ph), Math.cos(k.th) * Math.cos(k.ph)], C3 = [0, -0.115, -0.04], R0 = 0.388 * 0.97;
  const root = v3.add(C3, v3.mul(n, R0)), up = [0, -1, 0], side = [1, 0, 0], back = [0, 0, -1];
  let d = v3.norm(v3.add(v3.add(v3.mul(n, 0.6), v3.mul(up, k.up)), v3.add(v3.mul(side, k.side), v3.mul(back, k.back))));
  const t = v3.norm(v3.cross(d, n)), sway = (X.wind * 0.04 + 0.01 * Math.sin(X.t * 2.3 + k.th * 3)) * k.len;
  const tip = v3.add(v3.add(root, v3.mul(d, k.len)), [sway, 0, 0]), mid = v3.add(v3.add(root, v3.mul(d, k.len * 0.5)), v3.mul(n, k.len * 0.08 * (1 + k.bend)));
  const pts = [v3.add(root, v3.mul(t, -k.w)), v3.add(mid, v3.mul(t, -k.w * 0.55)), tip, v3.add(mid, v3.mul(t, k.w * 0.5)), v3.add(root, v3.mul(t, k.w)), v3.add(root, v3.mul(n, -0.03))];
  return { poly: X.T2(catmull(pts.map(X.P2), true, 4)), z: X.R(root)[2], spine: X.T2([root, mid, tip].map(X.P2)) };
}
function drawSpiky(g, X, phase) {
  const L = spikyLocks(X), lockCel = (ps, seed) => hairCel(g, X, ps.map(p => p.poly), seed, { lwK: 0.85, after: gg => {
    for (const p of ps) seam(gg, densify(catmull(p.spine, false, 3), false, 4), X.lw * 0.8, css(X.H.sh), seed + 3, 0.55);   // a strand groove down each lock
    hairSheen(gg, X, { r: X.rC * 1.02, k: 0.25 });
  } });
  if (phase === 'back') lockCel(L.filter(k => k.grp !== 'fringe').map(k => spikyPoly(X, k)).filter(p => p.z < 0.12), 480);
  if (phase === 'cap') {
    // cap + crown locks + fringe as ONE cel. Ink: the locks' own outlines and only the OUTER arc of the cap; the hairline
    // across the forehead gets a fine line instead of a thick border, so the front hair grows out of the scalp instead of
    // sitting on it like a cut-out
    const cap = X.T2(catmull(capPoly(X, 0.025, 0.4), true, 2)), top = L.filter(k => k.grp === 'crown' || k.grp === 'fringe').map(k => spikyPoly(X, k)).filter(p => p.z >= -0.05);
    const r0 = X.rC + 0.025, arc = []; for (let i = 0; i <= 26; i++) { const a = lerp(0.38, -Math.PI - 0.38, i / 26); arc.push([X.C[0] + Math.cos(a) * r0 * X.kw, X.C[1] + Math.sin(a) * r0 * 1.02]); }
    const lwH = X.lw * 0.85 * 3.2;
    for (const [i, p] of top.entries()) inkLoop(g, p.poly, lwH, { col: '#1a1014', lx: X.L.lx, ly: X.L.ly, seed: 486 + i * 7, bias: 0.55, jit: 0.16 });
    const hl = X.T2(catmull(hairlinePts(X).map(X.P2), false, 4));
    hairCel(g, X, [cap, ...top.map(p => p.poly)], 485, { lwK: 0.85, inkOpen: X.T2(arc), after: gg => {
      ink(gg, hl, X.lw * 1.1, { col: css(X.H.sh), a: 0.7, t0: 0.2, t1: 0.2, min: 0.1, seed: 487 });
      for (const p of top) seam(gg, densify(catmull(p.spine, false, 3), false, 4), X.lw * 0.8, css(X.H.sh), 488, 0.55);
      for (let i = 0; i < 7; i++) { const u = i / 6 - 0.5; seam(gg, densify(X.PS([[X.H.part * 0.1, -0.5, 0.0], [u * 0.3, -0.42, 0.22], [u * 0.55, -0.3, 0.3]]), false, 4), X.lw * 0.7, css(X.H.sh), 490 + i, 0.4); }
      hairSheen(gg, X, { k: 0.3 });
    } });
  }
  // (the fringe is part of the cap cel above)
}
function drawHairBack(g, hm, sc, spec, pose) {
  const X = hairCtx(hm, sc, spec, pose), st = X.H.style;
  if (st === 'spiky') return drawSpiky(g, X, 'back');
  if (st === 'long' || st === 'bob') {
    const len = st === 'long' ? 0.55 + 0.6 * X.H.length : 0.42 * X.H.length, cx = X.C[0], sw = X.wind * 0.05;
    const pts = [];
    for (let i = 0; i <= 12; i++) { const a = lerp(0.1, -Math.PI - 0.1, i / 12); pts.push([cx + Math.cos(a) * (X.rC + 0.03) * X.kw, X.C[1] + Math.sin(a) * (X.rC + 0.03)]); }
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
// anisotropic sheen: hair shines in a band across the strands (a ring around the skull on the lit side), broken into
// short strand-wise strokes so it reads as hair, not plastic. Strength RIG_LOOK.spec.
function hairSheen(g, X, o = {}) {
  const k = RIG_LOOK.spec * (o.k ?? 1); if (k <= 0 || X.hr < 40) return;
  const l3 = light3(X.L), front = clamp((l3[2] + 0.35) / 1.2), ac = Math.atan2(-0.85 + 0.35 * l3[1], 0.55 * l3[0]);
  const col = mixv(X.H.col, '#fff4e0', 0.5), cx = o.cx ?? X.C[0], cy = o.cy ?? X.C[1], R0 = o.r ?? X.rC * 0.8;
  for (let i = 0; i < 18; i++) {
    const a = ac + (i / 17 - 0.5) * 1.5 + 0.03 * n1(i * 1.7, 5), rr = R0 * (0.97 + 0.06 * hash(i, 3)), len = 0.05 + 0.04 * hash(i, 7);
    const w = Math.sin(Math.PI * i / 17);
    const kw = X.kw, pts = X.T2([[cx + Math.cos(a) * (rr + len * 0.5) * kw, cy + Math.sin(a) * (rr + len * 0.5)], [cx + Math.cos(a + 0.02) * rr * kw, cy + Math.sin(a + 0.02) * rr], [cx + Math.cos(a) * (rr - len * 0.5) * kw, cy + Math.sin(a) * (rr - len * 0.5)]]);
    ink(g, densify(pts, false, 3), X.lw * (1.4 + 2.2 * w), { col: css(col), a: (0.25 + 0.45 * w) * k * (0.45 + 0.55 * front), t0: 0.45, t1: 0.45, min: 0.05, seed: 470 + i });
  }
}
function drawHairCap(g, hm, sc, spec, pose) {
  const X = hairCtx(hm, sc, spec, pose), st = X.H.style;
  if (st === 'bald') return;
  if (st === 'spiky') return drawSpiky(g, X, 'cap');
  const poly = X.T2(catmull(capPoly(X, st === 'buzz' ? -0.01 : 0, st === 'short' ? X.H.fringe : (st === 'swept' ? X.H.fringe * 0.3 : 0)), true, 2));
  if (st === 'buzz') { celGroup(g, [poly], { base: mixv(X.H.col, spec.skin?.base || '#d9a77f', 0.35), sh: mixv(X.H.col, '#000000', 0.2), sw: 0.02 * sc, L: X.L, line: '#2a1a14', lw: X.lw * 0.6, seed: 430 }); return; }
  hairCel(g, X, [poly], 431, { after: gg => {
    // strand flow lines from the crown, following the part
    for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5, x0 = X.H.part * 0.12; seam(gg, densify(X.PS([[x0, -0.5, 0.0], [x0 + u * 0.35, -0.42, 0.22], [u * 0.62, -0.27, 0.3]]), false, 4), X.lw * 0.75, css(X.H.sh), 440 + i, 0.55); }
    if (st === 'long' || st === 'bob' || st === 'bun') seam(gg, densify(X.PS([[X.H.part * 0.12, -0.36, 0.29], [X.H.part * 0.12, -0.47, 0.1], [X.H.part * 0.1, -0.5, -0.1]]), false, 4), X.lw * 1.2, css(spec.skin?.sh || '#b07a5c'), 449, 0.8);
    hairSheen(gg, X);
  } });
  if (st === 'bun') { const b = X.R([0, -0.36, -0.36]); if (b[2] >= 0.05) { const c = X.T2([[b[0], b[1]]])[0], r = 0.17 * Math.hypot(hm[0], hm[1]); hairCel(g, X, [ellipsePts(c[0], c[1], r, r * 0.9, 0, 22)], 421); } }
}
function drawHairFront(g, hm, sc, spec, pose, phase = 'front') {
  const X = hairCtx(hm, sc, spec, pose), st = X.H.style;
  if (st === 'bald' || st === 'buzz') return;
  if (st === 'spiky') { if (phase === 'front') drawSpiky(g, X, 'front'); return; }
  const pt = (x, y, z) => X.P2([x, y, z]);
  if (phase === 'front' && (st === 'short' || st === 'swept')) {
    // swept: a few long locks rooted at the part, falling across the forehead toward the other side
    const dir = -Math.sign(X.H.part || 1), locks = [];
    const n = st === 'swept' ? 3 : 0;
    for (let i = 0; i < n; i++) {
      const k = i / Math.max(1, n - 1), x0 = -dir * (0.12 - k * 0.1);
      locks.push(hairLock(X, [pt(x0, -0.47, 0.16), pt(x0 + dir * 0.1, -0.41, 0.27), pt(dir * (0.12 + k * 0.08), -0.33 + 0.03 * k, 0.31), pt(dir * (0.25 + k * 0.06), -0.22 + 0.05 * k * X.H.fringe, 0.26)], 0.1 - k * 0.02, i * 3.1));
    }
    if (locks.length) hairCel(g, X, locks, 460, { lwK: 0.8, after: gg => hairSheen(gg, X) });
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
      hairCel(g, X, [lock, lock2], 480 + sd, { after: gg => { seam(gg, densify(X.T2(catmull(c, false, 3)), false, 4), X.lw * 0.8, css(X.H.sh), 485 + sd, 0.6); hairSheen(gg, X); } });
    }
    if (phase === 'front' && X.H.fringe > 0) {
      const p0 = X.H.part * 0.12, dir = -Math.sign(X.H.part || 1), locks = [];
      for (let i = 0; i < 4; i++) { const k = i / 3; locks.push(hairLock(X, [pt(p0, -0.46, 0.18), pt(p0 + dir * (0.08 + k * 0.12), -0.37, 0.29), pt(dir * (0.12 + k * 0.17), -0.3 + X.H.fringe * 0.08 + k * 0.03, 0.3), pt(dir * (0.2 + k * 0.17), -0.22 + X.H.fringe * 0.1 + k * 0.05, 0.27)], 0.11 - k * 0.015, 500 + i)); }
      hairCel(g, X, locks, 500, { lwK: 0.8, after: gg => hairSheen(gg, X) });
    }
  }
}
