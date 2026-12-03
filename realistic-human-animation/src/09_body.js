// ================= BODY: proportions, torso, limbs, clothing, and the one call that draws a whole person =================
// Standing adult, measured in heads from the ground (7.5 heads; the table scales for other heights):
// chin 6.5, shoulders 6.1, nipples ~5.4, elbows ~ navel/waist 4.6, wrists and crotch ~3.6, fingertips mid-thigh ~2.9,
// knees ~2.05, ankles 0.26. Shoulders ~2 heads wide for men (1.6-1.7 for women), hips wider than the waist on women.
const BODY = {
  m: { torso: [ // [height, half-width a, depth b] from the neck down: trapezius, acromion, lat flare, ribcage, waist, oblique, iliac crest, hip
      [6.36, 0.24, 0.24], [6.28, 0.44, 0.28], [6.17, 0.68, 0.32], [6.06, 0.86, 0.36], [5.84, 0.83, 0.48], [5.62, 0.79, 0.52], [5.38, 0.80, 0.55],
      [5.10, 0.72, 0.52], [4.82, 0.63, 0.48], [4.56, 0.585, 0.45], [4.34, 0.61, 0.46], [4.14, 0.645, 0.47], [3.94, 0.68, 0.48], [3.76, 0.63, 0.44], [3.64, 0.46, 0.40]],
    neck: [0.215, 0.245], sh: [0.79, 5.9], hip: [0.41, 3.86], arm: 1, leg: 1, ua: 1.42, fa: 1.18, th: 1.82, sn: 1.78 },
  f: { torso: [
      [6.36, 0.20, 0.20], [6.28, 0.38, 0.24], [6.17, 0.58, 0.27], [6.07, 0.74, 0.30], [5.86, 0.71, 0.40], [5.64, 0.655, 0.44], [5.36, 0.66, 0.48],
      [5.08, 0.585, 0.44], [4.84, 0.515, 0.40], [4.62, 0.485, 0.38], [4.40, 0.55, 0.40], [4.18, 0.66, 0.44], [3.96, 0.78, 0.48], [3.78, 0.73, 0.46], [3.64, 0.50, 0.40]],
    neck: [0.175, 0.20], sh: [0.67, 5.94], hip: [0.45, 3.86], arm: 0.84, leg: 0.95, ua: 1.40, fa: 1.15, th: 1.82, sn: 1.76 },
};
// makeHuman(spec): spec = { sex 'm'|'f', heads (7.5), build (1 = average; 1.15 athletic), skin, eyes, hair, face, browCol,
//   outfit: { top, sleeves 'long'|'short'|'none', collar 'crew'|'v'|'high'|'none', bottom, legs 'long'|'shorts'|'skirt', shoes, gloves, belt },
//   decor(g, ctx) after the torso, decorArm(g, ctx, side, A, aw) after each sleeve (before the hand), decorShoulder(g, ctx, side, A, aw)
//   over the shoulders (pauldrons), decorLegs(g, ctx) after the legs (ctx.legPt), decorTop(g, ctx) after everything;
//   outfit.boots / outfit.bootTop (0..1 down the shin), outfit.tight (anatomy reads through a separate top) }
// spec.shape: per-region width multipliers { shoulders, chest, waist, hips, thighs, calves, arms, neck } (1 = the table) and
// spec.muscle 0..1: how much anatomy reads through skin or a tight suit (pecs, abs, obliques, quads, calves).
// A heroic male: shape { shoulders: 1.1, chest: 1.08, waist: 0.92, hips: 0.95, thighs: 1.05 }, muscle 0.8, heads 7.8.
function makeHuman(spec) {
  const sex = spec.sex === 'f' ? 'f' : 'm', B0 = BODY[sex], N = spec.heads ?? (sex === 'f' ? 7.3 : 7.5), k = (N - 1) / 6.5, bw = spec.build ?? 1;
  const SH = { shoulders: 1, chest: 1, waist: 1, hips: 1, thighs: 1, calves: 1, arms: 1, neck: 1, ...(spec.shape || {}) };
  const yh = hgt => -hgt * HU * k;                     // a table height -> body-space y (head excluded)
  const region = hh => hh >= 5.98 ? SH.shoulders : hh >= 5.0 ? SH.chest : hh >= 4.45 ? SH.waist : SH.hips;
  const torso = B0.torso.map(([hh, a, b]) => [yh(hh), a * HU * region(hh) * (1 + (bw - 1) * (hh > 4.45 && hh < 6.1 ? 1 : 0.4)), b * HU * bw * (hh > 5 ? SH.chest : 1)]);
  return {
    spec: { ...spec, sex, outfit: { top: null, sleeves: 'long', collar: 'crew', bottom: '#2c3040', legs: 'long', shoes: '#2a2224', belt: null, ...(spec.outfit || {}) } },
    sex, N, k, bw, torso, yh, SH, muscle: spec.muscle ?? (sex === 'f' ? 0.2 : 0.35),
    // spec.neckLen < 1 sinks the head into heavier trapezius (heroic builds): the visible neck shortens, nothing else moves
    headY: -(N - 0.5) * HU + (1 - (spec.neckLen ?? 1)) * 0.45 * HU, chinY: -(N - 1) * HU + (1 - (spec.neckLen ?? 1)) * 0.45 * HU,
    neck: [B0.neck[0] * HU * SH.neck * (1 + (bw - 1) * 0.6), B0.neck[1] * HU * SH.neck * (1 + (bw - 1) * 0.6)],
    shX: B0.sh[0] * HU * bw * SH.shoulders, shY: yh(B0.sh[1]), hipX: B0.hip[0] * HU * (1 + (bw - 1) * 0.3) * SH.hips, hipY: yh(B0.hip[1]),
    ua: B0.ua * HU * k, fa: B0.fa * HU * k, th: B0.th * HU * k, sn: B0.sn * HU * k, armW: B0.arm * bw * SH.arms, legW: B0.leg * (1 + (bw - 1) * 0.6),
  };
}
// standing defaults (screen angles in radians: PI/2 = straight down). L = the limb on screen left.
function standPose(h, pose = {}) {
  const sp = pose.stance ?? 1;
  return {
    armL: [Math.PI / 2 + 0.13, Math.PI / 2 + 0.03], armR: [Math.PI / 2 - 0.13, Math.PI / 2 - 0.03],
    legL: null, legR: null, footL: [-h.hipX * (0.72 + 0.3 * (sp - 1)), -26], footR: [h.hipX * (0.72 + 0.3 * (sp - 1)), -26], ...pose,  // knees and feet sit inside the hips
  };
}
// joints of a posed figure, in body space (units), before the screen transform
function humanJoints(h, pose) {
  pose = standPose(h, pose);
  const yaw = pose.turn ?? 0, c = Math.cos(yaw), s = Math.sin(yaw), lean = pose.lean ?? 0, wt = pose.weight ?? 0, br = (pose.breath ?? 0) * 3;
  const pelvis = [0, h.hipY + 10];
  const bendK = y => clamp((pelvis[1] - y) / (1.3 * HU));          // the spine bends progressively above the pelvis
  const up = (p) => { const k = bendK(p[1]); const a = lean * k - wt * 0.035 * k; const q = [p[0] - pelvis[0], p[1] - pelvis[1]]; return [pelvis[0] + q[0] * Math.cos(a) - q[1] * Math.sin(a), pelvis[1] + q[0] * Math.sin(a) + q[1] * Math.cos(a)]; };
  const hipTilt = wt * 0.06;
  const hipPt = sd => { const x = sd * h.hipX * c, y = h.hipY; return [x * Math.cos(hipTilt) - (y - pelvis[1]) * Math.sin(hipTilt), pelvis[1] + x * Math.sin(hipTilt) + (y - pelvis[1]) * Math.cos(hipTilt)]; };
  const sh = sd => up([sd * h.shX * c - 6 * s, h.shY - br]);
  const J = { pose, yaw, c, s, lean, pelvis, up, hipTilt };
  J.shL = sh(-1); J.shR = sh(1); J.hipL = hipPt(-1); J.hipR = hipPt(1);
  J.zL = h.shX * s; J.zR = -h.shX * s;                             // depth of each shoulder (+ = nearer the viewer)
  J.neckTop = up([0, h.chinY + 22]); J.neckBase = up([0, h.chinY + 62]);
  J.headC = up([0, h.headY]);
  const arm = (side, root) => {
    const a = pose['arm' + side], fs = pose['fs' + side] || [1, 1];
    const el = pol(root, a[0], h.ua * fs[0]), wr = pol(el, a[1], h.fa * fs[1]);
    return { root, el, wr, a };
  };
  J.armL = arm('L', J.shL); J.armR = arm('R', J.shR);
  const leg = (side, root) => {
    let a = pose['leg' + side];
    if (!a) a = ik2(root, pose['foot' + side], h.th, h.sn, side === 'L' ? 1 : -1);
    const fs = pose['fsLeg' + side] || [1, 1];
    const kn = pol(root, a[0], h.th * fs[0]), an = pol(kn, a[1], h.sn * fs[1]);
    return { root, kn, an, a };
  };
  J.legL = leg('L', J.hipL); J.legR = leg('R', J.hipR);
  return J;
}
// reach helper: arm angles that put the wrist on a body-space target (use with headPointBody for hand-to-face)
function reachArm(h, pose, side, target, bend) {
  const J = humanJoints(h, pose), fs = pose['fs' + side] || [1, 1], sh = J['sh' + side], L1 = h.ua * fs[0], L2 = h.fa * fs[1];
  if (bend) return ik2(sh, target, L1, L2, bend);
  // default: of the two solutions, the one whose elbow sits farther out from the body (and lower, on a tie)
  const out = side === 'L' ? -1 : 1, score = a => { const el = pol(sh, a[0], L1); return el[0] * out + el[1] * 0.15; };
  const A = ik2(sh, target, L1, L2, 1), Bb = ik2(sh, target, L1, L2, -1);
  return score(A) >= score(Bb) ? A : Bb;
}

