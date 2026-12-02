// ================= STAGE 3D: the multiplane camera in real perspective (three.js), with per-layer depth of field, aerial
// fog, selective bloom, 3D particles and a final grade. Layers are still drawn with the 2D kit and the rig; three.js only
// places them in depth, moves the camera and does the optics. Needs window.THREE from src/00a_three.js (tools/three_vendor.sh).
//
// Depth k: 1 = the subject plane, 2 = twice as far, 0.5 = halfway to the lens. At rest every layer maps exactly onto the
// frame, so a layer's draw(g) uses ordinary frame coordinates (0..W, 0..H) like any 2D shot; depth only matters once the
// camera moves (a layer at depth k slides 1/k as far as the subject plane) and for blur and fog.
//
//   const st = makeStage({ fov: 40 });
//   st.layer('sky',  6,   g => plateDraw(g, S.sky), { static: true, bloom: 0.35 });
//   st.layer('town', 2.2, g => plateDraw(g, S.town), { static: true, bloom: 0.5 });
//   st.layer('hero', 1,   g => drawHuman(g, KAEL, 520, 1780, 1.36, pose), { glow: true, bloom: 0.15 });
// Bloom is selective two ways: per layer (bloom = weight of a bright, saturated pass; white paint barely glows) and, with
// { glow: true }, a mask: every glowLine drawn into that layer also marks the mask, and only marked lines glow strongly
// (glowW, default 2.6). Power lines, eyes, screens: draw them with glowLine, or mark them yourself with glowMark(g, pts, w, k, col).
//   st.particles('dust', PARTS.dust({ n: 160, seed: 3, k: [0.6, 3] }));
//   st.render(g, t, { x, y, dolly, zoom, pan, tilt, roll, shake, focus: 1, aperture: 10,
//                     fog: { col: '#1a2050', near: 1.5, far: 6, max: 0.45 }, bloom: 1, grade: { ... } });
const STAGE_GL = { r: null };
function stageRenderer() {
  const T = THREE, pw = Math.round(W * SC), ph = Math.round(H * SC);
  if (STAGE_GL.r && STAGE_GL.pw === pw) return STAGE_GL;
  T.ColorManagement.enabled = false;                       // values pass through untouched, exactly like the 2D canvas
  const canvas = document.createElement('canvas'); canvas.width = pw; canvas.height = ph;
  const r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, premultipliedAlpha: true });
  r.outputColorSpace = T.LinearSRGBColorSpace; r.setPixelRatio(1); r.setSize(pw, ph, false); r.autoClear = true;
  const rt = (w, h, half) => new T.WebGLRenderTarget(w, h, { type: half ? T.HalfFloatType : T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false });
  const q4 = [Math.round(pw / 4), Math.round(ph / 4)], q8 = [Math.round(pw / 8), Math.round(ph / 8)];
  const S = { r, canvas, pw, ph, col: rt(pw, ph), glow: rt(...q4, true), a4: rt(...q4, true), b4: rt(...q4, true), a8: rt(...q8, true), b8: rt(...q8, true) };
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  S.blur = new T.ShaderMaterial({ uniforms: { tex: { value: null }, dir: { value: new T.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tex, vUv).rgb * 0.2270;
        c += (texture2D(tex, vUv + dir * 1.3846).rgb + texture2D(tex, vUv - dir * 1.3846).rgb) * 0.3162;
        c += (texture2D(tex, vUv + dir * 3.2308).rgb + texture2D(tex, vUv - dir * 3.2308).rgb) * 0.0703;
        gl_FragColor = vec4(c, 1.); }` });
  S.copy = new T.ShaderMaterial({ uniforms: { tex: { value: null } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: 'uniform sampler2D tex; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tex, vUv).rgb, 1.); }' });
  S.comp = new T.ShaderMaterial({ vertexShader: vs, depthTest: false, depthWrite: false, uniforms: {
      tCol: { value: null }, tB1: { value: null }, tB2: { value: null }, uBloom: { value: 1 }, uExp: { value: 1 }, uCon: { value: 1 }, uSat: { value: 1 },
      uSh: { value: new T.Vector3() }, uHi: { value: new T.Vector3() }, uVig: { value: 0 }, uAsp: { value: pw / ph } },
    fragmentShader: `uniform sampler2D tCol, tB1, tB2; uniform float uBloom, uExp, uCon, uSat, uVig, uAsp; uniform vec3 uSh, uHi; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tCol, vUv).rgb;
        vec3 b = (texture2D(tB1, vUv).rgb * 0.7 + texture2D(tB2, vUv).rgb * 0.9) * uBloom;
        c = 1. - (1. - c) * (1. - clamp(b, 0., 1.));               // screen: light adds without blowing the picture out
        c *= uExp;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, uSat);
        c = (c - 0.5) * uCon + 0.5;
        c += uSh * (1. - smoothstep(0., 0.55, l)) + uHi * smoothstep(0.45, 1., l);   // split toning
        vec2 q = vUv - 0.5; q.x *= uAsp; c *= 1. - uVig * smoothstep(0.3, 0.85, length(q) * 1.25);
        gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }` });
  S.quad = new T.Mesh(new T.PlaneGeometry(2, 2), S.copy); S.qs = new T.Scene(); S.qs.add(S.quad); S.qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  S.pass = (mat, target) => { S.quad.material = mat; r.setRenderTarget(target); r.render(S.qs, S.qc); };
  STAGE_GL.r = r; Object.assign(STAGE_GL, S);
  return STAGE_GL;
}
const LAYER_FS = `uniform sampler2D map, maskMap; uniform vec2 uTexel; uniform float uCoc, uFogK, uMode, uGlowW, uThr, uOp, uMaskOn, uMaskW; uniform vec3 uFog; varying vec2 vUv;
  void main(){
    vec4 c;
    if (uCoc < 0.6) c = texture2D(map, vUv);
    else { c = vec4(0.); for (int i = 0; i < 24; i++) { float fi = float(i); float rr = sqrt((fi + 0.5) / 24.) * uCoc; float a = fi * 2.39996;
      c += texture2D(map, vUv + vec2(cos(a), sin(a)) * rr * uTexel); } c /= 24.; }        // golden-angle disc = a lens bokeh, not a box blur
    c.rgb = mix(c.rgb, uFog * c.a, uFogK);                                                  // premultiplied: fog only where the layer is
    c *= uOp;
    if (uMode > 0.5) { vec3 u = c.a > 0.001 ? c.rgb / c.a : vec3(0.); float m = max(u.r, max(u.g, u.b)), s = m - min(u.r, min(u.g, u.b));
      float k = clamp((m - uThr) / (1. - uThr), 0., 1.); k = k * k * (0.25 + 1.2 * s) * uGlowW; c.rgb = u * k * c.a;
      // the glow mask (marked by glowLine while the layer drew) glows in the line's own colour, only where the layer shows
      // something bright there: a dark part drawn over a marked line later (an arm across the chest) hides its glow
      if (uMaskOn > 0.5) c.rgb += texture2D(maskMap, vUv).rgb * uMaskW * smoothstep(0.12, 0.5, m) * c.a; }
    gl_FragColor = c; }`;
const PART_VS = `attribute float size; attribute float alpha; attribute vec3 color; uniform float uScale; varying float vA; varying vec3 vC;
  void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(size * uScale / -mv.z, 1., 250.); vA = alpha; vC = color; }`;
const PART_FS = `uniform float uMode, uGlowW; varying float vA; varying vec3 vC;
  void main(){ float r = length(gl_PointCoord - 0.5) * 2.; float a = smoothstep(1., 0., r); a *= a * vA; if (uMode > 0.5) a *= uGlowW; gl_FragColor = vec4(vC * a, 0.); }`;

function makeStage(o = {}) {
  const T = THREE, G = stageRenderer(), fov0 = o.fov ?? 40, d0 = H / (2 * Math.tan(fov0 / 2 * Math.PI / 180));
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(fov0, W / H, 1, d0 * 200); camera.rotation.order = 'YXZ';
  const M = o.margin ?? 1.06, cw = Math.ceil(G.pw * M), ch = Math.ceil(G.ph * M), items = [];
  const st = { d0, camera, scene, items, cw, ch };
  // a layer: draw(g, info) in frame coordinates; static layers are redrawn only when their visible window changes
  st.layer = (name, k, draw, lo = {}) => {
    const canvasTex = c0 => { const tx = new T.CanvasTexture(c0); tx.premultiplyAlpha = true; tx.colorSpace = T.NoColorSpace; tx.generateMipmaps = false; tx.minFilter = tx.magFilter = T.LinearFilter; return tx; };
    const c = mk(cw, ch), g = c.getContext('2d'), tex = canvasTex(c);
    const mc = lo.glow ? mk(cw, ch) : null, mg = mc && mc.getContext('2d'), mtex = mc ? canvasTex(mc) : null;
    const mat = new T.ShaderMaterial({ uniforms: { map: { value: tex }, maskMap: { value: mtex || tex }, uMaskOn: { value: mc ? 1 : 0 }, uMaskW: { value: lo.glowW ?? 2.6 },
        uTexel: { value: new T.Vector2(1 / cw, 1 / ch) }, uCoc: { value: 0 }, uFogK: { value: 0 },
        uFog: { value: new T.Vector3() }, uMode: { value: 0 }, uGlowW: { value: lo.bloom ?? 0 }, uThr: { value: lo.thr ?? 0.55 }, uOp: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: LAYER_FS,
      transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor });
    const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), mat); mesh.frustumCulled = false; scene.add(mesh);
    const L = { kind: 'layer', name, k, draw, o: lo, c, g, tex, mc, mg, mtex, mat, mesh, key: '', order: items.length };
    items.push(L); return L;
  };
  // particles: fn(i, t) -> { x, y, k, size, a, col } in frame px at depth k (or null to hide); n of them; drawn additively and glowing
  st.particles = (name, P, lo = {}) => {
    const n = P.n, geo = new T.BufferGeometry();
    for (const [a, s] of [['position', 3], ['size', 1], ['alpha', 1], ['color', 3]]) geo.setAttribute(a, new T.BufferAttribute(new Float32Array(n * s), s));
    const mat = new T.ShaderMaterial({ uniforms: { uScale: { value: d0 * SC }, uMode: { value: 0 }, uGlowW: { value: lo.bloom ?? 1 } }, vertexShader: PART_VS, fragmentShader: PART_FS,
      transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
    const it = { kind: 'parts', name, P, geo, mat, mesh: pts, k: lo.k ?? (P.k ? (P.k[0] + P.k[1]) / 2 : 1), order: items.length };
    items.push(it); return it;
  };
  const world = (px, py, k) => [(px - W / 2) * k, (H / 2 - py) * k, -k * d0];
  // the part of a layer's plane the camera can see, in that layer's frame px, widened to the canvas aspect
  const windowOf = k => {
    const zP = -k * d0, cp = camera.position, xs = [], ys = [];
    for (const [nx, ny] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const v = new T.Vector3(nx * 1.03, ny * 1.03, 0.5).unproject(camera).sub(cp);
      if (v.z >= -1e-6) return null;
      const s = (zP - cp.z) / v.z; xs.push((cp.x + v.x * s) / k + W / 2); ys.push(H / 2 - (cp.y + v.y * s) / k);
    }
    let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const asp = cw / ch, w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const ww = Math.max(w, h * asp), hh = ww / asp; return [cx - ww / 2, cy - hh / 2, ww, hh];
  };
  st.render = (g, t, C = {}) => {
    const zoom = C.zoom ?? 1, sh = C.shake ?? 0;
    const shx = sh ? sh * n1(t * 7.3, 401) + sh * 0.5 * n1(t * 17, 402) : 0, shy = sh ? sh * n1(t * 6.1, 403) + sh * 0.5 * n1(t * 15, 404) : 0;
    camera.fov = 2 * Math.atan(Math.tan(fov0 / 2 * Math.PI / 180) / zoom) * 180 / Math.PI;
    camera.position.set((C.x ?? 0) + shx, -((C.y ?? 0) + shy), -(C.dolly ?? 0) * d0);
    camera.rotation.set(C.tilt ?? 0, -(C.pan ?? 0), C.roll ?? 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    const focus = C.focus ?? 1, ap = C.aperture ?? 0, fog = C.fog, fc = fog ? hx(fog.col) : [0, 0, 0];
    for (const it of items) {
      if (it.kind === 'parts') {
        const pos = it.geo.attributes.position.array, sz = it.geo.attributes.size.array, al = it.geo.attributes.alpha.array, co = it.geo.attributes.color.array;
        for (let i = 0; i < it.P.n; i++) {
          const p = it.P.at(i, t);
          if (!p || p.a <= 0) { al[i] = 0; continue; }
          const w3 = world(p.x, p.y, p.k); pos[i * 3] = w3[0]; pos[i * 3 + 1] = w3[1]; pos[i * 3 + 2] = w3[2];
          sz[i] = p.size * p.k; al[i] = p.a; const cc = hx(p.col || '#ffffff'); co[i * 3] = cc[0] / 255; co[i * 3 + 1] = cc[1] / 255; co[i * 3 + 2] = cc[2] / 255;
        }
        for (const a of ['position', 'size', 'alpha', 'color']) it.geo.attributes[a].needsUpdate = true;
        it.mesh.renderOrder = -it.k * 1000 + it.order; continue;
      }
      const win = windowOf(it.k) || [-W, -H, W * 3, H * 3], [x0, y0, ww, hh] = win, dens = cw / ww;
      const key = win.map(v => Math.round(v * 4)).join(',');
      if (!it.o.static || key !== it.key) {
        it.g.setTransform(1, 0, 0, 1, 0, 0); it.g.clearRect(0, 0, cw, ch);
        it.g.setTransform(dens, 0, 0, dens, -x0 * dens, -y0 * dens);
        if (it.mg) { it.mg.setTransform(1, 0, 0, 1, 0, 0); it.mg.clearRect(0, 0, cw, ch); window.GLOW_SINK = it.mg; }
        it.g.save(); it.draw(it.g, { t, k: it.k, win, dens }); it.g.restore();
        window.GLOW_SINK = null; if (it.mtex) it.mtex.needsUpdate = true;
        it.tex.needsUpdate = true; it.key = key;
      }
      const c3 = world(x0 + ww / 2, y0 + hh / 2, it.k);
      it.mesh.position.set(c3[0], c3[1], c3[2]); it.mesh.scale.set(ww * it.k, hh * it.k, 1);
      it.mesh.renderOrder = -it.k * 1000 + it.order;
      // circle of confusion in screen px (aperture = blur at infinity, in frame px), converted to this canvas's px
      const cocScreen = ap * Math.abs(it.k - focus) / it.k * (it.o.dof ?? 1);
      const span = new T.Vector3(c3[0] - ww * it.k / 2, c3[1], c3[2]).project(camera).x, span2 = new T.Vector3(c3[0] + ww * it.k / 2, c3[1], c3[2]).project(camera).x;
      const screenW = Math.abs(span2 - span) / 2 * W;
      it.mat.uniforms.uCoc.value = Math.min(40, cocScreen * cw / Math.max(1, screenW * SC) * SC);
      const fk = fog ? (fog.max ?? 0.5) * sstep(clamp((it.k - (fog.near ?? 1.5)) / ((fog.far ?? 6) - (fog.near ?? 1.5)))) * (it.o.fog ?? 1) : 0;
      it.mat.uniforms.uFogK.value = fk; it.mat.uniforms.uFog.value.set(fc[0] / 255, fc[1] / 255, fc[2] / 255);
      it.mat.uniforms.uOp.value = typeof it.o.opacity === 'function' ? it.o.opacity(t) : (it.o.opacity ?? 1);
      if (typeof it.o.bloom === 'function') it.mat.uniforms.uGlowW.value = it.o.bloom(t);
    }
    const r = G.r; r.setClearColor(0x000000, 1);
    const mode = m => { for (const it of items) it.mat.uniforms.uMode.value = m; };
    mode(0); r.setRenderTarget(G.col); r.render(scene, camera);
    const bl = C.bloom ?? 1;
    if (bl > 0) {
      mode(1); r.setRenderTarget(G.glow); r.render(scene, camera); mode(0);
      const blur = (src, a, b, w, h, rad) => { G.blur.uniforms.tex.value = src; G.blur.uniforms.dir.value.set(rad / w, 0); G.pass(G.blur, a); G.blur.uniforms.tex.value = a.texture; G.blur.uniforms.dir.value.set(0, rad / h); G.pass(G.blur, b); };
      blur(G.glow.texture, G.a4, G.b4, G.a4.width, G.a4.height, 1.6); blur(G.b4.texture, G.a4, G.b4, G.a4.width, G.a4.height, 2.6);
      G.copy.uniforms.tex.value = G.b4.texture; G.pass(G.copy, G.a8);
      blur(G.a8.texture, G.b8, G.a8, G.a8.width, G.a8.height, 2.2); blur(G.a8.texture, G.b8, G.a8, G.a8.width, G.a8.height, 3.5);
    }
    const gr = { exposure: 1, contrast: 1, saturation: 1, shadows: [0, 0, 0], highlights: [0, 0, 0], vignette: 0, ...(C.grade || {}) }, U = G.comp.uniforms;
    U.tCol.value = G.col.texture; U.tB1.value = G.b4.texture; U.tB2.value = G.a8.texture; U.uBloom.value = bl > 0 ? bl : 0;
    U.uExp.value = gr.exposure; U.uCon.value = gr.contrast; U.uSat.value = gr.saturation; U.uSh.value.set(...gr.shadows); U.uHi.value.set(...gr.highlights); U.uVig.value = gr.vignette;
    G.pass(G.comp, null);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(G.canvas, 0, 0, g.canvas.width, g.canvas.height); g.restore();
  };
  return st;
}
// mark a glow on the layer being drawn (no-op outside a { glow: true } layer); k 0..1 = strength
function glowMark(g, pts, w, k = 1, col = '#ffe2a0') { const s = window.GLOW_SINK; if (!s) return; s.setTransform(g.getTransform()); ink(s, pts, w, { col: css(col, clamp(0.25 + 0.75 * k)), t0: 0.05, t1: 0.05, min: 0.7, seed: 7 }); }
// a frame-px point on the subject plane (depth k) -> screen px for the camera last rendered: pin 2D overlays (cards) to 3D things
function stageToScreen(st, px, py, k = 1) {
  const v = new THREE.Vector3((px - W / 2) * k, (H / 2 - py) * k, -k * st.d0).project(st.camera);
  return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H];
}

// ---------- particle presets: pure functions of t (frames render out of order), positions in frame px at depth k ----------
const PARTS = {
  // floating motes in the light: slow drift, gentle twinkle
  dust: (o = {}) => { const n = o.n ?? 150, r = RNG(o.seed ?? 1), R = Array.from({ length: n }, () => [r(), r(), r(), r(), r()]), [k0, k1] = o.k ?? [0.6, 3];
    return { n, k: [k0, k1], at: (i, t) => { const q = R[i], k = lerp(k0, k1, q[2]);
      return { x: ((q[0] * 1.3 - 0.15) * W + 40 * Math.sin(t * 0.3 + q[3] * 9) + t * 12 * (q[4] - 0.3)) , y: ((q[1] * 1.2 - 0.1) * H + 30 * Math.sin(t * 0.25 + q[4] * 7) - t * 8 * q[3]), k,
        size: (o.size ?? 5) * (0.5 + q[3]), a: (o.a ?? 0.35) * (0.5 + 0.5 * Math.sin(t * (1 + q[4] * 2) + q[0] * 20)), col: o.col ?? '#cfd6ff' }; } }; },
  // sparks rising from a source (x, y at depth k), with sideways wobble, fading as they climb; rate = how many are alive
  embers: (o = {}) => { const n = o.n ?? 120, r = RNG(o.seed ?? 2), R = Array.from({ length: n }, () => [r(), r(), r(), r(), r()]);
    const life = o.life ?? 2.2, src = o.at, spread = o.spread ?? 120, rise = o.rise ?? 260, on = o.on ?? (() => 1);
    return { n, k: [o.k ?? 1, o.k ?? 1], at: (i, t) => { const q = R[i], ph = ((t / life + q[0]) % 1), born = t - ph * life, s = src(born);
      const k = (o.k ?? 1) + (q[4] - 0.5) * (o.kSpread ?? 0.3), e = on(born); if (e <= 0) return null;
      return { x: s[0] + (q[1] - 0.5) * spread + 40 * Math.sin(ph * 6 + q[2] * 9) * ph, y: s[1] - ph * rise * (0.6 + 0.8 * q[3]), k,
        size: (o.size ?? 7) * (1 - ph * 0.7) * (0.6 + q[2] * 0.8), a: e * Math.sin(ph * Math.PI) * (o.a ?? 0.9), col: o.col ?? '#ffd88a' }; } }; },
  // energy drawn in: particles spiral from a ring into a point between t0 and t1 (gathering power)
  gather: (o = {}) => { const n = o.n ?? 160, r = RNG(o.seed ?? 3), R = Array.from({ length: n }, () => [r(), r(), r(), r()]), [t0, t1] = o.t;
    return { n, k: [o.k ?? 1, o.k ?? 1], at: (i, t) => { const q = R[i], s0 = t0 + q[0] * (t1 - t0) * 0.7, u = clamp((t - s0) / (o.travel ?? 0.6)); if (u <= 0 || u >= 1) return null;
      const c = o.to(t), rad = (o.radius ?? 380) * (0.6 + 0.6 * q[1]) * (1 - E.in2(u)), a = q[2] * TAU + u * (o.twist ?? 2.4);
      return { x: c[0] + Math.cos(a) * rad, y: c[1] + Math.sin(a) * rad * 0.7, k: (o.k ?? 1) + (q[3] - 0.5) * 0.2, size: (o.size ?? 6) * (0.6 + u), a: Math.sin(u * Math.PI) * 0.95, col: o.col ?? '#ffe2a0' }; } }; },
  // a burst outward from a point at time tb (impact, a power released)
  burst: (o = {}) => { const n = o.n ?? 140, r = RNG(o.seed ?? 4), R = Array.from({ length: n }, () => [r(), r(), r(), r()]), tb = o.tb, dur = o.dur ?? 1.1;
    return { n, k: [o.k ?? 1, o.k ?? 1], at: (i, t) => { const u = (t - tb) / (dur * (0.6 + 0.6 * R[i][3])); if (u <= 0 || u >= 1) return null;
      const q = R[i], c = o.from, a = q[0] * TAU, sp = (o.speed ?? 520) * (0.3 + q[1]), d = sp * (1 - Math.pow(1 - u, 2.2));
      return { x: c[0] + Math.cos(a) * d, y: c[1] + Math.sin(a) * d * 0.8 + 120 * u * u * (o.gravity ?? 1), k: (o.k ?? 1) + (q[2] - 0.5) * 0.35,
        size: (o.size ?? 8) * (1 - u * 0.6), a: (1 - u) * (o.a ?? 1), col: o.col ?? '#ffe7b0' }; } }; },
};
