// ================= HEAD AND FACE (Loomis construction in 3D) =================
// Head space, in heads: y from -0.5 (top of the skull) to +0.5 (chin), x right, z toward the viewer.
// Landmarks follow the classic adult proportions: eyes on the half-way line (y 0), face in equal thirds
// (hairline -0.357, brow -0.071, nose base 0.214, chin 0.5), head five eyes wide with one eye between the eyes,
// ears from brow to nose base, mouth a third of the way from nose to chin, mouth corners under the pupils.
const EXPR_H = {
  neutral:    {},
  smile:      { smile: 0.7, cheek: 0.5, lidLow: 0.25, browOut: 0.1 },
  happy:      { smile: 1, cheek: 0.8, lidLow: 0.4, open: 0.25, browIn: 0.15, browOut: 0.2, teeth: 1 },
  sad:        { browIn: 0.9, browOut: -0.35, lidUp: 0.3, smile: -0.55, look: [0, 0.4] },
  angry:      { browDown: 1, browIn: -0.4, lidLow: 0.35, smile: -0.35, sneer: 0.3, lidUp: -0.1 },
  determined: { browDown: 0.55, lidLow: 0.25, smile: -0.1, press: 0.6 },
  pain:       { browIn: 0.6, browDown: 0.7, lidUp: 0.55, lidLow: 0.45, smile: -0.45, open: 0.12, teeth: 1, wide: 0.5 },
  shock:      { browIn: 0.9, browOut: 0.9, lidUp: -0.35, open: 0.45, wide: -0.2 },
  fear:       { browIn: 1, browOut: 0.3, lidUp: -0.3, lidLow: 0.15, open: 0.3, wide: 0.45, smile: -0.3, teeth: 1 },
  confused:   { browIn: [0.1, 0.8], browOut: [-0.1, 0.6], browDown: [0.5, 0], smile: -0.15, look: [-0.5, 0], wide: -0.15 },
  sleepy:     { lidUp: 0.7, browOut: -0.2 },
  laugh:      { smile: 1, cheek: 1, lidLow: 0.65, open: 0.6, browIn: 0.3, browOut: 0.3, teeth: 1 },
};
// visemes for lip sync (mix them over the expression with mixFace)
const VISEME = {
  rest: {}, M: { press: 1, open: 0 }, A: { open: 0.55, wide: 0.15 }, E: { open: 0.25, wide: 0.55, teeth: 1 },
  I: { open: 0.2, wide: 0.35, teeth: 1 }, O: { open: 0.4, wide: -0.55 }, U: { open: 0.12, wide: -0.75 },
  F: { open: 0.08, teeth: 1, lipIn: 1 }, L: { open: 0.3, teeth: 1 },
};
function faceOf(e) { if (!e) return {}; return typeof e === 'string' ? (EXPR_H[e] || VISEME[e] || {}) : e; }
function mixFace(a, b, k) {
  a = faceOf(a); b = faceOf(b); const o = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const va = a[key] ?? (Array.isArray(b[key]) ? b[key].map(() => 0) : 0), vb = b[key] ?? (Array.isArray(va) ? va.map(() => 0) : 0);
    if (Array.isArray(va) || Array.isArray(vb)) { const A = Array.isArray(va) ? va : [va, va], Bv = Array.isArray(vb) ? vb : [vb, vb]; o[key] = A.map((v, i) => lerp(v, Bv[i], k)); }
    else o[key] = lerp(va, vb, k);
  }
  return o;
}
// mouth shapes from a viseme replace only the mouth of the expression: brows, lids and look keep acting
const MOUTH_KEYS = ['open', 'wide', 'press', 'teeth', 'lipIn'];
function faceWithMouth(expr, vis, k = 1) {
  const o = { ...faceOf(expr) }, v = faceOf(vis);
  for (const key of MOUTH_KEYS) o[key] = lerp(o[key] ?? 0, v[key] ?? 0, k);
  if (k > 0 && (v.open ?? 0) > 0) o.smile = (o.smile ?? 0) * (1 - 0.4 * k);
  return o;
}
// lip sync. Indonesian (and most phonetic spellings) map well letter by letter:
// visemesFromText('Hai, Ari!', t0, dur) -> [[time, viseme], ...]; speak(t, track) -> the blended mouth at t.
function visemesFromText(text, t0, dur) {
  const map = c => 'a'.includes(c) ? 'A' : 'ei'.includes(c) ? (c === 'e' ? 'E' : 'I') : 'o'.includes(c) ? 'O' : 'u'.includes(c) ? 'U' : 'mbp'.includes(c) ? 'M' : 'fv'.includes(c) ? 'F' : 'ltdnrszcjgky'.includes(c) ? 'L' : null;
  const chars = [...text.toLowerCase()], keys = [];
  const n = chars.filter(c => /[a-z]/.test(c)).length || 1; let i = 0;
  for (const c of chars) {
    if (/[a-z]/.test(c)) { const v = map(c); if (v) keys.push([t0 + dur * i / n, v]); i++; }
    else if (/[,.!?;]/.test(c)) keys.push([t0 + dur * i / n, 'rest']);
  }
  keys.push([t0 + dur, 'rest']);
  return keys;
}
function speak(t, track, blend = 0.07) {
  if (!track || !track.length || t < track[0][0]) return null;
  let i = track.length - 1; while (i > 0 && track[i][0] > t) i--;
  const prev = i > 0 ? track[i - 1][1] : 'rest', k = clamp((t - track[i][0]) / blend);
  return mixFace(faceOf(prev), faceOf(track[i][1]), k);
}
// natural blinks: every 2.5-4.5 s, 0.15 s long, seeded per character
function blinkAt(t, seed = 1) { let s0 = 0.6 + hash(seed, 11) * 1.5; for (let i = 0; i < 400 && s0 < t + 0.2; i++) { if (t >= s0 && t < s0 + 0.15) return Math.sin((t - s0) / 0.15 * Math.PI); s0 += 2.5 + hash(i, seed) * 2; } return 0; }
const fv = (e, k, sd) => { const v = e[k] ?? 0; return Array.isArray(v) ? v[sd < 0 ? 0 : 1] : v; }; // per-side value (sd -1 = screen-left)