// head space -> screen matrix (the head tilts about the top of the neck and follows the spine's lean)
function headMatrix(h, J, m, pose) {
  const tilt = pose.tilt ?? 0, hp = J.up([0, h.chinY + 10]), hc = J.headC;
  const hcR = [hp[0] + (hc[0] - hp[0]) * Math.cos(tilt) - (hc[1] - hp[1]) * Math.sin(tilt), hp[1] + (hc[0] - hp[0]) * Math.sin(tilt) + (hc[1] - hp[1]) * Math.cos(tilt)];
  return mmul(m, mat(hcR[0], hcR[1], tilt + J.lean - (pose.weight ?? 0) * 0.035, HU));
}
// a point on the head (head space, e.g. the temple [0.36, -0.12, 0.08]) in BODY space, for IK targets: reachArm(h, pose, 'R', headPointAt(h, pose, p3))
function headPointAt(h, pose, p3) {
  const J = humanJoints(h, pose), hm = headMatrix(h, J, [1, 0, 0, 1, 0, 0], J.pose);
  const r = headProjector({ turn: J.pose.headTurn ?? J.yaw, nod: J.pose.nod ?? 0 })(p3);
  return xf([[r[0], r[1]]], hm)[0];
}
function drawHuman(g, h, x, y, s, pose0 = {}) {
  const sp = h.spec, O = sp.outfit, SK = sp.skin || SKIN.light, J = humanJoints(h, pose0), pose = J.pose;
  const m = mat(x, y, 0, s), T = pts => xf(pts, m), TP = p => xf([p], m)[0];
  const L = pose.L || { lx: -0.6, ly: -0.8 }, LL = L, ls = Math.pow(s, 0.75), lw = 2.4 * ls * (pose.lwK ?? 1);
  const c = J.c, sn = J.s, fem = h.sex === 'f', t = pose.t ?? 0;
  const topCol = O.top || SK.base, topSh = O.topSh || (O.top ? mixv(O.top, '#0a0a1a', 0.38) : SK.sh);
  const botCol = O.bottom || SK.base, botSh = O.bottomSh || (O.bottom ? mixv(O.bottom, '#0a0a1a', 0.38) : SK.sh);
  const skinCel = (polys, seed, after, k = 1) => celGroup(g, polys, { base: SK.base, sh: SK.sh, sw: 3.2 * ls * k, rim: SK.rim, rw: 1.4 * ls, L, line: SK.line, lw, seed, after });
  const clothCel = (polys, base, shd, seed, after) => celGroup(g, polys, { base, sh: shd, sw: 4.2 * ls, rim: O.rim, rw: O.rim ? 1.8 * ls : 0, L, line: O.line || P.inkCool, lw, seed, after });
  const ctx = { g, h, J, m, T, TP, s, ls, lw, L, spec: sp, pose, t };
  // ---------- head transform (shared by hair-back, neck shadow and head) ----------
  const hm = headMatrix(h, J, m, pose);
  const hpx = HU * s, hpose = { headW: sp.face?.headW ?? 1, turn: pose.headTurn ?? J.yaw, nod: pose.nod ?? 0, expr: pose.expr, viseme: pose.viseme, visemeK: pose.visemeK, look: pose.look, blink: pose.blink, t, wind: pose.wind, L };
  ctx.hm = hm; ctx.hpose = hpose;
  // head-space point -> screen (for IK targets and props on the face)
  ctx.headPt = p3 => { const r = headProjector(hpose)(p3); return xf([[r[0], r[1]]], hm)[0]; };

  // ---------- part builders ----------
  const armParts = side => {
    const A = J['arm' + side], sd = side === 'L' ? -1 : 1, aw = h.armW * HU;
    const hand = { ...(typeof pose['hand' + side] === 'string' ? { pose: pose['hand' + side] } : (pose['hand' + side] || {})) };
    const roll = hand.roll ?? (sd < 0 ? -0.85 : 0.85);   // default: thumb forward-in, back of the hand turned a little to us
    const wristK = lerp(1, 0.72, Math.abs(Math.sin(roll)));             // the wrist is wider than it is thick
    const outer = (dir) => { // left of a->b is outer for the screen-left arm hanging down
      return dir;
    };
    const mk2 = 1 + 0.12 * h.muscle;   // muscle swells the deltoid, biceps and forearm a little
    const upW = { o: s0 => (0.22 + 0.075 * mk2 * bump(s0, 0.12, 0.22) + 0.025 * bump(s0, 0.55, 0.2) - 0.08 * s0) * aw, i: s0 => (0.17 + 0.05 * mk2 * bump(s0, 0.5, 0.22) - 0.05 * s0) * aw };
    const foW = { o: s0 => (0.18 + 0.05 * mk2 * bump(s0, 0.2, 0.25) - 0.065 * s0) * aw * lerp(1, wristK, s0), i: s0 => (0.16 + 0.03 * mk2 * bump(s0, 0.28, 0.2) - 0.05 * s0) * aw * lerp(1, wristK, s0) };
    const left = sd < 0;
    const up = limbShape(A.root, A.el, left ? upW.o : upW.i, left ? upW.i : upW.o);
    const fo = limbShape(A.el, A.wr, left ? foW.o : foW.i, left ? foW.i : foW.o);
    const elbow = ellipsePts(A.el[0], A.el[1], 0.135 * aw, 0.135 * aw, 0, 14);
    const delt = ellipsePts(A.root[0] + sd * 0.03 * aw, A.root[1] + 0.03 * aw, 0.2 * aw, 0.2 * aw, 0, 16);
    return { A, sd, hand, roll, up, fo, elbow, delt, aw };
  };
  const drawArm = side => {
    const P0 = armParts(side), { A, sd, hand, roll, aw } = P0;
    const sleeve = O.sleeves || 'long', clothed = !!O.top;
    const upT = T(P0.up), foT = T(P0.fo), elT = T(P0.elbow), dlT = T(P0.delt);
    // muscles that read through skin or a tight sleeve: deltoid, biceps, triceps edge, the forearm's brachioradialis
    const armMus = (gg, base, hiC) => {
      const mus = h.muscle * (clothed && sleeve === 'long' && !O.tight && O.top !== O.bottom ? 0.35 : 1); if (mus < 0.08) return;
      const ax = [Math.cos(A.a[0]), Math.sin(A.a[0])], on = [ax[1] * sd, -ax[0] * sd], fx = [Math.cos(A.a[1]), Math.sin(A.a[1])], fo = [fx[1] * sd, -fx[0] * sd];
      const U = (s0, off) => [A.root[0] + ax[0] * h.ua * s0 + on[0] * off * aw, A.root[1] + ax[1] * h.ua * s0 + on[1] * off * aw];
      const F = (s0, off) => [A.el[0] + fx[0] * h.fa * s0 + fo[0] * off * aw, A.el[1] + fx[1] * h.fa * s0 + fo[1] * off * aw];
      const M = (pts, k, gv) => muscleForm(gg, catmull(T(pts), true, 4), base, L, k * mus, { hi: hiC, groove: gv ? lw * 0.8 : 0 });
      M([U(-0.04, 0.05), U(0.02, 0.28), U(0.22, 0.28), U(0.44, 0.16), U(0.3, 0.02), U(0.1, -0.04)], 0.9, true);     // deltoid
      M([U(0.36, -0.02), U(0.5, 0.08), U(0.78, 0.06), U(0.9, -0.04), U(0.75, -0.18), U(0.5, -0.2)], 0.8, true);       // biceps
      M([U(0.42, 0.16), U(0.7, 0.2), U(0.88, 0.14), U(0.7, 0.08)], 0.45, false);                                       // triceps edge
      M([F(-0.02, 0.06), F(0.12, 0.2), F(0.38, 0.14), F(0.55, 0.02), F(0.3, -0.04), F(0.08, -0.06)], 0.7, true);      // brachioradialis
    };
    // hand first when it points back toward the body? no: the hand goes on top of the forearm
    if (!clothed || sleeve === 'none') skinCel([dlT, upT, elT, foT], 600 + sd, gg => armMus(gg, SK.base, SK.rim));
    else if (sleeve === 'short') {
      skinCel([upT, elT, foT], 600 + sd);
      const sl = T(limbShape(A.root, pol(A.root, A.a[0], h.ua * 0.48), s0 => 0.23 * aw, s0 => 0.21 * aw));
      clothCel([dlT, sl], topCol, topSh, 610 + sd);
    } else {
      clothCel([dlT, upT, elT, foT], topCol, topSh, 610 + sd, gg => {
        armMus(gg, topCol, O.rim || mixv(topCol, '#ffffff', 0.35));
        const bend = Math.abs(((A.a[1] - A.a[0] + Math.PI) % TAU + TAU) % TAU - Math.PI);
        if (bend > 0.35) { // folds bunching on the inside of the elbow
          const u1 = [Math.cos(A.a[0]), Math.sin(A.a[0])], u2 = [Math.cos(A.a[1]), Math.sin(A.a[1])], ca = Math.atan2(u2[1] - u1[1], u2[0] - u1[0]);
          for (let i = 0; i < 2; i++) { const c0 = pol(A.el, ca, (0.03 + i * 0.05) * aw), r = (0.075 - i * 0.015) * aw; seam(gg, densify(T([pol(c0, ca + 1.9, r), pol(c0, ca + Math.PI, r * 0.35), pol(c0, ca - 1.9, r)]), false, 3), lw * 0.7, css(mixv(topSh, '#000000', 0.25)), 620 + i, 0.45 * clamp(bend - 0.2)); }
        }
        seam(gg, densify(T([pol(A.wr, A.a[1] + Math.PI / 2, 0.11 * aw), pol(A.wr, A.a[1] + Math.PI, 0.045 * aw), pol(A.wr, A.a[1] - Math.PI / 2, 0.11 * aw)]), false, 3), lw * 0.9, css(mixv(topSh, '#000000', 0.3)), 625, 0.8); // cuff
      });
    }
    if (sp.decorArm) sp.decorArm(g, ctx, side, A, aw);
    const hw = TP(pol(A.wr, A.a[1], -0.02 * aw));
    drawHand(g, hw, A.a[1] + (hand.bend ?? 0) + Math.atan2(m[1], m[0]), HU * s * h.k * (fem ? 0.93 : 1), { ...hand, roll, side: -sd, skin: SK, glove: O.gloves, L, lw: lw * 0.85, seed: 640 + sd * 20 });
  };
  const legParts = side => {
    const Lg = J['leg' + side], sd = side === 'L' ? -1 : 1, lg = h.legW * HU, left = sd < 0;
    // thigh: the inner contour starts at the crotch (thighs meet at the top) and runs diagonally to the knee, with the
    // vastus medialis teardrop just above the knee; the outer sweep (vastus lateralis) sits high. Calf: the inner head is lower and fuller.
    const tk = h.SH.thighs, ck = h.SH.calves;
    const thO = s0 => (0.33 - 0.15 * s0 + 0.09 * bump(s0, 0.3, 0.26)) * lg * tk, thI = s0 => (0.43 - 0.22 * Math.pow(s0, 0.8) + 0.035 * bump(s0, 0.45, 0.2) + 0.05 * bump(s0, 0.86, 0.1)) * lg * tk;
    const shO = s0 => (0.17 - 0.045 * s0 + 0.09 * bump(s0, 0.24, 0.2) * ck) * lg, shI = s0 => (0.16 - 0.045 * s0 + 0.11 * bump(s0, 0.33, 0.21) * ck) * lg;
    return {
      Lg, sd,
      th: limbShape(Lg.root, Lg.kn, left ? thO : thI, left ? thI : thO), kn: ellipsePts(Lg.kn[0], Lg.kn[1], 0.15 * lg * tk, 0.17 * lg, 0, 14),
      sh: limbShape(Lg.kn, Lg.an, left ? shO : shI, left ? shI : shO), lg, thO, thI, shO, shI,
    };
  };
  const footPoly = side => {
    const Lg = J['leg' + side], sd = side === 'L' ? -1 : 1, fy = (pose['footYaw' + side] ?? (J.yaw + sd * 0.12)), fl = HU * h.k * (fem ? 0.92 : 1);
    const pts = [[0.08, -0.02, -0.05], [-0.08, -0.02, -0.05], [0.07, 0.22, -0.13], [-0.07, 0.22, -0.13], [0, 0.25, -0.17], [0, 0.0, -0.1],
      [0.13, 0.25, 0.5], [-0.15, 0.25, 0.52], [0.10, 0.13, 0.55], [-0.11, 0.13, 0.57], [0.09, 0.25, 0.8], [-0.1, 0.25, 0.79], [0.07, 0.15, 0.8], [-0.08, 0.15, 0.79], [0, 0.03, 0.25]];
    const pr = pts.map(p => { let q = v3.ry([p[0] * -sd, p[1], p[2]], fy); q = v3.rx(q, -0.24); return [Lg.an[0] + q[0] * fl, Lg.an[1] + q[1] * fl]; });
    return catmull(hull2(pr), true, 3);
  };
  // a point on a leg: seg 'th' (hip->knee) or 'sh' (knee->ankle), s along it, off = -1..1 across (+1 = outer edge), in screen px
  ctx.legPt = (side, seg, s0, off = 0) => {
    const P0 = legParts(side), a0 = seg === 'th' ? P0.Lg.root : P0.Lg.kn, b0 = seg === 'th' ? P0.Lg.kn : P0.Lg.an;
    const dx = b0[0] - a0[0], dy = b0[1] - a0[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, outer = -P0.sd;
    const wo = seg === 'th' ? P0.thO(s0) : P0.shO(s0), wi = seg === 'th' ? P0.thI(s0) : P0.shI(s0), w = off >= 0 ? wo * off : wi * off;
    return TP([a0[0] + dx * s0 + nx * w * outer, a0[1] + dy * s0 + ny * w * outer]);
  };
  // anatomy that reads through skin or a tight suit: quad separation, vastus lateralis, kneecap, inner calf, shin
  const legMuscles = (gg, sides, col, base, hiC) => {
    const loose = O.bottom && !O.tight && !(O.top && O.top === O.bottom);   // ordinary trousers hide most of it
    const mus = h.muscle * (loose ? 0.3 : 1); if (mus <= 0.05) return;
    for (const sd of sides) {
      const L = (seg, pts) => catmull(pts.map(([s0, off]) => ctx.legPt(sd, seg, s0, off)), false, 4);
      if (base) { // the masses: vastus lateralis, rectus femoris, the vastus medialis teardrop, both calf heads, tibialis
        const Mf = (seg, pts, k) => muscleForm(gg, catmull(pts.map(([s0, off]) => ctx.legPt(sd, seg, s0, off)), true, 4), base, LL, k * mus * 0.65, { hi: hiC, groove: lw * 0.6 });
        Mf('th', [[0.08, 0.95], [0.4, 1.0], [0.72, 0.82], [0.86, 0.45], [0.55, 0.35], [0.2, 0.5]], 0.9);
        Mf('th', [[0.04, 0.3], [0.4, 0.38], [0.78, 0.18], [0.86, -0.12], [0.45, -0.25], [0.1, -0.1]], 0.8);
        Mf('th', [[0.62, -0.55], [0.82, -0.85], [0.96, -0.6], [0.95, -0.25], [0.78, -0.3]], 0.9);
        Mf('sh', [[0.06, -0.95], [0.3, -1.0], [0.52, -0.62], [0.42, -0.18], [0.14, -0.28]], 0.85);
        Mf('sh', [[0.06, 0.92], [0.26, 0.98], [0.44, 0.62], [0.34, 0.28], [0.12, 0.38]], 0.7);
        Mf('sh', [[0.1, 0.12], [0.45, 0.2], [0.75, 0.1], [0.72, -0.05], [0.4, -0.02], [0.12, -0.05]], 0.4);
      }
      seam(gg, L('th', [[0.14, 0.3], [0.45, 0.05], [0.75, -0.25], [0.93, -0.55]]), lw * 0.75, css(col), 730, 0.55 * mus);
      seam(gg, L('th', [[0.4, 0.62], [0.65, 0.55], [0.9, 0.3]]), lw * 0.6, css(col), 731, 0.4 * mus);
      seam(gg, L('sh', [[-0.06, -0.4], [0.0, 0.0], [-0.06, 0.4]]), lw * 0.7, css(col), 732, 0.5 * mus);
      seam(gg, L('sh', [[0.12, -0.55], [0.3, -0.65], [0.55, -0.35]]), lw * 0.6, css(col), 733, 0.45 * mus);
      seam(gg, L('sh', [[0.2, 0.05], [0.55, 0.0], [0.8, -0.05]]), lw * 0.5, css(col), 734, 0.25 * mus);
    }
  };
  const groinLines = (gg, col) => { const mus = h.muscle; if (mus <= 0.05) return; for (const sd of [-1, 1]) seam(gg, catmull([[4.32, 0.6], [4.08, 0.42], [3.86, 0.2]].map(([hh, u]) => ctx.torsoPt(h.yh(hh), sd * u)), false, 4), lw * 0.7, css(col), 736 + sd, 0.5 * mus); };
  // part: 'all' | 'cloth' (legs only) | 'feet' (boots / shoes only). A one-piece suit draws its legs inside the torso cel.
  const drawLegs = (first, part = 'all') => {
    const sides = [first, first === 'L' ? 'R' : 'L'], P2 = sides.map(legParts);
    if (part !== 'feet') drawLegCloth(sides, P2);
    if (part !== 'cloth') drawFeet(sides, P2);
  };
  const legPolys = (first) => { const sides = [first, first === 'L' ? 'R' : 'L'], P2 = sides.map(legParts); return { sides, P2, polys: [T(pelvisPoly(h.yh(4.02))), ...P2.flatMap(P0 => [T(P0.th), T(P0.kn), T(P0.sh)])] }; };
  const drawLegCloth = (sides, P2) => {
    const pants = O.legs || 'long', waistY = h.yh(suit ? 4.02 : 4.3);   // a suit's pelvis starts under the torso's lap
    const LP = P2.map(P0 => ({ th: T(P0.th), kn: T(P0.kn), sh: T(P0.sh) }));
    const knee = (gg, P0, j0) => { if (suit || O.tight) return; const sd = P0.sd < 0 ? 'L' : 'R'; seam(gg, catmull([[-0.02, -0.75], [0.04, -0.35], [0.1, -0.1]].map(([s0, off]) => ctx.legPt(sd, 'sh', s0, off)), false, 4), lw * 0.6, css(mixv(botSh, '#000000', 0.2)), j0, 0.45); seam(gg, catmull([[0.9, 0.6], [0.97, 0.2], [1.0, -0.2]].map(([s0, off]) => ctx.legPt(sd, 'th', s0, off)), false, 4), lw * 0.5, css(mixv(botSh, '#000000', 0.2)), j0 + 1, 0.35); };
    if (!O.bottom) LP.forEach((q, i) => skinCel([q.th, q.kn, q.sh], 700 + i, gg => legMuscles(gg, [sides[i]], SK.deep, SK.base, SK.rim)));
    else if (pants === 'long') {
      // pelvis + both legs are one silhouette: the crotch reads as the notch where the inner leg lines meet
      clothCel([T(pelvisPoly(waistY)), ...LP.flatMap(q => [q.th, q.kn, q.sh])], botCol, botSh, 701, gg => {
        P2.forEach((P0, i) => knee(gg, P0, 710 + i * 3));
        legMuscles(gg, sides, mixv(botSh, '#000000', 0.15), botCol, O.rim || mixv(botCol, '#ffffff', 0.35)); if (suit) groinLines(gg, mixv(botSh, '#000000', 0.15));
        if (!suit) seam(gg, densify(T([J.up([J.s * 30, waistY + 8]), J.up([J.s * 36, h.torso[h.torso.length - 1][0] + 4])]), false, 4), lw * 0.6, css(mixv(botSh, '#000000', 0.25)), 715, 0.6); // fly seam
      });
    } else {
      LP.forEach((q, i) => skinCel(pants === 'shorts' ? [q.th, q.kn, q.sh] : [q.th, q.kn, q.sh], 700 + i));
      if (pants === 'shorts') clothCel([T(pelvisPoly(waistY)), ...P2.map(P0 => { const out = P0.sd < 0; const o = s0 => P0.thO(s0 * 0.5) * 1.1 + 2, i = s0 => P0.thI(s0 * 0.5) * 1.08 + 2; return T(limbShape(P0.Lg.root, pol(P0.Lg.root, P0.Lg.a[0], Math.hypot(P0.Lg.kn[0] - P0.Lg.root[0], P0.Lg.kn[1] - P0.Lg.root[1]) * 0.5), out ? o : i, out ? i : o)); })], botCol, botSh, 705);
      else { const wA = h.torso.find(r => r[0] >= waistY)[1], hA = h.torso.find(r => r[0] >= h.yh(3.94))[1]; clothCel([T(catmull([J.up([-wA * c, waistY]), J.up([wA * c, waistY]), J.up([hA * 1.3, h.yh(2.7)]), J.up([0, h.yh(2.62)]), J.up([-hA * 1.3, h.yh(2.7)])], true, 4))], botCol, botSh, 705); } // skirt
    }
  };
  const drawFeet = (sides, P2) => {
    if (O.boots) { // boots: the lower shin and the foot as one piece, cut straight across at the top with a turned cuff
      const bt = O.bootTop ?? 0.45;
      P2.forEach((P0, i) => {
        const a0 = pol(P0.Lg.kn, P0.Lg.a[1], Math.hypot(P0.Lg.an[0] - P0.Lg.kn[0], P0.Lg.an[1] - P0.Lg.kn[1]) * bt);
        const shFull = limbShape(a0, P0.Lg.an, s0 => P0.shO(bt + (1 - bt) * s0) * 1.12 + 1.5, s0 => P0.shI(bt + (1 - bt) * s0) * 1.12 + 1.5), n0 = 16;
        const sh = shFull.slice(0, n0 + 1 + 7 + n0 + 1);   // both sides and the ankle cap, without the rounded cap at the top
        const bc = O.boots, bsh = mixv(bc, '#000000', 0.45);
        celGroup(g, [T(sh), T(footPoly(sides[i]))], { base: bc, sh: bsh, sw: 3.5 * ls, rim: O.rim || mixv(bc, '#ffffff', 0.3), rw: 1.6 * ls, L, line: P.inkCool, lw, seed: 725 + i, after: gg => {
          const c0 = T([pol(a0, P0.Lg.a[1] + Math.PI / 2, P0.shO(bt) * 1.2), pol(a0, P0.Lg.a[1], 6), pol(a0, P0.Lg.a[1] - Math.PI / 2, P0.shI(bt) * 1.2)]);
          seam(gg, densify(c0, false, 3), lw * 0.9, css(mixv(bc, '#000000', 0.6)), 727, 0.8);
        } });
      });
      return;
    }
    P2.forEach((P0, i) => {
      const foot = T(footPoly(sides[i]));
      if (O.shoes) celGroup(g, [foot], { base: O.shoes, sh: mixv(O.shoes, '#000000', 0.45), sw: 3 * ls, rim: mixv(O.shoes, '#ffffff', 0.3), rw: 1.4 * ls, L, line: P.inkCool, lw, seed: 720 + i });
      else skinCel([foot], 720 + i);
    });
  };
  // torso contour (body space), turned by yaw and bent by lean
  const torsoPoly = (hem = null) => {
    const rows = h.torso.filter(r => hem === null || r[0] < hem).map(r => r.slice());
    if (hem !== null) { const i = h.torso.findIndex(r => r[0] >= hem), r0 = h.torso[i - 1], r1 = h.torso[i], k0 = (hem - r0[0]) / (r1[0] - r0[0]); rows.push([hem, lerp(r0[1], r1[1], k0) * (O.top === O.bottom ? 1.0 : 1.04), lerp(r0[2], r1[2], k0)]);
      // separate top: the hem's corners run straight down a little before the hem line, so the catmull rounding of the
      // hem does not uncover the widest part of the pants' pelvis at the sides (dark tabs at the hips)
      if (O.top !== O.bottom) { const rl = rows[rows.length - 1]; rows.push([hem + 9, rl[1] * 1.035, rl[2]]); } }
    const Lf = [], Rt = [];
    rows.forEach(([yy, a, b], i) => { const br = yy < h.yh(6.0) ? (pose.breath ?? 0) * 3 : 0; const ext = Math.sqrt(a * a * c * c + b * b * sn * sn) * (yy < h.yh(5.0) && yy > h.yh(5.9) ? 1 + (pose.breath ?? 0) * 0.012 : 1); Lf.push(J.up([-ext, yy - br])); Rt.push(J.up([ext, yy - br])); });
    const bot = rows[rows.length - 1][0];
    const mid = hem === null ? [J.up([0, bot + 14])] : [J.up([0, bot + 7])];
    const poly = catmull([...Rt, ...mid, ...Lf.slice().reverse()], true, 4);
    poly.open = catmull([...Lf.slice().reverse(), ...Rt], false, 4);                       // sides + top, no hem
    poly.tall = catmull([...Rt, J.up([Rt[Rt.length - 1][0], bot + 40]), J.up([Lf[Lf.length - 1][0], bot + 40]), ...Lf.slice().reverse()], true, 3);
    return poly;
  };
  const pelvisPoly = top => { // waistband down to the crotch: belongs to the pants
    const rows = h.torso.filter(r => r[0] >= top), Lf = [], Rt = [];
    const i = h.torso.findIndex(r => r[0] >= top), r0 = h.torso[i - 1], r1 = h.torso[i], k0 = (top - r0[0]) / (r1[0] - r0[0]);
    rows.unshift([top, lerp(r0[1], r1[1], k0) * (O.top && O.top === O.bottom ? 0.93 : 1), lerp(r0[2], r1[2], k0)]);   // a suit's pelvis tucks fully under the torso
    // under a separate top the waistband is hidden: keep it inside the torso so its thick outline cannot poke out at the waist
    const hid = O.top && O.top !== O.bottom ? h.yh((O.tuck ?? !!O.belt) ? 4.22 : 3.95) - 6 : -1e9;
    rows.forEach(([yy, a, b]) => { const ext = Math.sqrt(a * a * c * c + b * b * sn * sn) * (yy < hid ? 0.84 : 1); Lf.push(J.up([-ext, yy])); Rt.push(J.up([ext, yy])); });
    const bot = rows[rows.length - 1][0];
    return catmull([...Rt, J.up([0, bot + 16]), ...Lf.reverse()], true, 4);
  };
  // a point on the front of the torso at table height hgt and across-ness u (-1 screen-left edge .. 0 centre .. 1 right edge)
  ctx.torsoPt = (yy, u) => {
    const tt = h.torso; let i = tt.findIndex(r => r[0] >= yy); if (i < 0) i = tt.length - 1; if (i === 0) i = 1;
    const [y0, a0, b0] = tt[i - 1], [y1, a1, b1] = tt[i], k0 = clamp((yy - y0) / (y1 - y0)), a = lerp(a0, a1, k0), b = lerp(b0, b1, k0);
    const xx = a * u * c + b * Math.sqrt(Math.max(0, 1 - u * u)) * sn;
    return TP(J.up([xx, yy]));
  };
  ctx.torsoFrontZ = u => -u * sn + Math.sqrt(Math.max(0, 1 - u * u)) * c;   // > 0: that strip of the torso faces us
  const neckPoly = () => {
    const [w0, w1] = h.neck, top = h.chinY + 4, base = h.chinY + 66;
    // sides run down from under the jaw, then sweep out into the trapezius (concave), so the neck grows out of the shoulders
    return catmull([J.up([-w0, top]), J.up([w0, top]), J.up([w1 * 0.98, base - 34]), J.up([w1 * 1.18, base - 16]), J.up([w1 * 1.75, base - 2]), J.up([w1 * 1.9, base + 8]), J.up([0, base + 14]), J.up([-w1 * 1.9, base + 8]), J.up([-w1 * 1.75, base - 2]), J.up([-w1 * 1.18, base - 16]), J.up([-w1 * 0.98, base - 34])], true, 4);
  };

  // ---------- draw order ----------
  const far = J.yaw > 0.22 ? 'L' : (J.yaw < -0.22 ? 'R' : null);
  // an arm hanging outside the body goes behind the torso (the shoulder cap shows past the torso edge, the armpit tucks in);
  // an arm crossing in front of the body goes in front; a hand at the face uses 'top'
  const order = a => { if (pose['arm' + a + 'Order']) return pose['arm' + a + 'Order']; if (a === far) return 'back'; const A = J['arm' + a]; return Math.abs(A.wr[0]) < Math.abs(A.root[0]) * 0.8 || A.wr[1] < A.root[1] - 20 ? 'front' : 'back'; };
  drawHairBack(g, hm, hpx, sp, hpose);
  for (const a of ['L', 'R']) if (order(a) === 'back') drawArm(a);
  // legs: far leg first
  const legFirst = J.yaw > 0 ? 'L' : 'R';
  const suit = O.top && O.top === O.bottom;          // one-piece suit: legs first, then the torso laps over the hips with an un-inked hem (no seam)
  const legsAfter = !O.top && O.bottom;
  const suitLegs = suit && (O.legs || 'long') === 'long';   // a one-piece suit: torso, pelvis and legs are ONE cel (no seam at the hips)
  if (!legsAfter && !suitLegs) drawLegs(legFirst);
  // neck (skin) with the shadow the jaw casts on it
  const nP = T(neckPoly());
  skinCel([nP], 800, gg => {
    const R = headProjector(hpose), jd = 0;
    const jaw = [[-0.3, 0.2, -0.05], [-0.285, 0.29, -0.05], [-0.21, 0.415, 0.12], [-0.08, 0.49, 0.245], [0, 0.505, 0.265], [0.08, 0.49, 0.245], [0.21, 0.415, 0.12], [0.285, 0.29, -0.05], [0.3, 0.2, -0.05]].map(p => { const r = R(p); return [r[0], r[1] + 0.085]; });
    path(gg, catmull(xf(jaw.concat([[0.3, -0.2], [-0.3, -0.2]]), hm), true, 3)); gg.fillStyle = css(SK.sh, 0.85); gg.fill();
    // sternocleidomastoid: from behind the ear down to the pit of the neck, a soft shadow plane beside it, and the pit itself
    for (const sd of [-1, 1]) {
      const scm = T(catmull([J.up([sd * h.neck[0] * 0.95, h.chinY + 6]), J.up([sd * h.neck[0] * 0.62, h.chinY + 34]), J.up([sd * 7, h.chinY + 60])], false, 4));
      seam(gg, scm, lw * 0.75, css(SK.deep), 805 + sd, 0.55);
      if (sd === (L.lx > 0 ? -1 : 1)) { path(gg, scm.concat(T([J.up([sd * h.neck[1] * 1.3, h.chinY + 60]), J.up([sd * h.neck[0] * 1.05, h.chinY + 6])]))); gg.fillStyle = css(SK.sh, 0.4); gg.fill(); }
    }
    const pit = TP(J.up([0, h.chinY + 58])); path(gg, ellipsePts(pit[0], pit[1], 5 * ls, 3 * ls, 0, 10)); gg.fillStyle = css(SK.deep, 0.5); gg.fill();
  });
  // torso
  const tuck = O.tuck ?? !!O.belt, hem = O.top && O.bottom ? h.yh(suit ? 3.86 : tuck ? 4.22 : 3.95) : null;
  const tRaw = torsoPoly(hem), tP = T(tRaw), tOpen = suit ? T(tRaw.open) : null, tTall = suit ? T(tRaw.tall) : null;
  const bust = fem ? [-1, 1].map(sd => { const p = ctx.torsoPt(h.yh(5.3), sd * 0.45); const r = 0.2 * HU * h.bw * s; return ellipsePts(p[0] + sd * c * 0.03 * HU * s + sn * 0.06 * HU * s, p[1] + 0.02 * HU * s, r * Math.max(0.75, c), r * 0.92, 0, 18); }) : [];
  const torsoAfter = gg => {
    const k = h.k;
    if (fem) for (const sd of [-1, 1]) if (ctx.torsoFrontZ(sd * 0.45) > 0.1) seam(gg, catmull([0.2, 0.32, 0.45, 0.58, 0.68].map((u, i) => ctx.torsoPt(h.yh(5.15 - 0.06 * Math.sin(i / 4 * Math.PI)), sd * u)), false, 3), lw * 0.7, css(O.top ? mixv(topSh, '#000000', 0.15) : SK.deep), 820 + sd, 0.4);
    { // anatomy through skin or a tight top: pecs (with the shadow under them), sternum, abs, the lat/oblique edge
      const mus = h.muscle * (O.top && !O.tight && O.top !== O.bottom ? 0.35 : 1), col = O.top ? mixv(topSh, '#000000', 0.15) : SK.deep, shc = O.top ? topSh : SK.sh;
      const C = pts => catmull(pts.map(([hh, u]) => ctx.torsoPt(h.yh(hh), u)), false, 4);
      const MF = (pts, k, gv = true) => { muscleForm(gg, catmull(pts.map(([hh, u]) => ctx.torsoPt(h.yh(hh), u)), true, 4), O.top || SK.base, L, k * mus, { hi: O.top ? (O.rim || mixv(O.top, '#ffffff', 0.35)) : SK.rim, groove: gv ? lw * 0.85 : 0 }); };
      if (!fem && mus > 0.25) for (const sd of [-1, 1]) {   // pectorals, three rows of abs, lower abs, obliques, serratus
        if (ctx.torsoFrontZ(sd * 0.45) > 0.05) MF([[6.02, sd * 0.05], [6.08, sd * 0.42], [5.92, sd * 0.74], [5.58, sd * 0.84], [5.3, sd * 0.62], [5.2, sd * 0.3], [5.26, sd * 0.05]], 1.0);
        for (const [a0, a1] of [[5.13, 4.92], [4.89, 4.68], [4.65, 4.44]]) if (ctx.torsoFrontZ(sd * 0.17) > 0.05) MF([[a0, sd * 0.045], [a0 + 0.01, sd * 0.29], [a1 + 0.01, sd * 0.27], [a1, sd * 0.045]], 0.75);
        if (ctx.torsoFrontZ(sd * 0.15) > 0.05) MF([[4.4, sd * 0.045], [4.4, sd * 0.25], [4.05, sd * 0.16], [3.98, sd * 0.04]], 0.5);
        if (ctx.torsoFrontZ(sd * 0.75) > 0.0) MF([[5.25, sd * 0.68], [4.9, sd * 0.62], [4.5, sd * 0.56], [4.2, sd * 0.5], [4.15, sd * 0.7], [4.55, sd * 0.84], [5.0, sd * 0.86]], 0.7);
        if (ctx.torsoFrontZ(sd * 0.8) > 0.0) for (let i = 0; i < 3; i++) seam(gg, C([[5.42 - i * 0.16, sd * 0.86], [5.36 - i * 0.16, sd * 0.74]]), lw * 0.6, css(col), 858 + i, 0.4 * mus);
      }
      if (mus > 0.05) for (const sd of [-1, 1]) {
        if (!fem && mus <= 0.25) {
          const pec = [[5.3, sd * 0.04], [5.19, sd * 0.25], [5.19, sd * 0.5], [5.32, sd * 0.72], [5.56, sd * 0.84]];
          const band = C(pec).concat(C(pec.map(([hh, u]) => [hh - 0.07 * (1 - Math.abs(u) * 0.8), u])).reverse());
          path(gg, band); gg.fillStyle = css(shc, 0.45 * mus); gg.fill();
          seam(gg, C(pec), lw * 0.8, css(col), 850 + sd, 0.6 * mus);
          if (mus > 0.45) for (const [hh, w0] of [[4.98, 0.3], [4.76, 0.28], [4.55, 0.26]]) seam(gg, C([[hh, sd * 0.03], [hh - 0.02, sd * w0 * 0.5], [hh + 0.01, sd * w0]]), lw * 0.6, css(col), 852 + sd, 0.35 * mus);
        }
        seam(gg, C([[5.2, sd * 0.88], [4.95, sd * 0.76], [4.62, sd * 0.68], [4.34, sd * 0.62]]), lw * 0.7, css(col), 854 + sd, 0.5 * mus);
      }
      if (!fem && mus > 0.3) { seam(gg, C([[5.75, 0], [5.3, 0]]), lw * 0.6, css(col), 856, 0.3 * mus); seam(gg, C([[5.12, 0], [4.7, 0.005], [4.34, 0]]), lw * 0.7, css(col), 857, 0.45 * mus); }
    }
    if (!O.top) { // bare: collarbones, chest, navel
      for (const sd of [-1, 1]) seam(gg, densify([ctx.torsoPt(h.yh(6.16), sd * 0.08), ctx.torsoPt(h.yh(6.12), sd * 0.4), ctx.torsoPt(h.yh(6.15), sd * 0.78)], false, 4), lw * 0.8, css(SK.deep), 830 + sd, 0.5);
      if (!fem) for (const sd of [-1, 1]) seam(gg, densify([ctx.torsoPt(h.yh(5.3), sd * 0.05), ctx.torsoPt(h.yh(5.22), sd * 0.45), ctx.torsoPt(h.yh(5.5), sd * 0.82)], false, 4), lw * 0.7, css(SK.deep), 835 + sd, 0.4);
      const nv = ctx.torsoPt(h.yh(4.5), 0); path(gg, ellipsePts(nv[0], nv[1], 2.2 * ls, 3.2 * ls, 0, 10)); gg.fillStyle = css(SK.deep, 0.6); gg.fill();
    } else {
      // collar / neckline
      const col = O.collar || 'crew', dk = css(mixv(topSh, '#000000', 0.3));
      if (col === 'v') { const pts = [ctx.torsoPt(h.yh(6.35), -0.27), ctx.torsoPt(h.yh(5.98), 0), ctx.torsoPt(h.yh(6.35), 0.27)]; path(gg, pts); gg.fillStyle = css(SK.base); gg.fill(); ink(gg, densify(pts, false, 4), lw, { col: dk, t0: 0.1, t1: 0.1, seed: 840 }); }
      else if (col === 'crew') { const us = [-0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36]; const outer = us.map(u => ctx.torsoPt(h.yh(6.37 - 0.15 * (1 - (u / 0.36) ** 2)), u)), inner = us.slice().reverse().map(u => ctx.torsoPt(h.yh(6.37 - 0.08 * (1 - (u / 0.36) ** 2)), u * 0.9)); const band = catmull(outer.concat(inner), true, 3); path(gg, band); gg.fillStyle = css(mixv(topCol, '#000000', 0.12)); gg.fill(); ink(gg, catmull(outer, false, 3), lw * 0.8, { col: dk, t0: 0.15, t1: 0.15, seed: 841 }); }
      // a few soft folds at the waist and under the arms
    }
    if (sp.decor) sp.decor(gg, ctx);
  };
  if (O.top && suitLegs) {
    const LG = legPolys(legFirst);
    celGroup(g, [tP, ...bust, ...LG.polys], { base: topCol, sh: topSh, sw: 4.2 * ls, rim: O.rim, rw: O.rim ? 1.8 * ls : 0, L, line: O.line || P.inkCool, lw, seed: 810, basePolys: [tTall, ...bust, ...LG.polys], after: gg => {
      legMuscles(gg, LG.sides, mixv(botSh, '#000000', 0.15), botCol, O.rim || mixv(botCol, '#ffffff', 0.35)); groinLines(gg, mixv(botSh, '#000000', 0.15));
      // the union swallowed the inner leg contours: ink them back from the crotch down past the knee, so the legs stay two legs
      for (const side of LG.sides) {
        const pts = [['th', 0.06], ['th', 0.3], ['th', 0.6], ['th', 0.9], ['sh', 0.1], ['sh', 0.4], ['sh', 0.8]].map(([sg, s0]) => ctx.legPt(side, sg, s0, -0.97));
        ink(gg, catmull(pts, false, 4), lw * 1.4, { col: css(O.line || P.inkCool), t0: 0.12, t1: 0.05, min: 0.15, seed: 760 + (side === 'L' ? 0 : 1) });
      }
      torsoAfter(gg);
    } });
    drawLegs(legFirst, 'feet');
  }
  else if (O.top && suit) celGroup(g, [tP, ...bust], { base: topCol, sh: topSh, sw: 4.2 * ls, rim: O.rim, rw: O.rim ? 1.8 * ls : 0, L, line: O.line || P.inkCool, lw, seed: 810, inkOpen: tOpen, basePolys: [tTall, ...bust], after: torsoAfter });
  else if (O.top) clothCel([tP, ...bust], topCol, topSh, 810, torsoAfter);
  else skinCel([tP, ...bust], 810, torsoAfter);
  // deltoid caps: an arm hanging behind the torso still has its shoulder muscle IN FRONT of the torso's edge, so the
  // shoulder flows from the trapezius over the joint into the arm instead of reading as a separate ball behind the chest
  for (const a of ['L', 'R']) {
    if (order(a) !== 'back' || a === far) continue;
    const A = J['arm' + a], sd = a === 'L' ? -1 : 1, aw = h.armW * HU, ax = [Math.cos(A.a[0]), Math.sin(A.a[0])], on = [ax[1] * sd, -ax[0] * sd];
    const U = (s0, off) => [A.root[0] + ax[0] * h.ua * s0 + on[0] * off * aw, A.root[1] + ax[1] * h.ua * s0 + on[1] * off * aw];
    const mk3 = 1 + 0.12 * h.muscle, trap = J.up([sd * h.shX * 0.72 * J.c, h.shY - 0.04 * HU]);
    const outer = [trap, U(-0.1, 0.08), U(-0.03, 0.24 * mk3), U(0.12, 0.29 * mk3), U(0.3, 0.255), U(0.46, 0.19)];
    const capPts = catmull([...outer, U(0.4, 0.0), U(0.25, -0.06), U(0.1, -0.1), J.up([sd * h.shX * 0.78 * J.c, h.shY + 0.06 * HU])], true, 4);   // stays on the shoulder, not over the chest
    const sleeveOn = O.top && (O.sleeves || 'long') !== 'none', cb = sleeveOn ? topCol : SK.base, cs = sleeveOn ? topSh : SK.sh;
    celGroup(g, [T(capPts)], { base: cb, sh: cs, sw: 0, soft: 0, rim: sleeveOn ? O.rim : SK.rim, rw: (sleeveOn ? (O.rim ? 1.8 : 0) : 1.4) * ls, L, line: sleeveOn ? (O.line || P.inkCool) : SK.line, lw, seed: 870 + sd,
      inkOpen: T(catmull(outer.slice(2), false, 4)), after: gg => muscleForm(gg, T(catmull([U(-0.06, 0.05), U(0.0, 0.26 * mk3), U(0.2, 0.27), U(0.44, 0.17), U(0.3, 0.0), U(0.1, -0.06)], true, 4)), cb, L, 0.9 * h.muscle, { hi: sleeveOn ? (O.rim || mixv(cb, '#ffffff', 0.35)) : SK.rim, groove: lw * 0.8 }) });
  }
  if (legsAfter) drawLegs(legFirst);
  if (sp.decorLegs) sp.decorLegs(g, ctx);
  if (O.belt) { const bl = [-1, -0.5, 0, 0.5, 1].map(u => ctx.torsoPt(h.yh(4.27), u)), bl2 = [1, 0.5, 0, -0.5, -1].map(u => ctx.torsoPt(h.yh(4.12), u)); celGroup(g, [catmull(bl.concat(bl2), true, 2)], { base: O.belt, sh: mixv(O.belt, '#000000', 0.4), sw: 2 * ls, L, line: P.inkCool, lw: lw * 0.8, seed: 849 }); const bk = ctx.torsoPt(h.yh(4.2), 0); path(g, ellipsePts(bk[0], bk[1], 7 * ls, 6 * ls, 0, 10)); g.fillStyle = css('#b8a27a'); g.fill(); }
  if (O.collar === 'high' && O.top) { // a fitted stand collar: hugs the neck up to just under the jaw, flares into the trapezius
    // the top edge rises behind the jaw toward the ears (hidden by the head), so neck, collar and face read as one column
    const [w0, w1] = h.neck, top = h.chinY + 4, back = h.chinY - 0.26 * HU, bot = h.yh(6.24);
    const side = sd => [J.up([sd * w0 * 0.98, back]), J.up([sd * w0 * 1.06, h.chinY - 0.04 * HU]), J.up([sd * w1 * 1.25, lerp(top, bot, 0.7)]), J.up([sd * w1 * 1.9, bot])];
    const Lc = side(-1), Rc = side(1), cp = T(catmull([Lc[0], J.up([0, top]), Rc[0], Rc[1], Rc[2], Rc[3], J.up([0, bot + 6]), Lc[3], Lc[2], Lc[1]], true, 4));
    celGroup(g, [cp], { base: topCol, sh: topSh, sw: 3 * ls, rim: O.rim, rw: O.rim ? 1.4 * ls : 0, L, line: O.line || P.inkCool, lw, seed: 812,
      inkOpen: T(catmull([Lc[3], Lc[2], Lc[1], Lc[0], J.up([0, top]), Rc[0], Rc[1], Rc[2], Rc[3]], false, 4)), after: gg => {
        const jc = TP(J.up([0, top + 8])); softSpot(gg, jc[0], jc[1], w0 * 1.5 * s, w0 * 0.75 * s, 0, '#000000', 0.55);   // the jaw's shadow on the collar
        
      } });
  }
  for (const a of ['L', 'R']) if (order(a) === 'front') drawArm(a);
  if (sp.decorShoulder) for (const a of ['L', 'R']) sp.decorShoulder(g, ctx, a, J['arm' + a], h.armW * HU);
  drawHead(g, hm, hpx, sp, hpose, ctx);
  for (const a of ['L', 'R']) if (order(a) === 'top') drawArm(a);
  if (sp.decorTop) sp.decorTop(g, ctx);
  return ctx;
}
