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
  const yaw = pose.turn ?? 0, nod = pose.nod ?? 0, kw = pose.headW ?? 1;   // headW < 1: a narrower head (skull, face, hair together)
  if (kw === 1) return p => v3.ry(v3.rx(p, nod), yaw);
  return p => { const r = v3.ry(v3.rx([p[0] * kw, p[1], p[2]], nod), yaw); return r; };
}
function drawHead(g, hm, sc, spec, pose, ctx = {}) {
  if (pose.headW == null && spec.face?.headW) pose = { ...pose, headW: spec.face.headW };
  const F = { jaw: 1, chin: 1, cheek: 1, ear: 0.9, eyeSize: 1, eyeH: 1, lid: 1, eyeTilt: 0.012, noseLen: 1, noseW: 1, lips: 1, brow: 1, mouthW: 1, angular: spec.sex === 'f' ? 0 : 0.35, ...(spec.face || {}) };
  const fem = spec.sex === 'f', SK = spec.skin || SKIN.light, L = pose.L || { lx: -0.6, ly: -0.8 };
  const e = pose.viseme ? faceWithMouth(pose.expr, pose.viseme, pose.visemeK ?? 1) : { ...faceOf(pose.expr) };
  const R = headProjector(pose), yaw = pose.turn ?? 0;
  const T2 = pts => xf(pts, hm);
  const P2 = p3 => { const r = R(p3); return [r[0], r[1]]; };
  const PS = pts => T2(pts.map(P2));
  const lw = Math.max(1.1, 0.0115 * sc), line = SK.line;
  const hr = Math.hypot(hm[0], hm[1]), hrot = Math.atan2(hm[1], hm[0]), l3 = light3(L), LK = RIG_LOOK;
  const front = clamp((l3[2] + 0.35) / 1.2);           // 1 = light in front of the face, 0 = light behind it
  const spot = (p3, rx, ry, col, a, gg = g) => { const c = T2([P2(p3)])[0]; softSpot(gg, c[0], c[1], rx * hr, ry * hr, hrot, col, a); };
  const open = clamp(e.open ?? 0, 0, 1), jawDrop = open * 0.1;
  const jw = 0.285 * F.jaw * (fem ? 0.92 : 1.0), chinW = 0.085 * F.chin * (fem ? 0.82 : 1.06);
  // ---------- head silhouette: skull ball + cheekbones + jaw + chin, projected, then hulled ----------
  const C = R([0, -0.115, -0.04]), rC = 0.388;
  const sil = [];
  const kwH = pose.headW ?? 1;
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; sil.push([C[0] + Math.cos(a) * rC * kwH, C[1] + Math.sin(a) * rC]); }
  const face3 = [];
  for (const sd of [-1, 1]) {
    // angular (0..1): a squarer gonial angle set lower, a hollow under the cheekbone, a broader, flatter chin
    const an = F.angular;
    face3.push([sd * 0.36, -0.16, 0.07], [sd * 0.352 * F.cheek * (1 + 0.015 * an), 0.04, 0.12], [sd * 0.33 * F.cheek * (1 - 0.08 * an), 0.15, 0.05], [sd * jw * (1 + 0.03 * an), 0.29 + 0.035 * an + jawDrop * 0.4, -0.05],
      [sd * (jw * (0.74 - 0.1 * an)), 0.415 + 0.02 * an + jawDrop * 0.85, 0.12], [sd * chinW * (1 + 0.06 * an), 0.488 + jawDrop, 0.245]);
  }
  face3.push([0, 0.505 + jawDrop, 0.265]);
  // front contour points: they become the silhouette on the side the face turns toward (brow, cheek, mouth, chin)
  for (const sd of [-1, 1]) face3.push([sd * 0.25, -0.09, 0.27], [sd * 0.26, 0.12, 0.24], [sd * 0.2, 0.3 + jawDrop * 0.5, 0.24], [sd * 0.13, 0.44 + jawDrop, 0.235]);
  for (const p of face3) sil.push(P2(p));
  const headPoly = catmull(hull2(sil), true, 3);
  const headS = T2(headPoly);
  // ---------- ears (drawn after the head so the near ear's front edge reads against the cheek) ----------
  // the ear: helix rim, the antihelix's Y, the deep concha bowl, tragus and lobe; set at an angle off the skull (it stands out
  // behind the jaw), from the brow line to the base of the nose
  let ear = sd => [[sd * 0.355, -0.075, 0.0], [sd * 0.39, -0.105, -0.045], [sd * 0.415, -0.075, -0.115], [sd * 0.425, 0.03, -0.14], [sd * 0.412, 0.13, -0.115], [sd * 0.4, 0.2, -0.07], [sd * 0.375, 0.225, -0.03], [sd * 0.357, 0.19, 0.0], [sd * 0.36, 0.12, 0.01], [sd * 0.35, 0.04, 0.02]];
  if ((F.ear ?? 1) !== 1) { const e0 = ear; ear = sd => e0(sd).map(p => [sd * (0.355 + (Math.abs(p[0]) - 0.355) * F.ear), 0.075 + (p[1] - 0.075) * F.ear, p[2] * F.ear]); }  // face.ear scales the ear about its root
  const earOn = sd => R([sd, 0, -0.2])[2];   // > -0.35: the ear is on the near side and is drawn over the head
  const drawEar = sd => {
    // one cel whose ink runs only round the helix (top, back, lobe): the front edge, where the ear grows out of the head,
    // has no outline and fades into the cheek's tone, so the ear joins the head instead of sitting on it
    const E = ear(sd), pts = catmull(PS(E), true, 4), eb = mixv(SK.base, SK.sh, 0.3);
    celGroup(g, [pts], { base: eb, sh: SK.sh, sw: 0.012 * sc, L, line, lw: lw * 0.6, seed: 300 + sd, soft: 0, inkOpen: catmull(PS(E.slice(0, 8)), false, 4), after: gg => {
      const f0 = T2([P2([sd * 0.35, 0.07, 0.02])])[0], f1 = T2([P2([sd * 0.39, 0.07, -0.06])])[0], gr = gg.createLinearGradient(f0[0], f0[1], f1[0], f1[1]);
      gr.addColorStop(0, css(mixv(SK.base, SK.sh, 0.4), 0.9)); gr.addColorStop(1, css(eb, 0)); gg.fillStyle = gr; gg.fillRect(Math.min(f0[0], f1[0]) - sc, f0[1] - sc, Math.abs(f1[0] - f0[0]) + 2 * sc, 2 * sc);
    } });
    const k = clamp((earOn(sd) + 0.2) * 1.4);
    if (k > 0.05) {
      g.save(); path(g, pts); g.clip();
      spot([sd * 0.41, 0.03, -0.1], 0.04, 0.09, mixv(SK.blush, '#d03a2a', 0.3), 0.3 * k);                  // thin cartilage glows red
      // concha bowl (deep), the cymba above it, the helix fold along the rim
      path(g, catmull(PS([[sd * 0.362, 0.01, -0.015], [sd * 0.383, -0.012, -0.05], [sd * 0.398, 0.05, -0.075], [sd * 0.392, 0.125, -0.06], [sd * 0.372, 0.14, -0.025], [sd * 0.363, 0.09, -0.005]]), true, 4)); g.fillStyle = css(SK.deep, 0.62 * k); g.fill();
      path(g, catmull(PS([[sd * 0.375, -0.04, -0.03], [sd * 0.395, -0.055, -0.07], [sd * 0.405, -0.02, -0.09], [sd * 0.39, -0.005, -0.06]]), true, 3)); g.fillStyle = css(SK.sh, 0.7 * k); g.fill();
      seam(g, densify(PS([[sd * 0.37, -0.07, -0.02], [sd * 0.405, -0.085, -0.075], [sd * 0.425, -0.03, -0.115], [sd * 0.428, 0.07, -0.12], [sd * 0.41, 0.15, -0.09], [sd * 0.39, 0.19, -0.055]]), false, 3), lw * 0.8, css(SK.deep), 301, 0.75 * k);
      seam(g, densify(PS([[sd * 0.385, 0.155, -0.055], [sd * 0.402, 0.07, -0.088], [sd * 0.398, -0.01, -0.085], [sd * 0.383, -0.05, -0.05]]), false, 3), lw * 0.7, css(SK.deep), 302, 0.55 * k); // antihelix
      spot([sd * 0.405, 0.02, -0.1], 0.012, 0.05, SK.rim, 0.5 * k);                                           // light on the antihelix ridge
      g.restore();
      // tragus: the small flap in front of the bowl
      path(g, catmull(PS([[sd * 0.352, 0.06, 0.02], [sd * 0.365, 0.07, 0.005], [sd * 0.366, 0.11, 0.004], [sd * 0.354, 0.115, 0.02]]), true, 3)); g.fillStyle = css(SK.base, k); g.fill();
      seam(g, densify(PS([[sd * 0.366, 0.065, 0.004], [sd * 0.368, 0.11, 0.002]]), false, 3), lw * 0.6, css(SK.deep), 303, 0.6 * k);
    }
  };
  for (const sd of [-1, 1]) if (earOn(sd) <= -0.35) drawEar(sd);
  drawHairFront(g, hm, sc, spec, pose, 'behind');
  // ---------- the face cel ----------
  const sh = L.lx > 0 ? -1 : 1;                       // side of the face away from the light (head x sign)
  celGroup(g, [headS], { base: SK.base, sh: SK.sh, sw: 0.045 * sc, rim: SK.rim, rw: 0.012 * sc, L, line, lw: lw * 0.75, seed: 310, soft: 0, after: gg => {
    // soft sphere over the cel: the lit pole of the skull ball, a warm subsurface band where light turns to shadow
    // (skin scatters red light into the terminator), then the shadow deepening toward the far edge
    if (LK.soft > 0 || LK.sss > 0) {
      const cs = T2([[C[0], C[1] + 0.1]])[0], R0 = 0.5 * hr, lp = [cs[0] + l3[0] * R0 * 0.6, cs[1] + l3[1] * R0 * 0.6];
      const gr = gg.createRadialGradient(lp[0], lp[1], R0 * 0.04, cs[0], cs[1], R0 * 1.12), ss = mixv(SK.blush, '#c8322a', 0.3);
      gr.addColorStop(0, css(SK.rim, 0.2 * LK.soft * front)); gr.addColorStop(0.38, css(SK.base, 0));
      gr.addColorStop(0.6, css(ss, 0.13 * LK.sss)); gr.addColorStop(0.8, css(SK.sh, 0.3 * LK.soft));
      gr.addColorStop(1, css(SK.deep, 0.5 * LK.soft));
      gg.fillStyle = gr; gg.fillRect(cs[0] - R0 * 1.4, cs[1] - R0 * 1.4, R0 * 2.8, R0 * 2.8);
      if (front < 1) { path(gg, headS); gg.fillStyle = css(mixv(SK.sh, SK.deep, 0.3), 0.42 * (1 - front) * LK.soft); gg.fill(); } // back light: the face sits in its own shadow
    }
    // ambient occlusion: under the hairline, beside the bridge of the nose, under the eyes, in the smile folds
    if (LK.ao > 0) {
      if (!['bald', 'buzz'].includes(spec.hair?.style)) spot([0, -0.325, 0.29], 0.3, 0.055, SK.deep, 0.22 * LK.ao, gg);
      for (const sd of [-1, 1]) {
        spot([sd * 0.075, -0.035, 0.31], 0.045, 0.06, SK.deep, 0.2 * LK.ao, gg);
        spot([sd * 0.15, 0.06, 0.28], 0.075, 0.03, SK.sh, 0.16 * LK.ao, gg);
        spot([sd * 0.1, 0.265, 0.3], 0.03, 0.05, SK.deep, 0.14 * LK.ao, gg);
      }
    }
    const fillP = (pts3, col, a) => { path(gg, catmull(PS(pts3), true, 4)); gg.fillStyle = css(col, a); gg.fill(); };
    // cheekbone plane in shadow on the dark side, and a soft socket shadow above each eye
    fillP([[sh * 0.335, 0.05, 0.11], [sh * 0.31, 0.15, 0.08], [sh * 0.21, 0.235, 0.21], [sh * 0.27, 0.13, 0.17]], SK.sh, LK.soft > 0 ? 0.16 : 0.35);
    if (LK.soft > 0) spot([sh * 0.27, 0.14, 0.17], 0.08, 0.045, SK.sh, 0.3 * LK.soft, gg); // hollow under the cheekbone
    for (const sd of [-1, 1]) fillP([[sd * 0.07, -0.06, 0.30], [sd * 0.16, -0.075, 0.285], [sd * 0.25, -0.05, 0.24], [sd * 0.2, -0.035, 0.27], [sd * 0.1, -0.035, 0.29]], SK.sh, 0.32);
    // blush, a little more with a smile
    const bl = (fem ? 0.22 : 0.08) + 0.15 * (e.cheek ?? 0);
    for (const sd of [-1, 1]) { const c = T2([P2([sd * 0.21, 0.12 - (e.cheek ?? 0) * 0.015, 0.26])])[0]; const r = 0.07 * sc; const gr = gg.createRadialGradient(c[0], c[1], 0, c[0], c[1], r); gr.addColorStop(0, css(SK.blush, bl)); gr.addColorStop(1, css(SK.blush, 0)); gg.fillStyle = gr; gg.fillRect(c[0] - r, c[1] - r, r * 2, r * 2); }
    // stubble / jaw shadow for men
    if (!fem && (spec.face?.stubble ?? 0.12) > 0) fillP([[-jw * 0.95, 0.27, 0.0], [-0.16, 0.36, 0.22], [0, 0.40 + jawDrop, 0.3], [0.16, 0.36, 0.22], [jw * 0.95, 0.27, 0.0], [jw * 0.75, 0.43 + jawDrop, 0.1], [0, 0.51 + jawDrop, 0.27], [-jw * 0.75, 0.43 + jawDrop, 0.1]], '#4a3a40', spec.face?.stubble ?? 0.12);
    // angular faces: the plane under the cheekbone and the jaw's underside turn away from the light as soft bands
    if (F.angular > 0.3 && LK.soft > 0) for (const sd of [-1, 1]) {
      const away = sd === sh ? 1 : 0.45, a = 0.3 * F.angular * away * LK.soft;
      fillP([[sd * 0.30 * F.cheek, 0.12, 0.08], [sd * 0.25, 0.2, 0.2], [sd * jw * 0.8, 0.36, 0.08], [sd * jw * 0.98, 0.31, -0.04]], SK.sh, a * 0.7);
      fillP([[sd * jw * 1.0, 0.31, -0.05], [sd * jw * 0.66, 0.43 + jawDrop, 0.12], [sd * chinW, 0.485 + jawDrop, 0.24], [sd * chinW * 0.8, 0.455 + jawDrop, 0.25], [sd * jw * 0.62, 0.4 + jawDrop, 0.14], [sd * jw * 0.9, 0.3, 0.0]], SK.deep, a * 0.8);
    }
    // under-lip and chin shading
    fillP([[-0.06, 0.37 + jawDrop, 0.33], [0, 0.385 + jawDrop, 0.345], [0.06, 0.37 + jawDrop, 0.33], [0.04, 0.40 + jawDrop, 0.33], [-0.04, 0.40 + jawDrop, 0.33]], SK.sh, 0.5);
  } });
  drawHairCap(g, hm, sc, spec, pose);
  const longHair = ['long', 'bob'].includes(spec.hair?.style);
  for (const sd of [-1, 1]) if (earOn(sd) > -0.35 && !ctx.hideEars && !longHair) drawEar(sd);
  // ---------- eyes ----------
  const eyes = [];
  for (const sd of [-1, 1]) {
    const inner = 0.074, ew = 0.152 * F.eyeSize, eh = (fem ? 0.046 : 0.037) * F.eyeSize * F.eyeH;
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
      if (LK.eyes > 0) { // the eyeball is a ball: it greys toward the corners; pink caruncle in the inner corner
        const ec = T2([P2(at(0.5, -eh * 0.2))])[0], ewp = E3.ew * hr;
        const sg = g.createRadialGradient(ec[0], ec[1], ewp * 0.12, ec[0], ec[1], ewp * 0.62);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.55, css('#c4b4b0', 0.22 * LK.eyes)); sg.addColorStop(1, css(SK.sh, 0.75 * LK.eyes));
        g.fillStyle = sg; g.fillRect(ec[0] - ewp, ec[1] - ewp, ewp * 2, ewp * 2);
        spot(at(0.02, 0.002), 0.02, 0.014, '#d0807c', 0.9 * LK.eyes);
      }
      // iris and pupil, foreshortened with the eye's own turn
      const look = pose.look || e.look || [0, 0];
      const ic = R([sd * (E3.inner + E3.ew * 0.5) + look[0] * 0.038, -0.006 + look[1] * 0.022, 0.27]);
      const fx = Math.max(0.25, Math.cos(yaw + sd * 0.3 + look[0] * 0.3)), ir = 0.037 * F.eyeSize;
      const ic2 = T2([[ic[0], ic[1]]])[0], rot = hrot;
      const iris = ellipsePts(ic2[0], ic2[1], ir * fx * hr, ir * hr, rot, 24);
      const eyeC = spec.eyes || '#5a3b28', R1 = ir * hr;
      if (LK.eyes > 0) { // limbal ring, radial fibres, a lighter collarette; lit from below, opposite the catchlight
        g.save(); g.translate(ic2[0], ic2[1]); g.rotate(rot); g.scale(fx, 1);
        const ig = g.createRadialGradient(-l3[0] * R1 * 0.2, -l3[1] * R1 * 0.3, R1 * 0.1, 0, 0, R1);
        ig.addColorStop(0, css(mixv(eyeC, '#e8c890', 0.45))); ig.addColorStop(0.42, css(mixv(eyeC, '#e8c890', 0.12)));
        ig.addColorStop(0.8, css(eyeC)); ig.addColorStop(1, css(mixv(eyeC, '#000000', 0.72)));
        g.beginPath(); g.arc(0, 0, R1, 0, TAU); g.fillStyle = ig; g.fill();
        if (R1 > 6) for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + hash(i, sd + 3) * 0.25, r0 = R1 * (0.42 + 0.06 * hash(i, 9)), r1 = R1 * (0.7 + 0.2 * hash(i, 11));
          g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a + 0.05) * r1, Math.sin(a + 0.05) * r1);
          g.strokeStyle = css(i % 2 ? mixv(eyeC, '#fff2d8', 0.45) : mixv(eyeC, '#000000', 0.45), 0.35 * LK.eyes); g.lineWidth = Math.max(0.5, R1 * 0.045); g.stroke(); }
        g.restore();
      } else { path(g, iris); g.fillStyle = css(eyeC); g.fill(); }
      path(g, ellipsePts(ic2[0], ic2[1] - ir * hr * 0.25, ir * fx * hr, ir * hr * 0.75, rot, 24)); g.fillStyle = css(mixv(spec.eyes || '#5a3b28', '#000000', 0.35), 0.55); g.fill();
      path(g, iris); g.strokeStyle = css(mixv(spec.eyes || '#5a3b28', '#000000', 0.5)); g.lineWidth = Math.max(0.8, ir * hr * 0.12); g.stroke();
      path(g, ellipsePts(ic2[0], ic2[1], ir * fx * hr * 0.42, ir * hr * 0.42, rot, 18)); g.fillStyle = '#120a08'; g.fill();
      // catchlights sit toward the light (same spot in both eyes), the small one opposite
      const cl = LK.eyes > 0 ? [l3[0] * 0.55, l3[1] * 0.5] : [0.32, -0.38], ca = LK.eyes > 0 ? 0.55 + 0.4 * front : 0.92;
      path(g, ellipsePts(ic2[0] + R1 * cl[0], ic2[1] + R1 * cl[1], R1 * 0.2, R1 * 0.17, rot, 12)); g.fillStyle = `rgba(255,255,255,${ca})`; g.fill();
      path(g, ellipsePts(ic2[0] - R1 * cl[0] * 1.1, ic2[1] - R1 * cl[1] * 0.9, R1 * 0.09, R1 * 0.08, rot, 10)); g.fillStyle = `rgba(255,255,255,${ca * 0.6})`; g.fill();
      // shadow the upper lid casts on the eyeball
      path(g, up2.concat(PS(upper.map(p => [p[0], p[1] + eh * 0.35, p[2]])).reverse())); g.fillStyle = css(SK.sh, 0.4); g.fill();
      g.restore();
    }
    // upper lid line (heavier, with lashes flicking out at the outer corner) and a light lower lid line
    const lashW = lw * (fem ? 2.3 : 1.55) * F.lid;
    ink(g, densify(up2, false, 3), lashW, { col: css(line), t0: 0.12, t1: shut ? 0.3 : 0.05, min: 0.2, seed: 330 + sd });
    if (!shut) {
      const oc = upper[upper.length - 1];
      const flick = PS([oc, [oc[0] + sd * 0.018, oc[1] - 0.006, oc[2] - 0.01], [oc[0] + sd * (fem ? 0.04 : 0.016), oc[1] - (fem ? 0.022 : 0.006), oc[2] - 0.02]]);
      ink(g, densify(flick, false, 3), lashW * 0.8, { col: css(line), t0: 0.0, t1: 0.9, min: 0.1, seed: 331 + sd });
      ink(g, densify(lo2.slice(3), false, 3), lw * 0.75, { col: css(SK.deep), t0: 0.3, t1: 0.15, min: 0.1, seed: 332 + sd, a: 0.8 });
      if (LK.lashes > 0 && hr > 120) { // separate lashes on the outer half of the upper lid, curling out and up; a few short lower ones
        const nL = fem ? 7 : 4, len = (fem ? 0.026 : 0.012) * F.eyeSize;
        for (let i = 0; i < nL; i++) { const u = 0.5 + 0.5 * i / (nL - 1), b = upper[Math.round(u * 12)], k = 0.5 + 0.5 * u;
          ink(g, densify(PS([b, [b[0] + sd * len * 0.35 * k, b[1] - len * 0.6 * k, b[2] - 0.004], [b[0] + sd * len * 0.85 * k, b[1] - len * 0.75 * k, b[2] - 0.01]]), false, 2), lashW * 0.42 * LK.lashes, { col: css(line), t0: 0, t1: 0.9, min: 0.08, seed: 335 + i + sd * 9 }); }
        if (fem) for (let i = 0; i < 4; i++) { const u = 0.6 + 0.12 * i, b = lower[Math.round(u * 12)];
          ink(g, densify(PS([b, [b[0] + sd * 0.004, b[1] + 0.009, b[2]]]), false, 2), lashW * 0.25 * LK.lashes, { col: css(line), t0: 0, t1: 0.9, min: 0.1, seed: 345 + i + sd * 9, a: 0.5 }); }
      }
      if (LK.ao > 0) spot(at(0.55, eh * 1.3 + 0.022), 0.065, 0.02, SK.sh, 0.16 * LK.ao);   // the soft fold under the eye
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
      const nc = R([sd * 0.03 * nw, 0.2 * nl, 0.372]), nc2 = T2([[nc[0], nc[1]]])[0];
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
      const tc = T2([P2([0, my + openD + 0.02, 0.3])])[0];
      path(g, ellipsePts(tc[0], tc[1], mw * hr * 0.7, 0.035 * hr, Math.atan2(hm[1], hm[0]), 16)); g.fillStyle = css('#a8505a'); g.fill();
      g.restore();
    }
    const upLip = catmull(PS(upOut).concat(PS(upIn).reverse().slice(1, -1)), true, 3);
    const loLip = catmull(PS(loIn).concat(PS(loOut).reverse().slice(1, -1)), true, 3);
    path(g, upLip); g.fillStyle = css(mixv(lipCol, SK.deep, 0.25), fem ? 0.95 : 0.55); g.fill();
    path(g, loLip); g.fillStyle = css(lipCol, fem ? 0.9 : 0.45); g.fill();
    if (LK.soft > 0) { g.save(); path(g, loLip); g.clip(); spot([0, my + openD + ll * 0.5, 0.36], mw * 0.9, ll * 0.7, mixv(lipCol, '#ffffff', 0.2), 0.3 * LK.soft); g.restore(); }
    // lower lip highlight (it moves with the light) and the shadow under it
    const lh = T2([P2([0.012 + (LK.spec > 0 ? l3[0] * 0.03 : 0), my + openD + ll * 0.45, 0.36])])[0];
    path(g, ellipsePts(lh[0], lh[1], mw * hr * 0.28, ll * hr * 0.18, hrot, 12)); g.fillStyle = css('#ffffff', (fem ? 0.28 : 0.15) * (LK.spec > 0 ? 0.5 + 0.6 * front : 1)); g.fill();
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
  // specular sheen: Blinn-Phong on a few head-space normals (forehead, bridge and tip of the nose, cheekbones, chin)
  if (LK.spec > 0) {
    const nl = F.noseLen, sheen = [[[0, -0.24, 0.31], [0, -0.45, 0.9], 0.09, 0.05, 0.45], [[0, 0.07 * nl, 0.37], [0, -0.1, 1], 0.018, 0.07, 0.5],
      [[0.004, 0.182 * nl, 0.41], [0, 0.2, 1], 0.024, 0.018, 0.9], [[0, 0.46 + jawDrop, 0.27], [0, 0.55, 0.83], 0.04, 0.02, 0.3]];
    for (const sd of [-1, 1]) sheen.push([[sd * 0.215, 0.06, 0.26], [sd * 0.55, -0.15, 0.82], 0.055, 0.03, 0.4]);
    for (const [p, n, rx, ry, w] of sheen) spot(p, rx, ry, '#fff4e6', specAt(R(n), L, 20) * w * LK.spec * (fem ? 0.8 : 1));
  }
  drawHairFront(g, hm, sc, spec, pose, 'front');
  ctx.headPoly = headS; ctx.R = R; ctx.P2 = P2; ctx.T2 = T2; ctx.jawDrop = jawDrop; ctx.jw = jw;
  return ctx;
}
