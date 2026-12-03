// ================= HAND: 5 fingers, 3 bones each (thumb: metacarpal + 2), built in 3D and projected =================
// Hand space (units of one head): origin at the wrist crease, +y runs to the fingertips, +x is the thumb side, +z is the back
// of the hand (dorsal). Proportions: hand = 0.75 head long, palm ~ 0.43, middle finger the longest, index tip reaching
// the middle finger's nail, ring ~ index, pinky tip at the ring finger's last crease; knuckles sit on an arc.
const HAND = {
  fingers: [ // knuckle position [x, y], length, base half-width, fan angle at spread = 1
    // v0.2: an adult palm is ~0.37 head wide and the fingers sit side by side (they touch), so knuckles are spaced by
    // about one finger width; the old hand was 25% too narrow, which left gaps and read as carved
    { k: [0.130, 0.430], len: 0.312, w: 0.046, fan: -0.18 },  // index
    { k: [0.044, 0.456], len: 0.345, w: 0.048, fan: -0.04 },  // middle
    { k: [-0.044, 0.446], len: 0.326, w: 0.045, fan: 0.11 },  // ring
    { k: [-0.128, 0.410], len: 0.262, w: 0.039, fan: 0.27 },  // pinky
  ],
  seg: [0.46, 0.30, 0.24],   // phalanx share of each finger
  thumb: { cmc: [0.115, 0.075, -0.025], len: [0.17, 0.13, 0.11], w: 0.053 },
  palm: [[-0.14, 0.0], [0.13, 0.0], [0.178, 0.12], [0.18, 0.25], [0.157, 0.415], [0.1, 0.452], [0.045, 0.467], [-0.045, 0.457], [-0.11, 0.437], [-0.162, 0.385], [-0.183, 0.225], [-0.168, 0.07]],
};
// Named hand poses. curl: one number per finger [index, middle, ring, pinky] (0 straight .. 1 full fist) or [mcp, pip, dip] per finger.
// spread 0..1 fans the fingers. thumb: { opp 0 (flat, beside the index) .. 1.2 (across the palm), curl 0..1, out 0..1 (abducted) }.
const HAND_POSES = {
  relax: { curl: [0.14, 0.19, 0.23, 0.28], spread: 0.06, thumb: { opp: 0.42, curl: 0.18, out: 0.15 } },
  open:  { curl: [0.04, 0.03, 0.05, 0.08], spread: 0.75, thumb: { opp: 0.15, curl: 0.05, out: 0.9 } },
  flat:  { curl: [0.03, 0.02, 0.03, 0.05], spread: 0.12, thumb: { opp: 0.25, curl: 0.05, out: 0.35 } },
  fist:  { curl: [1, 1, 1, 1], spread: 0, thumb: { opp: 1.0, curl: 1, out: 0.25 } },
  point: { curl: [0.02, 1, 1, 1], spread: 0.05, thumb: { opp: 0.9, curl: 0.85, out: 0.25 } },
  grip:  { curl: [0.62, 0.66, 0.68, 0.70], spread: 0.05, thumb: { opp: 1.0, curl: 0.3, out: 0.3 } },
  claw:  { curl: [[0.15, 1.1, 0.9], [0.12, 1.15, 0.95], [0.12, 1.15, 0.95], [0.15, 1.1, 0.9]], spread: 0.6, thumb: { opp: 0.6, curl: 0.55, out: 0.7 } },
  pinch: { curl: [0.55, 0.25, 0.28, 0.32], spread: 0.3, thumb: { opp: 0.95, curl: 0.45, out: 0.35 } },
  press: { curl: [0.12, 0.10, 0.12, 0.16], spread: 0.18, thumb: { opp: 0.35, curl: 0.1, out: 0.45 } },
  tense: { curl: [0.45, 0.55, 0.6, 0.65], spread: 0.25, thumb: { opp: 0.8, curl: 0.5, out: 0.3 } },
};
function handPose(h) {
  const base = typeof h === 'string' ? HAND_POSES[h] : (h && h.pose ? HAND_POSES[h.pose] : HAND_POSES.relax);
  const o = { ...HAND_POSES.relax, ...base, ...(typeof h === 'object' ? h : {}) };
  o.thumb = { ...HAND_POSES.relax.thumb, ...(base.thumb || {}), ...((typeof h === 'object' && h.thumb) || {}) };
  return o;
}
// joint angles for one finger from a curl value
function fingerAngles(c) { return Array.isArray(c) ? c : [c * 1.45, c * 1.8, c * 1.0]; }

