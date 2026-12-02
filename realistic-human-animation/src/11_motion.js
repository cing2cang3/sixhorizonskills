// ================= MOTION: pose crossfades, additive layers, weighted expressions, springs and follow-through =================
// Ideas from three.js AnimationMixer (crossFade, additive clips, weights) and MathUtils.damp, rebuilt for the 2D rig.
// Every function is a pure function of t: the renderer draws frames out of order in several browsers at once, so a spring
// re-integrates from its start time (cached, so playing forward costs one small step per frame).

// ---------- blending poses ----------
// poseBlend(a, b, k): numbers lerp, arrays per element, objects per key; hand poses ('fist', 'relax', ...) are expanded to
// their curl/spread/thumb numbers so a hand really closes; expressions blend through mixFace; other strings switch at k = 0.5.
function poseBlend(a, b, k) {
  if (k <= 0) return a; if (k >= 1) return b;
  if (a === undefined || a === null) return b; if (b === undefined || b === null) return a;
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, k);
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => poseBlend(v, b[i], k));
  if (typeof a === 'object' && typeof b === 'object') {
    const o = {};
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (/^hand[LR]$/.test(key)) o[key] = handBlend(a[key], b[key], k);
      else if (key === 'expr' || key === 'viseme') o[key] = mixFace(a[key], b[key], k);
      else o[key] = poseBlend(a[key], b[key], k);
    }
    return o;
  }
  return k < 0.5 ? a : b;
}
function handBlend(a, b, k) {
  const A = { ...handPose(a ?? 'relax') }, Bh = { ...handPose(b ?? 'relax') }, ra = A.roll, rb = Bh.roll;
  for (const X of [A, Bh]) { delete X.pose; delete X.roll; }
  const o = poseBlend(A, Bh, k), r = ra === undefined ? rb : rb === undefined ? ra : lerp(ra, rb, k);   // a missing roll takes the other's
  if (r !== undefined) o.roll = r;
  return o;
}
// addPose(base, delta, w): numbers and arrays add (w x delta); use for idle sway, breathing and gestures on top of a pose.
// A key the base does not have counts as 0, so give the base its arm and leg angles first (withDefaults).
function addPose(base, delta, w = 1) {
  if (!delta || w === 0) return base;
  const o = { ...base };
  for (const key in delta) {
    const d = delta[key], b = base[key];
    if (typeof d === 'number') o[key] = (typeof b === 'number' ? b : 0) + d * w;
    else if (Array.isArray(d)) o[key] = (Array.isArray(b) ? b : d.map(() => 0)).map((v, i) => v + (d[i] || 0) * w);
    else if (d && typeof d === 'object' && key !== 'L') o[key] = addPose(b || {}, d, w);
  }
  return o;
}
// the standing defaults written out, so additive layers have something to add to
function withDefaults(h, pose = {}) { const p = standPose(h, pose); return { turn: 0, lean: 0, weight: 0, tilt: 0, nod: 0, breath: 0, ...p, headTurn: p.headTurn ?? p.turn ?? 0 }; }

// ---------- a pose track: keyed poses that crossfade (like AnimationAction.crossFadeTo) ----------
// keys: [{ t, pose, fade = 0.4, ease = E.io2 }]; pose may be an object or a function of t (a cycle, a live reach), and a
// crossfade between two functions blends two moving clips. Interrupting a fade blends from wherever the track was.
function poseTrack(keys) {
  const at = (i, t) => {
    const K = keys[i], cur = typeof K.pose === 'function' ? K.pose(t) : K.pose;
    if (i === 0) return cur;
    const u = (t - K.t) / (K.fade ?? 0.4);
    return u >= 1 ? cur : poseBlend(at(i - 1, t), cur, (K.ease || E.io2)(clamp(u)));
  };
  return t => { let i = 0; while (i + 1 < keys.length && t >= keys[i + 1].t) i++; return at(i, t); };
}