// drawHead(g, hm, spec, pose): hm maps head space (heads) to the screen; it already holds position, scale and tilt.
// pose: { turn (yaw rad, keep within about +-0.8), nod (+ up), expr, viseme, look [x, y], blink, t, wind, L }
function headProjector(pose) {
  const yaw = pose.turn ?? 0, nod = pose.nod ?? 0;
  return p => v3.ry(v3.rx(p, nod), yaw);
}
function drawHead(g, hm, sc, spec, pose, ctx = {}) {
  const F = { jaw: 1, chin: 1, cheek: 1, eyeSize: 1, eyeTilt: 0.012, noseLen: 1, noseW: 1, lips: 1, brow: 1, mouthW: 1, ...(spec.face || {}) };
  const fem = spec.sex === 'f', SK = spec.skin || SKIN.light, L = pose.L || { lx: -0.6, ly: -0.8 };
  const e = pose.viseme ? faceWithMouth(pose.expr, pose.viseme, pose.visemeK ?? 1) : { ...faceOf(pose.expr) };
  const R = headProjector(pose), yaw = pose.turn ?? 0;
  const T2 = pts => xf(pts, hm);
  const P2 = p3 => { const r = R(p3); return [r[0], r[1]]; };
  const PS = pts => T2(pts.map(P2));
  const lw = Math.max(1.1, 0.0115 * sc), line = SK.line;
  const open = clamp(e.open ?? 0, 0, 1), jawDrop = open * 0.1;
  const jw = 0.285 * F.jaw * (fem ? 0.92 : 1.0), chinW = 0.085 * F.chin * (fem ? 0.82 : 1.06);
  // ---------- head silhouette: skull ball + cheekbones + jaw + chin, projected, then hulled ----------
  const C = R([0, -0.115, -0.04]), rC = 0.388;
  const sil = [];
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; sil.push([C[0] + Math.cos(a) * rC, C[1] + Math.sin(a) * rC]); }
  const face3 = [];
  for (const sd of [-1, 1]) {
    face3.push([sd * 0.36, -0.16, 0.07], [sd * 0.352 * F.cheek, 0.04, 0.12], [sd * 0.33 * F.cheek, 0.15, 0.05], [sd * jw, 0.29 + jawDrop * 0.4, -0.05],
      [sd * (jw * 0.74), 0.415 + jawDrop * 0.85, 0.12], [sd * chinW, 0.488 + jawDrop, 0.245]);
  }
  face3.push([0, 0.505 + jawDrop, 0.265]);
  // front contour points: they become the silhouette on the side the face turns toward (brow, cheek, mouth, chin)
  for (const sd of [-1, 1]) face3.push([sd * 0.25, -0.09, 0.27], [sd * 0.26, 0.12, 0.24], [sd * 0.2, 0.3 + jawDrop * 0.5, 0.24], [sd * 0.13, 0.44 + jawDrop, 0.235]);
  for (const p of face3) sil.push(P2(p));
  const headPoly = catmull(hull2(sil), true, 3);
  const headS = T2(headPoly);
  // ---------- ears (drawn after the head so the near ear's front edge reads against the cheek) ----------
  const ear = sd => [[sd * 0.355, -0.07, 0.0], [sd * 0.385, -0.095, -0.05], [sd * 0.415, -0.06, -0.11], [sd * 0.42, 0.06, -0.12], [sd * 0.395, 0.18, -0.08], [sd * 0.37, 0.215, -0.03], [sd * 0.352, 0.17, 0.0], [sd * 0.35, 0.04, 0.02]];
  const earOn = sd => R([sd, 0, -0.2])[2];   // > -0.35: the ear is on the near side and is drawn over the head
  const drawEar = sd => {
    const pts = catmull(PS(ear(sd)), true, 4);
    celGroup(g, [pts], { base: SK.base, sh: SK.sh, sw: 0.02 * sc, L, line, lw: lw * 0.9, seed: 300 + sd });
    const k = clamp((earOn(sd) + 0.2) * 1.4);
    if (k > 0.05) {
      seam(g, densify(PS([[sd * 0.375, -0.05, -0.03], [sd * 0.40, -0.02, -0.09], [sd * 0.40, 0.08, -0.10], [sd * 0.38, 0.15, -0.06]]), false, 3), lw * 0.9, css(SK.deep), 301, 0.7 * k);
      path(g, catmull(PS([[sd * 0.365, 0.02, -0.02], [sd * 0.385, 0.0, -0.06], [sd * 0.39, 0.10, -0.07], [sd * 0.37, 0.12, -0.03]]), true, 3)); g.fillStyle = css(SK.sh, 0.6 * k); g.fill();
    }
  };
  for (const sd of [-1, 1]) if (earOn(sd) <= -0.35) drawEar(sd);
  drawHairFront(g, hm, sc, spec, pose, 'behind');
  // ---------- the face cel ----------
  const sh = L.lx > 0 ? -1 : 1;                       // side of the face away from the light (head x sign)
  celGroup(g, [headS], { base: SK.base, sh: SK.sh, sw: 0.045 * sc, rim: SK.rim, rw: 0.012 * sc, L, line, lw, seed: 310, after: gg => {
    const fillP = (pts3, col, a) => { path(gg, catmull(PS(pts3), true, 4)); gg.fillStyle = css(col, a); gg.fill(); };
    // cheekbone plane in shadow on the dark side, and a soft socket shadow above each eye
    fillP([[sh * 0.335, 0.05, 0.11], [sh * 0.31, 0.15, 0.08], [sh * 0.21, 0.235, 0.21], [sh * 0.27, 0.13, 0.17]], SK.sh, 0.35); // hollow under the cheekbone
    for (const sd of [-1, 1]) fillP([[sd * 0.07, -0.06, 0.30], [sd * 0.16, -0.075, 0.285], [sd * 0.25, -0.05, 0.24], [sd * 0.2, -0.035, 0.27], [sd * 0.1, -0.035, 0.29]], SK.sh, 0.32);
    // blush, a little more with a smile
    const bl = (fem ? 0.22 : 0.08) + 0.15 * (e.cheek ?? 0);
    for (const sd of [-1, 1]) { const c = T2([P2([sd * 0.21, 0.12 - (e.cheek ?? 0) * 0.015, 0.26])])[0]; const r = 0.07 * sc; const gr = gg.createRadialGradient(c[0], c[1], 0, c[0], c[1], r); gr.addColorStop(0, css(SK.blush, bl)); gr.addColorStop(1, css(SK.blush, 0)); gg.fillStyle = gr; gg.fillRect(c[0] - r, c[1] - r, r * 2, r * 2); }
    // stubble / jaw shadow for men
    if (!fem && (spec.face?.stubble ?? 0.12) > 0) fillP([[-jw * 0.95, 0.27, 0.0], [-0.16, 0.36, 0.22], [0, 0.40 + jawDrop, 0.3], [0.16, 0.36, 0.22], [jw * 0.95, 0.27, 0.0], [jw * 0.75, 0.43 + jawDrop, 0.1], [0, 0.51 + jawDrop, 0.27], [-jw * 0.75, 0.43 + jawDrop, 0.1]], '#4a3a40', spec.face?.stubble ?? 0.12);
    // under-lip and chin shading
    fillP([[-0.06, 0.37 + jawDrop, 0.33], [0, 0.385 + jawDrop, 0.345], [0.06, 0.37 + jawDrop, 0.33], [0.04, 0.40 + jawDrop, 0.33], [-0.04, 0.40 + jawDrop, 0.33]], SK.sh, 0.5);
  } });
  drawHairCap(g, hm, sc, spec, pose);
  const longHair = ['long', 'bob'].includes(spec.hair?.style);
  for (const sd of [-1, 1]) if (earOn(sd) > -0.35 && !ctx.hideEars && !longHair) drawEar(sd);
  // ---------- eyes ----------
  const eyes = [];
  for (const sd of [-1, 1]) {
    const inner = 0.074, ew = 0.152 * F.eyeSize, eh = (fem ? 0.046 : 0.037) * F.eyeSize;
    const lidUp = clamp((pose.blink ?? 0) + fv(e, 'lidUp', sd), -0.4, 1), lidLow = clamp(fv(e, 'lidLow', sd) + (e.cheek ?? 0) * 0.3, 0, 1);
    const zf = x => 0.31 - 1.15 * x * x;
    const at = (u, v) => { const x = sd * (inner + u * ew); return [x, v - F.eyeTilt * u * 2 - 0.002, zf(Math.abs(x))]; };
    const skew = (u, pk) => Math.pow(u, Math.log(0.5) / Math.log(pk));
    const upV = u => -eh * Math.pow(Math.sin(Math.PI * skew(u, 0.42)), 0.85);
    const loV = u => eh * 0.62 * Math.pow(Math.sin(Math.PI * skew(u, 0.6)), 1.1);
    const closedV = u => loV(u) * 0.55 + 0.004;
    const upper = [], lower = [], N = 12;
    for (let i = 0; i <= N; i++) {
      const u = i / N, top = upV(u) * (1 + Math.max(0, -lidUp) * 0.6), cl = closedV(u);
      const lo = lerp(loV(u), loV(u) * 0.25 - eh * 0.12 * Math.sin(Math.PI * u), lidLow);
      const up = lerp(top, Math.min(cl, lo), clamp(lidUp));
      upper.push(at(u, up)); lower.push(at(u, Math.max(up, lo)));
    }
    eyes.push({ sd, upper, lower, lidUp, eh, ew, inner, at, upV });
  }
  for (const E3 of eyes) {
    const { sd, upper, lower, lidUp, eh, at } = E3;
    const up2 = PS(upper), lo2 = PS(lower);
    const open2 = up2.concat(lo2.slice(1, -1).reverse());
    const shut = lidUp > 0.93;
    // eyelid crease and the soft upper-lid shadow
    const crease = []; for (let i = 2; i <= 10; i++) { const u = i / 12; crease.push(at(u, E3.upV(u) * 1.0 - 0.018 - Math.max(0, -lidUp) * 0.012)); }
    seam(g, densify(PS(crease), false, 3), lw * 0.8, css(SK.deep), 320 + sd, 0.55 * (1 - clamp(lidUp) * 0.6));
    if (!shut) {
      path(g, open2); g.fillStyle = css('#f3ede6'); g.fill();
      g.save(); path(g, open2); g.clip();
      // iris and pupil, foreshortened with the eye's own turn
      const look = pose.look || e.look || [0, 0];
      const ic = R([sd * (E3.inner + E3.ew * 0.5) + look[0] * 0.038, -0.006 + look[1] * 0.022, 0.27]);
      const fx = Math.max(0.25, Math.cos(yaw + sd * 0.3 + look[0] * 0.3)), ir = 0.037 * F.eyeSize;
      const ic2 = T2([[ic[0], ic[1]]])[0], hr = Math.hypot(hm[0], hm[1]), rot = Math.atan2(hm[1], hm[0]);
      const iris = ellipsePts(ic2[0], ic2[1], ir * fx * hr, ir * hr, rot, 24);
      path(g, iris); g.fillStyle = css(spec.eyes || '#5a3b28'); g.fill();
      path(g, ellipsePts(ic2[0], ic2[1] - ir * hr * 0.25, ir * fx * hr, ir * hr * 0.75, rot, 24)); g.fillStyle = css(mixv(spec.eyes || '#5a3b28', '#000000', 0.35), 0.55); g.fill();
      path(g, iris); g.strokeStyle = css(mixv(spec.eyes || '#5a3b28', '#000000', 0.5)); g.lineWidth = Math.max(0.8, ir * hr * 0.12); g.stroke();
      path(g, ellipsePts(ic2[0], ic2[1], ir * fx * hr * 0.42, ir * hr * 0.42, rot, 18)); g.fillStyle = '#120a08'; g.fill();
      path(g, ellipsePts(ic2[0] + ir * hr * 0.32, ic2[1] - ir * hr * 0.38, ir * hr * 0.2, ir * hr * 0.17, rot, 12)); g.fillStyle = 'rgba(255,255,255,0.92)'; g.fill();
      path(g, ellipsePts(ic2[0] - ir * hr * 0.35, ic2[1] + ir * hr * 0.35, ir * hr * 0.09, ir * hr * 0.08, rot, 10)); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fill();
      // shadow the upper lid casts on the eyeball
      path(g, up2.concat(PS(upper.map(p => [p[0], p[1] + eh * 0.35, p[2]])).reverse())); g.fillStyle = css(SK.sh, 0.4); g.fill();
      g.restore();
    }
    // upper lid line (heavier, with lashes flicking out at the outer corner) and a light lower lid line
    const lashW = lw * (fem ? 2.3 : 1.55);
    ink(g, densify(up2, false, 3), lashW, { col: css(line), t0: 0.12, t1: shut ? 0.3 : 0.05, min: 0.2, seed: 330 + sd });
    if (!shut) {
      const oc = upper[upper.length - 1];
      const flick = PS([oc, [oc[0] + sd * 0.018, oc[1] - 0.006, oc[2] - 0.01], [oc[0] + sd * (fem ? 0.04 : 0.016), oc[1] - (fem ? 0.022 : 0.006), oc[2] - 0.02]]);
      ink(g, densify(flick, false, 3), lashW * 0.8, { col: css(line), t0: 0.0, t1: 0.9, min: 0.1, seed: 331 + sd });
      ink(g, densify(lo2.slice(3), false, 3), lw * 0.75, { col: css(SK.deep), t0: 0.3, t1: 0.15, min: 0.1, seed: 332 + sd, a: 0.8 });
    }
    // brow: thick inner end over the brow ridge, peak about two thirds out, thin tail
    const bi = fv(e, 'browIn', sd), bo = fv(e, 'browOut', sd), bd = fv(e, 'browDown', sd);
    const bh = 0.031 * F.brow * (fem ? 0.72 : 1.15);
    const arch = fem ? 1 : 0.45, bc = [[sd * (0.062 - bd * 0.012), -0.088 - bi * 0.032 + bd * 0.022, 0.30], [sd * 0.13, -0.1 - arch * 0.012 - (bi * 0.6 + bo * 0.4) * 0.03 + bd * 0.012, 0.29], [sd * 0.19, -0.1 - arch * 0.018 - (bi * 0.25 + bo * 0.75) * 0.03 + bd * 0.006, 0.26], [sd * 0.262, -0.088 - arch * 0.004 - bo * 0.03, 0.2]];
    const bline = catmull(PS(bc), false, 5);
    const bw = bh * Math.hypot(hm[0], hm[1]);
    path(g, rib(bline, bw, 0.02, 0.7, s => (1 - s * 0.7) * Math.min(1, s * 8 + 0.35)));
    g.fillStyle = css(spec.browCol || spec.hair?.col || '#2a1e1a'); g.fill();
    if (bd > 0.35) seam(g, densify(PS([[sd * 0.035, -0.08, 0.31], [sd * 0.03, -0.045, 0.315]]), false, 3), lw * 0.7, css(SK.deep), 340 + sd, (bd - 0.35) * 1.2);
  }
  // ---------- nose: shadow plane on the dark side, nostrils, alar wings, tip ----------
  {
    const nl = F.noseLen, nw = F.noseW * (fem ? 0.9 : 1);
    const fillP = (pts3, col, a) => { path(g, catmull(PS(pts3), true, 4)); g.fillStyle = css(col, a); g.fill(); };
    fillP([[sh * 0.025, -0.05, 0.31], [sh * 0.05, 0.08 * nl, 0.33], [sh * 0.072 * nw, 0.175 * nl, 0.305], [sh * 0.04, 0.208 * nl, 0.35], [0, 0.19 * nl, 0.40], [sh * 0.012, 0.06 * nl, 0.355]], SK.sh, 0.45);
    fillP([[-0.045 * nw, 0.205 * nl, 0.34], [0, 0.22 * nl, 0.36], [0.045 * nw, 0.205 * nl, 0.34], [0, 0.235 * nl, 0.33]], SK.sh, 0.45); // under-nose
    for (const sd of [-1, 1]) {
      const nc = R([sd * 0.03 * nw, 0.2 * nl, 0.372]), nc2 = T2([[nc[0], nc[1]]])[0], hr = Math.hypot(hm[0], hm[1]);
      path(g, ellipsePts(nc2[0], nc2[1], 0.012 * hr * Math.max(0.3, Math.cos(yaw + sd * 0.4)), 0.0065 * hr, Math.atan2(hm[1], hm[0]) - sd * 0.35, 12)); g.fillStyle = css(SK.deep, 0.85); g.fill();
      seam(g, densify(PS([[sd * 0.045 * nw, 0.155 * nl, 0.35], [sd * 0.074 * nw, 0.18 * nl, 0.31], [sd * 0.06 * nw, 0.207 * nl, 0.33]]), false, 3), lw * 0.95, css(SK.deep), 350 + sd, 0.85);
    }
    ink(g, densify(PS([[-0.026, 0.198 * nl, 0.395], [0, 0.21 * nl, 0.405], [0.026, 0.198 * nl, 0.395]]), false, 3), lw * 0.9, { col: css(SK.deep), t0: 0.4, t1: 0.4, min: 0.1, seed: 355, a: 0.8 });
    const ys = Math.abs(yaw);
    if (ys > 0.12) { const fs = Math.sign(yaw); ink(g, densify(PS([[fs * 0.03, -0.04, 0.32], [fs * 0.03, 0.06 * nl, 0.36], [fs * 0.028, 0.15 * nl, 0.415], [fs * 0.01, 0.19 * nl, 0.42]]), false, 4), lw * 1.1, { col: css(line), t0: 0.35, t1: 0.1, min: 0.1, seed: 356, a: clamp((ys - 0.12) * 3) }); }
  }
  // ---------- mouth ----------
  {
    const sm = e.smile ?? 0, wide = e.wide ?? 0, press = e.press ?? 0, lipF = F.lips * (fem ? 1.25 : 0.85);
    const mw = 0.105 * F.mouthW * (1 + wide * (wide < 0 ? 0.42 : 0.28) + Math.max(0, sm) * 0.12) * (fem ? 0.93 : 1);
    const my = 0.31, cy = my - sm * 0.03 + open * 0.012 + Math.max(0, -sm) * 0.004, ul = 0.026 * lipF * (1 - press * 0.5), ll = 0.036 * lipF * (1 - press * 0.45);
    const mz = x => 0.35 - 2.2 * x * x;
    const pt = (x, y) => [x, y, mz(x)];
    const curve = (y0, y1, ky) => [-1, -0.6, -0.25, 0, 0.25, 0.6, 1].map(u => pt(u * mw, lerp(y0, y1, 1 - Math.abs(u) ** 1.6) + ky(u)));
    const openD = open * 0.1 * (1 + Math.max(0, -wide) * 0.4), sneer = e.sneer ?? 0;
    const upIn = curve(cy, my, u => -Math.max(0, open - 0.05) * 0.012 * (1 - u * u) - sneer * 0.01 * (1 - u * u));
    const loIn = curve(cy, my + openD, u => 0);
    const upOut = [-1, -0.55, -0.22, 0, 0.22, 0.55, 1].map(u => pt(u * mw * 0.98, lerp(cy, my - ul, Math.pow(1 - Math.abs(u), 0.6)) + (Math.abs(u) < 0.3 && Math.abs(u) > 0.1 ? -0.004 : 0) + (u === 0 ? 0.003 : 0) - sneer * 0.012 * (1 - u * u)));
    const loOut = [-1, -0.6, -0.25, 0, 0.25, 0.6, 1].map(u => pt(u * mw * 0.95, lerp(cy, my + openD + ll, Math.pow(1 - Math.abs(u), 0.5)) - (e.lipIn ?? 0) * 0.02 * (1 - u * u)));
    const lipCol = mixv(SK.base, SK.lip, fem ? 0.8 : 0.45);
    if (open > 0.03) {
      const hole = catmull(PS(upIn).concat(PS(loIn).reverse().slice(1, -1)), true, 3);
      path(g, hole); g.fillStyle = css('#3a1818'); g.fill();
      g.save(); path(g, hole); g.clip();
      if ((e.teeth ?? 0.6) > 0) { path(g, catmull(PS(upIn.map(p => [p[0] * 0.85, p[1] - 0.01, p[2]])).concat(PS(upIn.map(p => [p[0] * 0.8, p[1] + 0.03 + 0.01 * (e.teeth ?? 0.6), p[2]])).reverse()), true, 3)); g.fillStyle = '#f1ece4'; g.fill(); }
      const tc = T2([P2([0, my + openD + 0.02, 0.3])])[0], hr = Math.hypot(hm[0], hm[1]);
      path(g, ellipsePts(tc[0], tc[1], mw * hr * 0.7, 0.035 * hr, Math.atan2(hm[1], hm[0]), 16)); g.fillStyle = css('#a8505a'); g.fill();
      g.restore();
    }
    const upLip = catmull(PS(upOut).concat(PS(upIn).reverse().slice(1, -1)), true, 3);
    const loLip = catmull(PS(loIn).concat(PS(loOut).reverse().slice(1, -1)), true, 3);
    path(g, upLip); g.fillStyle = css(mixv(lipCol, SK.deep, 0.25), fem ? 0.95 : 0.55); g.fill();
    path(g, loLip); g.fillStyle = css(lipCol, fem ? 0.9 : 0.45); g.fill();
    // lower lip highlight and the shadow under it
    const lh = T2([P2([0.012, my + openD + ll * 0.45, 0.36])])[0], hr = Math.hypot(hm[0], hm[1]);
    path(g, ellipsePts(lh[0], lh[1], mw * hr * 0.28, ll * hr * 0.18, Math.atan2(hm[1], hm[0]), 12)); g.fillStyle = css('#ffffff', fem ? 0.28 : 0.15); g.fill();
    // mouth line: darker toward the corners; corners tuck in with a smile
    ink(g, densify(PS(upIn), false, 3), lw * (open > 0.03 ? 1.0 : 1.25), { col: css(line), t0: 0.25, t1: 0.25, min: 0.25, seed: 360, wf: s => 0.75 + 0.5 * Math.abs(s - 0.5) * 2 });
    if (fem) ink(g, densify(PS(upOut.slice(1, -1)), false, 3), lw * 0.6, { col: css(SK.deep), t0: 0.3, t1: 0.3, min: 0.1, seed: 361, a: 0.5 });
    for (const sd of [-1, 1]) {
      const c = upIn[sd < 0 ? 0 : upIn.length - 1];
      ink(g, densify(PS([[c[0] - sd * 0.006, c[1] + 0.004, c[2]], [c[0] + sd * 0.012, c[1] - 0.004 - sm * 0.012, c[2] - 0.01]]), false, 3), lw * 0.9, { col: css(SK.deep), t0: 0.1, t1: 0.8, min: 0.1, seed: 362 + sd, a: 0.7 });
      if (sm > 0.3 || (e.cheek ?? 0) > 0.4) seam(g, densify(PS([[sd * 0.085, 0.2, 0.3], [sd * 0.14, 0.27, 0.25], [sd * (mw + 0.03), 0.33, 0.22]]), false, 3), lw * 0.9, css(SK.deep), 365 + sd, 0.35 * clamp(Math.max(sm, e.cheek ?? 0) - 0.2));
    }
    seam(g, densify(PS([[-0.035, my + openD + ll + 0.012, 0.335], [0, my + openD + ll + 0.018, 0.34], [0.035, my + openD + ll + 0.012, 0.335]]), false, 3), lw * 1.1, css(SK.deep), 367, 0.45);
  }
  drawHairFront(g, hm, sc, spec, pose, 'front');
  ctx.headPoly = headS; ctx.R = R; ctx.P2 = P2; ctx.T2 = T2; ctx.jawDrop = jawDrop; ctx.jw = jw;
  return ctx;
}