// drawHand(g, wrist(screen px), dir (screen angle the hand points along, usually the forearm's), sc (px per head), o)
// o: { pose: 'relax'|..., side: +1/-1 (which screen-x side the thumb sits on when the back of the hand faces the viewer),
//      roll: rotation about the hand's long axis (0 = back of hand to viewer, PI = palm), flex (+ bends toward the palm),
//      dev (side bend), skin: { base, sh, deep, rim, nail, line }, glove: color or null, L, lw, seed }
function drawHand(g, wrist, dir, sc, o = {}) {
  const hp = handPose(o), side = o.side ?? 1, roll = o.roll ?? 0, flex = o.flex ?? 0, dev = o.dev ?? 0;
  const SK0 = o.skin || SKIN.light, glove = o.glove, SK = glove ? { ...SK0, line: css(mixv(glove, '#000000', 0.6)) } : SK0, L = o.L || { lx: -0.6, ly: -0.8 }, lw = o.lw ?? 2;
  const ca = Math.cos(dir - Math.PI / 2), sa = Math.sin(dir - Math.PI / 2);
  // hand space -> screen: mirror thumb side, wrist flex/deviation, roll about the long axis, then align +y with `dir`
  const X = p => { let q = [p[0] * side, p[1], p[2]]; q = v3.rx(q, -flex); q = v3.rz(q, dev * side); q = v3.ry(q, roll); return q; };
  const S = q => [wrist[0] + (q[0] * ca - q[1] * sa) * sc, wrist[1] + (q[0] * sa + q[1] * ca) * sc];
  const dorsal = X([0, 0, 1]);              // + z: we see the back of the hand
  const base = glove || SK.base, shade = glove ? mixv(glove, '#000000', 0.35) : SK.sh, rim = glove ? mixv(glove, '#c8d0ff', 0.55) : SK.rim;
  const parts = [];                          // { z, draw }
  // ---- palm: hull of the palm outline at the back and front faces, so it keeps its thickness edge-on ----
  const palm3 = [];
  for (const [x, y] of HAND.palm) { palm3.push(X([x, y, 0.042])); palm3.push(X([x, y, -0.045])); }
  const palmPoly = catmull(hull2(palm3.map(S)), true, 3);
  parts.push({ z: 0, draw: () => {
    const fcaps = merge ? FG.flatMap(F => F.J3.slice(0, -1).map((p0, i) => capsule(S(p0), S(F.J3[i + 1]), F.widths[i] * 2 * sc, F.widths[i + 1] * 2 * sc, 0, 6))) : [];
    celGroup(g, [palmPoly, ...thenar, ...fcaps], { base, sh: shade, sw: (merge ? 0.022 : 0.035) * sc, rim, rw: 0.012 * sc, rimA: 0.8, L, line: SK.line, lw, seed: (o.seed ?? 1) + 50, after: gg => {
      if (merge) for (const F of FG) {   // the fingers inside one silhouette: fine lines along each finger's sides, creases, a lit middle knuckle
        const sc2 = F.J3.map(S);
        for (const sgn of [-1, 1]) {
          const edge = sc2.map((q, i) => { const a = sc2[Math.max(0, i - 1)], b = sc2[Math.min(sc2.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [q[0] - dy / l * F.widths[i] * sc * sgn * 0.98, q[1] + dx / l * F.widths[i] * sc * sgn * 0.98]; });
          ink(gg, densify(edge.slice(0, -1).concat([[lerp(edge[edge.length - 2][0], sc2[sc2.length - 1][0], 0.6), lerp(edge[edge.length - 2][1], sc2[sc2.length - 1][1], 0.6)]]), false, 3), lw * 0.55, { col: css(SK.line), a: 0.55, t0: 0.35, t1: 0.25, min: 0.05, seed: F.seed + (sgn > 0 ? 1 : 2) });
        }
        for (let i = 1; i < sc2.length - 1; i++) { const a = sc2[i], pv = sc2[i - 1], dx = a[0] - pv[0], dy = a[1] - pv[1], l = Math.hypot(dx, dy) || 1; if (l < F.widths[i] * sc * 0.9) continue;
          const nx = -dy / l, ny = dx / l, w = F.widths[i] * sc * 0.55;
          seam(gg, densify([[a[0] - nx * w, a[1] - ny * w], [a[0] + dx / l * w * 0.15, a[1] + dy / l * w * 0.15], [a[0] + nx * w, a[1] + ny * w]], false, 3), 0.005 * sc, css(glove ? mixv(glove, '#000000', 0.4) : SK.deep), F.seed + i, 0.3);
          if (i === 1 && RIG_LOOK.soft > 0) softSpot(gg, a[0], a[1], F.widths[i] * sc * 0.9, F.widths[i] * sc * 0.6, Math.atan2(dy, dx), rim, 0.25); }
      }
      const tq = (pts, w, a = 0.55, col = SK.deep) => seam(gg, densify(pts.map(p => S(X(p))), false, 4), w, css(col), 9, a);
      if (dorsal[2] < -0.25 && !glove) {      // palm toward us: thenar (life) line, heart line, finger-base creases
        const k = clamp((-dorsal[2] - 0.25) * 2);
        tq([[0.13, 0.36, -0.046], [0.07, 0.25, -0.05], [0.04, 0.13, -0.05], [0.05, 0.04, -0.046]], 0.010 * sc, 0.5 * k);
        tq([[-0.15, 0.32, -0.046], [-0.05, 0.31, -0.05], [0.07, 0.35, -0.05]], 0.008 * sc, 0.4 * k);
        tq([[-0.13, 0.25, -0.046], [-0.02, 0.24, -0.05], [0.09, 0.30, -0.05]], 0.007 * sc, 0.3 * k);
      }
      if (dorsal[2] > 0.25) {                  // back of hand: knuckle domes catching the light, faint tendons between them
        const k = clamp((dorsal[2] - 0.25) * 1.5), hiC = glove ? mixv(glove, '#c8d0ff', 0.45) : SK.rim, l3 = light3(L);
        for (const f of HAND.fingers) {
          const c = S(X([f.k[0], f.k[1] - 0.025, 0.05])); softSpot(gg, c[0] + l3[0] * f.w * sc * 0.4, c[1] + l3[1] * f.w * sc * 0.4, f.w * 1.1 * sc, f.w * 0.8 * sc, 0, hiC, 0.45 * k);
          softSpot(gg, c[0] - l3[0] * f.w * sc * 0.9, c[1] - l3[1] * f.w * sc * 0.9, f.w * 0.9 * sc, f.w * 0.6 * sc, 0, shade, 0.35 * k);
          tq([[f.k[0] * 0.55, 0.16, 0.045], [f.k[0] * 0.92, f.k[1] - 0.09, 0.046]], 0.005 * sc, k * (glove ? 0.35 : 0.15), glove ? mixv(glove, '#ffffff', 0.2) : SK.sh);
        }
      }
    } });
  } });
  // ---- fingers ----
  const fingerParts = (joints, widths, seed, nailOn) => {
    const caps = [];
    for (let i = 0; i < joints.length - 1; i++) {
      const a = S(joints[i]), b = S(joints[i + 1]);
      caps.push(capsule(a, b, widths[i] * 2 * sc, widths[i + 1] * 2 * sc, 0, 6));
    }
    return caps;
  };
  const curls = HAND.fingers.map((f, fi) => { const c = Array.isArray(hp.curl) ? hp.curl[fi] : hp.curl; return Array.isArray(c) ? (c[0] + c[1] + c[2]) / 3.5 : c; });
  const merge = Math.max(...curls) < 0.62;   // open-ish hands: palm + fingers as ONE silhouette with fine lines between the fingers
  const FG = [];
  HAND.fingers.forEach((f, fi) => {
    const ang = fingerAngles(Array.isArray(hp.curl) ? hp.curl[fi] : hp.curl);
    const fan = f.fan * (0.35 + hp.spread);
    let d0 = [-Math.sin(fan), Math.cos(fan), 0], p = [f.k[0], f.k[1], 0], cum = 0;   // fan: index toward the thumb side, pinky away (the old sign closed a spread hand into a cone)
    const J3 = [X(p)], widths = [f.w], normals = [];
    HAND.seg.forEach((s, si) => {
      cum += ang[si];
      const d = [d0[0] * Math.cos(cum), d0[1] * Math.cos(cum), -Math.sin(cum)];
      normals.push(X([d0[0] * Math.sin(cum), d0[1] * Math.sin(cum), Math.cos(cum)]));
      p = v3.add(p, v3.mul(d, f.len * s)); J3.push(X(p)); widths.push(f.w * [0.94, 0.88, 0.8][si]);
    });
    const zAvg = (J3[1][2] + J3[2][2] + J3[3][2]) / 3;
    FG.push({ J3, widths, normals, seed: (o.seed ?? 1) + fi * 11 });
    if (!merge) parts.push({ z: zAvg, draw: () => drawDigit(g, J3, widths, normals, S, sc, { base, shade, rim, SK, L, lw, glove, seed: (o.seed ?? 1) + fi * 11 }) });
  });
  // ---- thumb: the metacarpal sits inside the thenar pad (drawn with the palm as one cel); only the two phalanges are free ----
  let thenar = null;
  {
    const th = hp.thumb, t = HAND.thumb;
    const al = 0.32 + 0.80 * th.out, be = 0.12 + 0.62 * th.opp;
    const d = v3.norm([Math.sin(al) * Math.cos(be), Math.cos(al) * Math.cos(be), -Math.sin(be)]);
    const p0 = t.cmc.slice(), mcp = v3.add(p0, v3.mul(d, t.len[0])), L1 = t.len[1], L2 = t.len[2];
    // the two free bones reach for a tip target: straight out along the metacarpal when relaxed, and, as the
    // thumb curls, folded over the front of the curled index and middle fingers (where a real thumb closes a fist)
    const straight = v3.add(mcp, v3.mul(d, (L1 + L2) * 0.97));
    const fold = [0.03 - 0.05 * th.opp, 0.40, -0.10 - 0.13 * Math.min(1, th.opp)];
    let tip = v3.add(v3.mul(straight, 1 - th.curl), v3.mul(fold, th.curl));
    const dv = v3.sub(tip, mcp), dl = clamp(v3.len3(dv), Math.abs(L1 - L2) + 0.01, L1 + L2 - 0.002), u = v3.norm(dv);
    tip = v3.add(mcp, v3.mul(u, dl));
    const hint = v3.norm([0.55, 0.1, -0.35]);                       // the thumb's knuckle bulges out and forward
    const w = v3.norm(v3.sub(hint, v3.mul(u, v3.dot(hint, u))));
    const ca2 = clamp((L1 * L1 + dl * dl - L2 * L2) / (2 * L1 * dl), -1, 1), sa2 = Math.sqrt(1 - ca2 * ca2);
    const ip = v3.add(mcp, v3.add(v3.mul(u, L1 * ca2), v3.mul(w, L1 * sa2)));
    const P3 = [p0, mcp, ip, tip], J3 = P3.map(X), widths = [t.w * 1.25, t.w, t.w * 0.9, t.w * 0.74], normals = [];
    for (let si = 0; si < 3; si++) { const dd = v3.norm(v3.sub(P3[si + 1], P3[si])); normals.push(X(v3.norm(v3.cross(dd, [0.6, 0, 0.8]))).map(v => -v)); }
    // thenar pad: from the wrist side of the palm to the thumb's first knuckle, fat at the base
    const mid = v3.mul(v3.add(J3[0], J3[1]), 0.5);
    thenar = [capsule(S(X([0.06, 0.06, -0.02])), S(mid), 0.20 * sc, 0.13 * sc, 0, 6), capsule(S(mid), S(J3[1]), 0.13 * sc, t.w * 2.1 * sc, 0, 6)];
    // the web between thumb and index: the thenar muscle fills it (no hole when the thumb folds across a fist)
    thenar.push(hull2([[0.06, 0.06, -0.03], [0.14, 0.14, -0.05], [0.12, 0.34, -0.05], mcp, v3.add(mcp, [0, -0.03, 0.03])].map(q => S(X(q)))));
    const zAvg = (J3[2][2] + J3[3][2]) / 2;
    const J2 = J3.slice(1), W2 = widths.slice(1), N2 = normals.slice(1);
    parts.push({ z: zAvg + 0.001, draw: () => drawDigit(g, J2, W2, N2, S, sc, { base, shade, rim, SK, L, lw, glove, seed: (o.seed ?? 1) + 77 }) });
  }
  if (merge) parts.push({ z: 0.0005, draw: () => { for (const F of FG) digitNail(g, F.J3, F.widths, F.normals, S, sc, { SK, glove, seed: F.seed }); } });
  parts.sort((a, b) => a.z - b.z).forEach(p => p.draw());
}
// one finger / thumb: a single inked silhouette over its bones, knuckle creases, a nail when its back faces us
function drawDigit(g, J3, widths, normals, S, sc, o) {
  const caps = [];
  for (let i = 0; i < J3.length - 1; i++) caps.push(capsule(S(J3[i]), S(J3[i + 1]), widths[i] * 2 * sc, widths[i + 1] * 2 * sc, 0, 6));
  const tipIdx = J3.length - 1;
  // a tightly curled finger closes a loop: fill it so a fist reads as solid
  const v0 = v3.norm(v3.sub(J3[1], J3[0])), vN = v3.norm(v3.sub(J3[tipIdx], J3[tipIdx - 1]));
  if (!o.thumb && v3.dot(v0, vN) < -0.2) caps.push(hull2(caps.flat()));
  celGroup(g, caps, { base: o.base, sh: o.shade, sw: 0.016 * sc, rim: o.rim, rw: 0.009 * sc, rimA: 0.8, L: o.L, line: o.SK.line, lw: o.lw * 0.6, seed: o.seed, after: gg => {
    // knuckle creases across the finger at the middle joints
    for (let i = (o.thumb ? 2 : 1); i < tipIdx; i++) {
      const a = S(J3[i]), prev = S(J3[i - 1]), dx = a[0] - prev[0], dy = a[1] - prev[1], l = Math.hypot(dx, dy) || 1;
      if (l < widths[i] * sc * 0.9) continue;            // foreshortened: no crease
      const nx = -dy / l, ny = dx / l, w = widths[i] * sc * 0.55;
      seam(gg, densify([[a[0] - nx * w, a[1] - ny * w], [a[0] + dx / l * w * 0.15, a[1] + dy / l * w * 0.15], [a[0] + nx * w, a[1] + ny * w]], false, 3), 0.005 * sc, css(o.glove ? mixv(o.glove, '#000000', 0.4) : o.SK.deep), o.seed + i, 0.3);
      if (i === 1 && RIG_LOOK.soft > 0) softSpot(gg, a[0], a[1], widths[i] * sc * 0.9, widths[i] * sc * 0.6, Math.atan2(dy, dx), o.rim, 0.25);   // the middle knuckle catches light
    }
  } });
  // overlapping folded segment (finger curled toward us): re-ink the tip bone so the fold reads
  const n = J3.length;
  if (J3[n - 1][2] > J3[n - 3][2] + widths[n - 2] * 1.2) celGroup(g, [caps[caps.length - 1]], { base: o.base, sh: o.shade, sw: 0.02 * sc, L: o.L, line: o.SK.line, lw: o.lw * 0.75, seed: o.seed + 5 });
  digitNail(g, J3, widths, normals, S, sc, o);
}
// nail on the last bone, only when its back is turned to us
function digitNail(g, J3, widths, normals, S, sc, o) {
  const n = J3.length, nz = normals[normals.length - 1][2];
  if (!o.glove && nz > 0.2) {
    const a = J3[n - 2], b = J3[n - 1], d = v3.norm(v3.sub(b, a)), nm = normals[normals.length - 1], sd = v3.norm(v3.cross(d, nm));
    const r = widths[n - 1], c0 = v3.add(v3.add(b, v3.mul(d, -0.55 * v3.len3(v3.sub(b, a)))), v3.mul(nm, r * 0.95));
    const c1 = v3.add(v3.add(b, v3.mul(d, -0.05 * r)), v3.mul(nm, r * 0.75));
    const pts = [v3.add(c0, v3.mul(sd, r * 0.6)), v3.add(c1, v3.mul(sd, r * 0.62)), v3.add(c1, v3.mul(sd, -r * 0.62)), v3.add(c0, v3.mul(sd, -r * 0.6))].map(S);
    const poly = catmull(pts, true, 3);
    path(g, poly); g.fillStyle = css(o.SK.nail, clamp((nz - 0.2) * 3)); g.fill();
    ink(g, densify(poly.concat([poly[0]]), false, 3), 0.005 * sc, { col: css(o.SK.deep, 0.5 * clamp((nz - 0.2) * 3)), t0: 0.2, t1: 0.2, min: 0.2, seed: o.seed });
  }
}
v3.len3 = a => Math.hypot(a[0], a[1], a[2]);