// ---------- additive layers ----------
// idle life: weight shifts, a little sway, breathing, micro head moves, arms drifting with the breath. amt 0..1.
function idleLayer(t, o = {}) {
  const a = o.amt ?? 1, s = o.seed ?? 1, br = Math.sin(t * TAU / (o.breathPeriod ?? 3.6));
  return { lean: 0.012 * a * n1(t * 0.35, s), weight: 0.12 * a * n1(t * 0.18, s + 1), tilt: 0.025 * a * n1(t * 0.4, s + 2), nod: 0.02 * a * n1(t * 0.5, s + 3) + 0.008 * br,
    headTurn: 0.035 * a * n1(t * 0.3, s + 4), breath: 0.5 + 0.5 * br,
    armL: [0.025 * a * n1(t * 0.3, s + 5) - 0.01 * br, 0.03 * a * n1(t * 0.33, s + 6)], armR: [0.025 * a * n1(t * 0.31, s + 7) + 0.01 * br, 0.03 * a * n1(t * 0.29, s + 8)] };
}
// gestures as additive deltas with their own envelope: 'nod', 'shake', 'sigh', 'flinch', 'lookAround'
function gestureLayer(t, t0, type, amt = 1) {
  const u = t - t0; if (u < 0) return null;
  const env = (d, a = 0.15, r = 0.3) => clamp(u / a) * (1 - clamp((u - d + r) / r));
  switch (type) {
    case 'nod': { const d = 0.9; if (u > d) return null; return { nod: -0.14 * amt * Math.sin(u / d * TAU * 1.5) * env(d) }; }
    case 'shake': { const d = 1.1; if (u > d) return null; return { headTurn: 0.22 * amt * Math.sin(u / d * TAU * 2) * env(d) }; }
    case 'sigh': { const d = 1.8; if (u > d) return null; const k = Math.sin(clamp(u / d) * Math.PI); return { breath: 0.8 * amt * k, nod: -0.06 * amt * k * clamp((u - 0.6) / 0.6), lean: 0.015 * amt * k }; }
    case 'flinch': { const d = 0.7; if (u > d) return null; const k = E.out3(clamp(u / 0.08)) * (1 - E.io2(clamp((u - 0.1) / 0.6))); return { lean: -0.05 * amt * k, nod: 0.1 * amt * k, tilt: 0.04 * amt * k, armL: [-0.15 * amt * k, -0.3 * amt * k], armR: [0.15 * amt * k, 0.3 * amt * k] }; }
    case 'lookAround': { const d = 2.4; if (u > d) return null; return { headTurn: 0.3 * amt * Math.sin(u / d * TAU) * env(d, 0.3, 0.4), look: [0.6 * amt * Math.sin(u / d * TAU) * env(d, 0.2, 0.3), 0] }; }
  }
  return null;
}

// ---------- expressions with weights ----------
// faceBlend({ determined: 0.7, angry: 0.3, smile: 0.1 }): a weighted sum of expression shapes (neutral is all zeros),
// so two feelings can sit on a face at once; pass the result as pose.expr
function faceBlend(weights) {
  const o = {};
  for (const name in weights) {
    const w = weights[name], f = faceOf(name);
    for (const key in f) { const v = f[key];
      if (Array.isArray(v) || Array.isArray(o[key])) { const A = Array.isArray(o[key]) ? o[key] : [o[key] || 0, o[key] || 0], V = Array.isArray(v) ? v : [v, v]; o[key] = A.map((x, i) => x + V[i] * w); }
      else o[key] = (o[key] || 0) + v * w; }
  }
  if (o.teeth !== undefined) o.teeth = o.teeth > 0.35 ? 1 : 0;
  return o;
}

// ---------- springs, damping, follow-through ----------
// spring(key, target, t, { f, z, t0 }): a damped spring chasing target(t). f = frequency in Hz (higher = snappier),
// z = damping (1 = no overshoot, 0.3-0.5 = a little settle). key names the spring; t0 = when it starts (it starts at rest on the target).
const _SPR = new Map();
function spring(key, target, t, o = {}) {
  const f = o.f ?? 2.5, z = o.z ?? 0.5, t0 = o.t0 ?? 0, dt = 1 / 240, w = TAU * f;
  if (t <= t0) return target(t);
  let S = _SPR.get(key);
  if (!S || S.t0 !== t0 || S.f !== f || S.z !== z || t < S.t) { S = { t: t0, t0, f, z, x: target(t0), v: 0 }; _SPR.set(key, S); }
  while (S.t + dt <= t + 1e-9) { const a = w * w * (target(S.t) - S.x) - 2 * z * w * S.v; S.v += a * dt; S.x += S.v * dt; S.t += dt; }
  return S.x;
}
// the same for an array (an arm's two angles): one spring per element
function springV(key, target, t, o = {}) { const n = target(o.t0 ?? 0).length; return Array.from({ length: n }, (_, i) => spring(key + ':' + i, s => target(s)[i], t, o)); }
// exponential follow (MathUtils.damp over time): lambda 2 = lazy, 8 = snappy; never overshoots
function damped(key, target, t, lambda = 4, t0 = 0) { return spring(key, target, t, { f: lambda / TAU, z: 1, t0 }); }
// rate of change of a signal (per second), for driving follow-through from motion
function vel(fn, t, h = 1 / 48) { return (fn(t + h) - fn(t - h)) / (2 * h); }
// hair that trails the head: turning one way pushes the hair the other way, then it settles (pose.wind is signed)
function hairFollow(key, headTurnFn, t, o = {}) {
  const base = o.base ?? 0.2, k = o.k ?? 0.35;
  return base + spring(key, s => -k * clamp(vel(headTurnFn, s) * 0.5, -2, 2), t, { f: o.f ?? 1.6, z: o.z ?? 0.35, t0: o.t0 ?? 0 });
}
// overlap: a part that follows another a little late (a cuff, a cape tip, the far arm in a swing)
function lagged(fn, t, d = 0.08) { return fn(t - d); }
