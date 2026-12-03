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
  const S = { r, canvas, pw, ph, col: rt(pw, ph), glow: rt(...q4, true), a4: rt(...q4, true), b4: rt(...q4, true), a8: rt(...q8, true), b8: rt(...q8, true), rays: rt(...q4, true) };
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  S.blur = new T.ShaderMaterial({ uniforms: { tex: { value: null }, dir: { value: new T.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tex, vUv).rgb * 0.2270;
        c += (texture2D(tex, vUv + dir * 1.3846).rgb + texture2D(tex, vUv - dir * 1.3846).rgb) * 0.3162;
        c += (texture2D(tex, vUv + dir * 3.2308).rgb + texture2D(tex, vUv - dir * 3.2308).rgb) * 0.0703;
        gl_FragColor = vec4(c, 1.); }` });
  S.copy = new T.ShaderMaterial({ uniforms: { tex: { value: null } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: 'uniform sampler2D tex; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tex, vUv).rgb, 1.); }' });
  S.raysMat = new T.ShaderMaterial({ uniforms: { tex: { value: null }, uC: { value: new T.Vector2() }, uDecay: { value: 0.95 }, uLen: { value: 0.9 } }, vertexShader: vs, fragmentShader: RAYS_FS, depthTest: false, depthWrite: false });
  S.comp = new T.ShaderMaterial({ vertexShader: vs, depthTest: false, depthWrite: false, uniforms: {
      tCol: { value: null }, tB1: { value: null }, tB2: { value: null }, tRays: { value: null }, uBloom: { value: 1 }, uExp: { value: 1 }, uCon: { value: 1 }, uSat: { value: 1 },
      uSh: { value: new T.Vector3() }, uHi: { value: new T.Vector3() }, uVig: { value: 0 }, uAsp: { value: pw / ph },
      uTone: { value: 0 }, uWhite: { value: 0.6 }, uGrain: { value: 0 }, uCA: { value: 0 }, uTime: { value: 0 }, uRays: { value: 0 }, uRaysCol: { value: new T.Vector3(1, 1, 1) } },
    fragmentShader: `uniform sampler2D tCol, tB1, tB2, tRays; uniform float uBloom, uExp, uCon, uSat, uVig, uAsp, uTone, uWhite, uGrain, uCA, uTime, uRays; uniform vec3 uSh, uHi, uRaysCol; varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0., 1.); }   // Narkowicz fit of ACES filmic
      float hsh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 c = texture2D(tCol, vUv).rgb;
        if (uCA > 0.) { vec2 d = (vUv - 0.5) * uCA * 0.0035; c.r = texture2D(tCol, vUv + d).r; c.b = texture2D(tCol, vUv - d).b; }   // lens fringing toward the edges
        vec3 b = (texture2D(tB1, vUv).rgb * 0.7 + texture2D(tB2, vUv).rgb * 0.9) * uBloom + texture2D(tRays, vUv).rgb * uRays * uRaysCol;
        if (uTone > 0.5) {   // filmic: light adds in linear, the shoulder rolls highlights off instead of clipping; white stays white
          vec3 l = pow(c, vec3(2.2)) * uExp + pow(b, vec3(2.2)) * 1.4;
          c = pow(aces(l * uWhite) / aces(vec3(uWhite)), vec3(1. / 2.2));
        } else {
          c = 1. - (1. - c) * (1. - clamp(b, 0., 1.));               // screen: light adds without blowing the picture out
          c *= uExp; }
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, uSat);
        c = (c - 0.5) * uCon + 0.5;
        c += uSh * (1. - smoothstep(0., 0.55, l)) + uHi * smoothstep(0.45, 1., l);   // split toning
        vec2 q = vUv - 0.5; q.x *= uAsp; c *= 1. - uVig * smoothstep(0.3, 0.85, length(q) * 1.25);
        if (uGrain > 0.) { float l2 = dot(c, vec3(0.299, 0.587, 0.114)); c += (hsh(gl_FragCoord.xy + fract(uTime * 7.31) * 517.) - 0.5) * uGrain * (1.2 - l2); }  // film grain, seeded by the frame time
        gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }` });
  S.quad = new T.Mesh(new T.PlaneGeometry(2, 2), S.copy); S.qs = new T.Scene(); S.qs.add(S.quad); S.qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  S.pass = (mat, target) => { S.quad.material = mat; r.setRenderTarget(target); r.render(S.qs, S.qc); };
  STAGE_GL.r = r; Object.assign(STAGE_GL, S);
  return STAGE_GL;
}
const LAYER_FS = `uniform sampler2D map, maskMap; uniform vec2 uTexel; uniform float uCoc, uFogK, uFogH, uMode, uGlowW, uThr, uOp, uMaskOn, uMaskW; uniform vec3 uFog; varying vec2 vUv;
  uniform float uClipV, uRel, uRelR, uKeyK, uFillK, uRimK, uRimW; uniform vec3 uKeyDir, uKeyCol, uSky, uGround, uRimCol; uniform vec2 uRimDir;
  void main(){
    if (vUv.y < uClipV) discard;                                                              // below the ground plane at this depth
    vec4 c;
    if (uCoc < 0.6) c = texture2D(map, vUv);
    else { c = vec4(0.); for (int i = 0; i < 24; i++) { float fi = float(i); float rr = sqrt((fi + 0.5) / 24.) * uCoc; float a = fi * 2.39996;
      c += texture2D(map, vUv + vec2(cos(a), sin(a)) * rr * uTexel); } c /= 24.; }        // golden-angle disc = a lens bokeh, not a box blur
    if (uRel > 0.5 && c.a > 0.003) {
      // relight a flat card: normals from the silhouette (alpha gradient at two radii), so the edges turn away like a
      // round body; then key light (half-lambert), sky/ground hemisphere fill and a fresnel rim in the scene's colours
      vec2 gr = vec2(0.); float sum = 0.;
      for (int i = 0; i < 8; i++) { float a = float(i) * 0.785398; vec2 d = vec2(cos(a), sin(a));
        float a1 = texture2D(map, vUv + d * uRelR * uTexel).a, a2 = texture2D(map, vUv + d * uRelR * 2.2 * uTexel).a;
        gr += d * (a1 + 0.6 * a2); sum += a1 + a2; }
      vec2 nxy = -gr / 4.8; float e = clamp(length(nxy), 0., 0.98);
      vec3 n = vec3(e > 0.001 ? normalize(nxy) * e : vec2(0.), sqrt(1. - e * e));
      float w = dot(n, uKeyDir) * 0.5 + 0.5;
      vec3 un = c.rgb / c.a;
      vec3 lit = un * mix(vec3(1.), uKeyCol, uKeyK * 0.45) * mix(1., 0.7 + 0.5 * w, uKeyK);
      lit += mix(uGround, uSky, n.y * 0.5 + 0.5) * uFillK * 0.22 * (1. - w);
      float rim = pow(e, uRimW) * max(0., dot(e > 0.001 ? normalize(nxy) : vec2(0.), uRimDir));
      lit += uRimCol * uRimK * rim;
      c.rgb = lit * c.a; }
    float fh = uFogH * (1. - smoothstep(0., 0.55, vUv.y));                               // ground haze: the low part of a far card
    c.rgb = mix(c.rgb, uFog * c.a, clamp(uFogK + fh, 0., 1.));                              // premultiplied: fog only where the layer is
    c *= uOp;
    if (uMode > 0.5) { vec3 u = c.a > 0.001 ? c.rgb / c.a : vec3(0.); float m = max(u.r, max(u.g, u.b)), s = m - min(u.r, min(u.g, u.b));
      float k = clamp((m - uThr) / (1. - uThr), 0., 1.); k = k * k * (0.25 + 1.2 * s) * uGlowW; c.rgb = u * k * c.a;
      // the glow mask (marked by glowLine while the layer drew) glows in the line's own colour, only where the layer shows
      // something bright there: a dark part drawn over a marked line later (an arm across the chest) hides its glow
      if (uMaskOn > 0.5) c.rgb += texture2D(maskMap, vUv).rgb * uMaskW * smoothstep(0.12, 0.5, m) * c.a; }
    gl_FragColor = c; }`;
// cast shadow + contact shadow + wet-floor reflection of a character card onto the ground line below it (a second mesh
// over the same layer texture). A point at height h above the ground line lands h*len lower (toward the lens; negative
// len throws it back), shifted h*skew sideways; the penumbra widens with h (contact hardening), the far end fades.
const SHADOW_FS = `uniform sampler2D map; uniform vec2 uTexel; uniform float uGv, uLen, uSkew, uA, uBlur, uFade, uRefl, uRFade, uMode, uAsp, uCon; uniform vec3 uShCol; varying vec2 vUv;
  float aAt(vec2 p, float r){ float s = 0.; for (int i = 0; i < 12; i++) { float fi = float(i); float rr = sqrt((fi + 0.5) / 12.) * r; float a = fi * 2.39996; s += texture2D(map, p + vec2(cos(a), sin(a)) * rr * uTexel).a; } return s / 12.; }
  void main(){
    float d = uGv - vUv.y; vec4 o = vec4(0.);
    if (uA > 0. && abs(uLen) > 1e-4) { float h = d / uLen;
      if (h > 0. && h < 1.) { vec2 src = vec2(vUv.x - h * uSkew / uAsp, uGv + h);
        float a = aAt(src, uBlur * (1. + h * 60.)) * uA * (1. - smoothstep(0., uFade, h) * 0.75); o = vec4(uShCol * a, a); } }
    if (uCon > 0. && d > -0.004 && d < 0.03) { // contact: the soles darken the floor right under them
      float a = aAt(vec2(vUv.x, uGv + 0.006), uBlur * 6.) * uCon * (1. - smoothstep(0., 0.03, abs(d - 0.004))); o = max(o, vec4(uShCol * a, a)); }
    if (uRefl > 0. && d > 0.) { vec2 src = vec2(vUv.x, uGv + d); vec4 r = texture2D(map, src) * 0.5 + texture2D(map, src + vec2(0., uTexel.y * 3.)) * 0.5;
      float f = uRefl * (1. - smoothstep(0., uRFade, d)); o.rgb = o.rgb * (1. - r.a * f) + r.rgb * f; o.a = max(o.a, r.a * f * 0.6); }
    if (uMode > 0.5) o.rgb = vec3(0.);
    gl_FragColor = o; }`;
// the ground: a real horizontal plane, painted as it looks from the rest camera (frame px), re-projected per pixel, so
// the floor keeps true perspective when the camera dollies, pans or tilts. Fog and depth of field follow each pixel's depth.
const GROUND_VS = 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const GROUND_FS = `uniform sampler2D map; uniform vec2 uTexel; uniform vec4 uWin; uniform float uD0, uYf, uW, uH, uFocus, uAp, uS, uMode, uGlowW, uThr, uFogMax, uFogN, uFogF, uFogH, uOp; uniform vec3 uFog; varying vec3 vW;
  void main(){
    float k = -vW.z / uD0; vec2 f = vec2(uW * 0.5 + vW.x / k, uH * 0.5 - uYf / k);              // where this point sits in the rest frame
    vec2 uv = vec2((f.x - uWin.x) / uWin.z, 1. - (f.y - uWin.y) / uWin.w);
    float coc = min(24., uAp * abs(k - uFocus) / k * uS); vec4 c;
    if (coc < 0.6) c = texture2D(map, uv);
    else { c = vec4(0.); for (int i = 0; i < 16; i++) { float fi = float(i); float rr = sqrt((fi + 0.5) / 16.) * coc; float a = fi * 2.39996; c += texture2D(map, uv + vec2(cos(a), sin(a)) * rr * uTexel); } c /= 16.; }
    float t = clamp((k - uFogN) / max(0.001, uFogF - uFogN), 0., 1.); float fk = uFogMax * t * t * (3. - 2. * t) * (1. + uFogH);
    c.rgb = mix(c.rgb, uFog * c.a, clamp(fk, 0., 1.)); c *= uOp;
    if (uMode > 0.5) { vec3 u = c.a > 0.001 ? c.rgb / c.a : vec3(0.); float m = max(u.r, max(u.g, u.b)), s = m - min(u.r, min(u.g, u.b));
      float q = clamp((m - uThr) / (1. - uThr), 0., 1.); q = q * q * (0.25 + 1.2 * s) * uGlowW; c.rgb = u * q * c.a; }
    gl_FragColor = c; }`;
// crepuscular rays: radial blur of the bright pass toward the light (GPU Gems 3, ch. 13); occluders (people) cut shafts
const RAYS_FS = `uniform sampler2D tex; uniform vec2 uC; uniform float uDecay, uLen; varying vec2 vUv;
  void main(){ vec2 d = (vUv - uC) * uLen / 48.; vec2 p = vUv; vec3 s = vec3(0.); float w = 1.;
    for (int i = 0; i < 48; i++) { p -= d; s += texture2D(tex, p).rgb * w; w *= uDecay; }
    gl_FragColor = vec4(s / 14., 1.); }`;
const PART_VS = `attribute float size; attribute float alpha; attribute vec3 color; uniform float uScale; varying float vA; varying vec3 vC;
  void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(size * uScale / -mv.z, 1., 250.); vA = alpha; vC = color; }`;
const PART_FS = `uniform float uMode, uGlowW; varying float vA; varying vec3 vC;
  void main(){ float r = length(gl_PointCoord - 0.5) * 2.; float a = smoothstep(1., 0., r); a *= a * vA; if (uMode > 0.5) a *= uGlowW; gl_FragColor = vec4(vC * a, 0.); }`;

function makeStage(o = {}) {
  const T = THREE, G = stageRenderer(), fov0 = o.fov ?? 40, d0 = H / (2 * Math.tan(fov0 / 2 * Math.PI / 180));
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(fov0, W / H, 1, d0 * 200); camera.rotation.order = 'YXZ';
  const M = o.margin ?? 1.06, cw = Math.ceil(G.pw * M), ch = Math.ceil(G.ph * M), items = [];
  const st = { d0, camera, scene, items, cw, ch, lights: null, L: { lx: -0.6, ly: -0.8 } };
  const v3u = (c, a = 1) => { const v = hx(c); return [v[0] / 255 * a, v[1] / 255 * a, v[2] / 255 * a]; };
  // scene lighting shared by relit layers (and handed back as st.L for drawHuman, so the 2D shading agrees):
  //   key: { dir: [lx, ly] (screen, toward the light), lz (+ front, - behind), col, k }, sky / ground: hemisphere fill colours,
  //   fill (0..1), rim: { col, k, dir (default: the key's), w (edge exponent) }, shadow: shadow colour
  st.light = (o = {}) => {
    const key = { dir: [-0.6, -0.8], lz: 0.6, col: '#ffffff', k: 0.8, ...(o.key || {}) }, rim = { col: key.col, k: 0.9, w: 3, ...(o.rim || {}) };
    st.lights = { key, rim, sky: o.sky || '#8090b0', ground: o.ground || '#403830', fill: o.fill ?? 0.6, shadow: o.shadow || mixv(o.sky || '#8090b0', '#05040a', 0.85) };
    st.L = { lx: key.dir[0], ly: key.dir[1], lz: key.lz };
    return st.L;
  };
  // a layer: draw(g, info) in frame coordinates; static layers are redrawn only when their visible window changes
  st.layer = (name, k, draw, lo = {}) => {
    const canvasTex = c0 => { const tx = new T.CanvasTexture(c0); tx.premultiplyAlpha = true; tx.colorSpace = T.NoColorSpace; tx.generateMipmaps = false; tx.minFilter = tx.magFilter = T.LinearFilter; return tx; };
    const c = mk(cw, ch), g = c.getContext('2d'), tex = canvasTex(c);
    const mc = lo.glow ? mk(cw, ch) : null, mg = mc && mc.getContext('2d'), mtex = mc ? canvasTex(mc) : null;
    const mat = new T.ShaderMaterial({ uniforms: { map: { value: tex }, maskMap: { value: mtex || tex }, uMaskOn: { value: mc ? 1 : 0 }, uMaskW: { value: lo.glowW ?? 2.6 },
        uTexel: { value: new T.Vector2(1 / cw, 1 / ch) }, uCoc: { value: 0 }, uFogK: { value: 0 }, uFogH: { value: 0 }, uClipV: { value: -1 },
        uRel: { value: 0 }, uRelR: { value: 12 }, uKeyK: { value: 0 }, uFillK: { value: 0 }, uRimK: { value: 0 }, uRimW: { value: 3 },
        uKeyDir: { value: new T.Vector3(0, 0, 1) }, uKeyCol: { value: new T.Vector3(1, 1, 1) }, uSky: { value: new T.Vector3() }, uGround: { value: new T.Vector3() },
        uRimCol: { value: new T.Vector3() }, uRimDir: { value: new T.Vector2() },
        uFog: { value: new T.Vector3() }, uMode: { value: 0 }, uGlowW: { value: lo.bloom ?? 0 }, uThr: { value: lo.thr ?? 0.55 }, uOp: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: LAYER_FS,
      transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor });
    const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), mat); mesh.frustumCulled = false; scene.add(mesh);
    const L = { kind: 'layer', name, k, draw, o: lo, c, g, tex, mc, mg, mtex, mat, mesh, key: '', order: items.length };
    if (lo.shadow) { // cast + contact shadow (and an optional wet-floor reflection) from this card onto its ground line
      const so = { len: 0.45, skew: 0.5, a: 0.45, blur: 1.4, fade: 0.35, contact: 0.55, reflect: 0, rfade: 0.12, ...(lo.shadow === true ? {} : lo.shadow) };
      const smat = new T.ShaderMaterial({ uniforms: { map: { value: tex }, uTexel: { value: new T.Vector2(1 / cw, 1 / ch) }, uGv: { value: 0 }, uLen: { value: so.len }, uSkew: { value: so.skew },
          uA: { value: so.a }, uBlur: { value: so.blur }, uFade: { value: so.fade }, uCon: { value: so.contact }, uRefl: { value: so.reflect }, uRFade: { value: so.rfade },
          uMode: { value: 0 }, uAsp: { value: cw / ch }, uShCol: { value: new T.Vector3(0.03, 0.025, 0.05) } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: SHADOW_FS,
        transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor });
      L.sh = new T.Mesh(new T.PlaneGeometry(1, 1), smat); L.sh.frustumCulled = false; L.so = so; scene.add(L.sh);
    }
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
  // streaks (rain, sparks with motion blur, light trails): n quads rebuilt each frame, one draw call.
  // P.at(i, t) -> { x, y, k, dx, dy, w, a, col } in frame px at depth k (the streak runs from x,y to x+dx,y+dy), or null
  st.streaks = (name, P, lo = {}) => {
    const n = P.n, geo = new T.BufferGeometry(), idx = [];
    for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 12), 3)); geo.setAttribute('side', new T.BufferAttribute(new Float32Array(n * 4), 1));
    geo.setAttribute('alpha', new T.BufferAttribute(new Float32Array(n * 4), 1)); geo.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 12), 3)); geo.setIndex(idx);
    const sd = geo.attributes.side.array; for (let i = 0; i < n; i++) sd.set([-1, 1, -1, 1], i * 4);
    const mat = new T.ShaderMaterial({ uniforms: { uMode: { value: 0 }, uGlowW: { value: lo.bloom ?? 0.3 } },
      vertexShader: 'attribute float side; attribute float alpha; attribute vec3 color; varying float vS; varying float vA; varying vec3 vC; void main(){ vS = side; vA = alpha; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uMode, uGlowW; varying float vS; varying float vA; varying vec3 vC; void main(){ float a = (1. - vS * vS) * vA; if (uMode > 0.5) a *= uGlowW; gl_FragColor = vec4(vC * a, 0.); }',
      transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
    const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh);
    const it = { kind: 'streaks', name, P, geo, mat, mesh, k: lo.k ?? (P.k ? (P.k[0] + P.k[1]) / 2 : 1), order: items.length }; items.push(it); return it;
  };
  // the ground plane. y = frame y of the floor under the subject plane (k = 1, where the feet stand); k: [near, far] depth.
  // draw(g, f) paints it in rest-frame px exactly as it should look with the camera at rest (f.paint(g, plate) draws a 2D
  // floor plate; f.y(k) = frame y of depth k on the floor, f.k(y) the inverse). Options: res (paint scale), fog, dof, bloom, thr.
  st.ground = (o = {}) => {
    const gy = o.y ?? H * 0.9, [k0, k1] = o.k ?? [0.45, 8], Yf = H / 2 - gy, S0 = o.res ?? 0.75;
    const fy = k => H / 2 - Yf / k, fk = y => Yf / (H / 2 - y);
    const x0 = -0.35 * W, wS = 1.7 * W, y0 = fy(k1) - 4, y1 = Math.min(fy(k0), H * 3), hS = y1 - y0;
    const c = mk(wS * S0, hS * S0), g = c.getContext('2d'); g.setTransform(S0, 0, 0, S0, -x0 * S0, -y0 * S0);
    const f = { y: fy, k: fk, win: [x0, y0, wS, hS], paint: (gg, pl) => plateDraw(gg, pl) };
    if (o.draw) o.draw(g, f);
    const tex = new T.CanvasTexture(c); tex.premultiplyAlpha = true; tex.colorSpace = T.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = T.LinearFilter;
    const xs = k => 0.85 * W * k, pos = new Float32Array([-xs(k0), Yf, -k0 * d0, xs(k0), Yf, -k0 * d0, -xs(k1), Yf, -k1 * d0, xs(k1), Yf, -k1 * d0]);
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setIndex([0, 1, 2, 2, 1, 3]);
    const mat = new T.ShaderMaterial({ uniforms: { map: { value: tex }, uTexel: { value: new T.Vector2(1 / c.width, 1 / c.height) }, uWin: { value: new T.Vector4(x0, y0, wS, hS) },
        uD0: { value: d0 }, uYf: { value: Yf }, uW: { value: W }, uH: { value: H }, uFocus: { value: 1 }, uAp: { value: 0 }, uS: { value: S0 * (o.dof ?? 1) },
        uMode: { value: 0 }, uGlowW: { value: o.bloom ?? 0 }, uThr: { value: o.thr ?? 0.6 }, uFogMax: { value: 0 }, uFogN: { value: 1.5 }, uFogF: { value: 6 }, uFogH: { value: 0 },
        uOp: { value: 1 }, uFog: { value: new T.Vector3() } }, vertexShader: GROUND_VS, fragmentShader: GROUND_FS,
      transparent: true, depthTest: false, depthWrite: false, side: 2, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor });
    const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh);
    const it = { kind: 'ground', name: 'ground', k: k1, o, mat, mesh, f, order: items.length }; items.push(it); st.gnd = { Yf, k0, k1 }; return f;
  };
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
    const Lt = st.lights;
    for (const it of items) {
      if (it.kind === 'ground') {
        const U = it.mat.uniforms; U.uFocus.value = focus; U.uAp.value = ap; U.uOp.value = typeof it.o.opacity === 'function' ? it.o.opacity(t) : (it.o.opacity ?? 1);
        U.uFogMax.value = fog ? (fog.max ?? 0.5) * (it.o.fog ?? 1) : 0; U.uFogN.value = fog?.near ?? 1.5; U.uFogF.value = fog?.far ?? 6; U.uFogH.value = fog?.height ?? 0;
        U.uFog.value.set(fc[0] / 255, fc[1] / 255, fc[2] / 255); it.mesh.renderOrder = -it.k * 1000 + it.order; continue;
      }
      if (it.kind === 'streaks') {
        const pos = it.geo.attributes.position.array, al = it.geo.attributes.alpha.array, co = it.geo.attributes.color.array;
        for (let i = 0; i < it.P.n; i++) {
          const p = it.P.at(i, t); if (!p || p.a <= 0) { al.fill(0, i * 4, i * 4 + 4); continue; }
          const a3 = world(p.x, p.y, p.k), b3 = world(p.x + p.dx, p.y + p.dy, p.k), l = Math.hypot(p.dx, p.dy) || 1, wx = -p.dy / l * p.w * 0.5 * p.k, wy = -p.dx / l * p.w * 0.5 * p.k;
          pos.set([a3[0] - wx, a3[1] - wy, a3[2], a3[0] + wx, a3[1] + wy, a3[2], b3[0] - wx, b3[1] - wy, b3[2], b3[0] + wx, b3[1] + wy, b3[2]], i * 12);
          const cc = hx(p.col || '#ffffff'); for (let v = 0; v < 4; v++) { al[i * 4 + v] = p.a * (v < 2 ? 0.25 : 1); co.set([cc[0] / 255, cc[1] / 255, cc[2] / 255], i * 12 + v * 3); }
        }
        for (const a of ['position', 'alpha', 'color']) it.geo.attributes[a].needsUpdate = true;
        it.mesh.renderOrder = -it.k * 1000 + it.order; continue;
      }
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
      it.mat.uniforms.uFogH.value = fog?.height ? fog.height * sstep(clamp((it.k - (fog.near ?? 1.5)) / ((fog.far ?? 6) - (fog.near ?? 1.5)))) * (it.o.fog ?? 1) : 0;
      const U = it.mat.uniforms, rl = it.o.relight, gd = st.gnd;
      // a card standing on the ground is cut at the floor line of its depth (cards nearer than the floor or past its far end are not)
      U.uClipV.value = gd && it.o.clip !== false && it.k >= gd.k0 && it.k <= gd.k1 ? 1 - (H / 2 - gd.Yf / it.k + (it.o.clip ?? 12) - y0) / hh : -1;
      if (rl && Lt) { const ro = rl === true ? {} : rl, kd = v3.norm([Lt.key.dir[0], -Lt.key.dir[1], Lt.key.lz]), rd = Lt.rim.dir || Lt.key.dir, rl2 = Math.hypot(rd[0], rd[1]) || 1;
        U.uRel.value = 1; U.uRelR.value = (ro.r ?? 12) * dens; U.uKeyDir.value.set(...kd); U.uKeyCol.value.set(...v3u(Lt.key.col)); U.uKeyK.value = (ro.key ?? 1) * Lt.key.k;
        U.uSky.value.set(...v3u(Lt.sky)); U.uGround.value.set(...v3u(Lt.ground)); U.uFillK.value = (ro.fill ?? 1) * Lt.fill;
        U.uRimCol.value.set(...v3u(Lt.rim.col)); U.uRimK.value = (ro.rim ?? 1) * Lt.rim.k; U.uRimW.value = Lt.rim.w; U.uRimDir.value.set(rd[0] / rl2, -rd[1] / rl2);
      } else U.uRel.value = 0;
      if (it.sh) { const S2 = it.sh.material.uniforms, so = it.so;
        it.sh.position.copy(it.mesh.position); it.sh.scale.copy(it.mesh.scale); it.sh.renderOrder = it.mesh.renderOrder - 0.5;
        S2.uGv.value = 1 - ((so.ground ?? H * 0.9) - y0) / hh; S2.uLen.value = so.len; S2.uSkew.value = typeof so.skew === 'function' ? so.skew(t) : so.skew;
        S2.uBlur.value = so.blur * dens; S2.uA.value = typeof so.a === 'function' ? so.a(t) : so.a;
        if (Lt) S2.uShCol.value.set(...v3u(Lt.shadow)); }
    }
    const r = G.r; r.setClearColor(0x000000, 1);
    const mode = m => { for (const it of items) { it.mat.uniforms.uMode.value = m; if (it.sh) it.sh.material.uniforms.uMode.value = m; } };
    mode(0); r.setRenderTarget(G.col); r.render(scene, camera);
    const bl = C.bloom ?? 1, ry = C.rays;
    if (bl > 0 || ry) {
      mode(1); r.setRenderTarget(G.glow); r.render(scene, camera); mode(0);
      if (ry) { const p3 = world(ry.at[0], ry.at[1], ry.k ?? 6), v = new T.Vector3(...p3).project(camera);
        G.raysMat.uniforms.tex.value = G.glow.texture; G.raysMat.uniforms.uC.value.set((v.x + 1) / 2, (v.y + 1) / 2);
        G.raysMat.uniforms.uDecay.value = ry.decay ?? 0.955; G.raysMat.uniforms.uLen.value = ry.len ?? 0.85; G.pass(G.raysMat, G.rays); }
      const blur = (src, a, b, w, h, rad) => { G.blur.uniforms.tex.value = src; G.blur.uniforms.dir.value.set(rad / w, 0); G.pass(G.blur, a); G.blur.uniforms.tex.value = a.texture; G.blur.uniforms.dir.value.set(0, rad / h); G.pass(G.blur, b); };
      blur(G.glow.texture, G.a4, G.b4, G.a4.width, G.a4.height, 1.6); blur(G.b4.texture, G.a4, G.b4, G.a4.width, G.a4.height, 2.6);
      G.copy.uniforms.tex.value = G.b4.texture; G.pass(G.copy, G.a8);
      blur(G.a8.texture, G.b8, G.a8, G.a8.width, G.a8.height, 2.2); blur(G.a8.texture, G.b8, G.a8, G.a8.width, G.a8.height, 3.5);
    }
    const gr = { exposure: 1, contrast: 1, saturation: 1, shadows: [0, 0, 0], highlights: [0, 0, 0], vignette: 0, ...(C.grade || {}) }, U = G.comp.uniforms;
    U.tCol.value = G.col.texture; U.tB1.value = G.b4.texture; U.tB2.value = G.a8.texture; U.uBloom.value = bl > 0 ? bl : 0;
    U.uExp.value = gr.exposure; U.uCon.value = gr.contrast; U.uSat.value = gr.saturation; U.uSh.value.set(...gr.shadows); U.uHi.value.set(...gr.highlights); U.uVig.value = gr.vignette;
    U.uTone.value = gr.tone === 'aces' ? 1 : 0; U.uWhite.value = gr.white ?? 0.6; U.uGrain.value = gr.grain ?? 0; U.uCA.value = gr.ca ?? 0; U.uTime.value = t;
    U.tRays.value = G.rays.texture; U.uRays.value = ry ? (ry.a ?? 0.6) : 0; if (ry) U.uRaysCol.value.set(...v3u(ry.col || '#fff2d8'));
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
  // rain: slanted streaks falling through depth k0..k1; near drops are long and faint, far ones short (pair with st.streaks)
  rain: (o = {}) => { const n = o.n ?? 400, r = RNG(o.seed ?? 6), R = Array.from({ length: n }, () => [r(), r(), r(), r()]), [k0, k1] = o.k ?? [0.5, 4], sp = o.speed ?? 2600, sl = o.slant ?? 0.18;
    return { n, k: [k0, k1], at: (i, t) => { const q = R[i], k = lerp(k0, k1, q[2]), len = (o.len ?? 70) * (0.6 + 0.6 * q[3]) / Math.sqrt(k), span = H * 1.4;
      const y = ((q[1] * span + t * sp / Math.sqrt(k)) % span) - H * 0.2;
      return { x: q[0] * W * 1.3 - W * 0.15 + sl * y, y, k, dx: sl * len, dy: len, w: (o.w ?? 2.2) * (0.7 + 0.5 * q[3]), a: (o.a ?? 0.35) * (0.5 + 0.5 * q[3]) / Math.sqrt(k), col: o.col ?? '#c8d4f0' }; } }; },
  // a burst outward from a point at time tb (impact, a power released)
  burst: (o = {}) => { const n = o.n ?? 140, r = RNG(o.seed ?? 4), R = Array.from({ length: n }, () => [r(), r(), r(), r()]), tb = o.tb, dur = o.dur ?? 1.1;
    return { n, k: [o.k ?? 1, o.k ?? 1], at: (i, t) => { const u = (t - tb) / (dur * (0.6 + 0.6 * R[i][3])); if (u <= 0 || u >= 1) return null;
      const q = R[i], c = o.from, a = q[0] * TAU, sp = (o.speed ?? 520) * (0.3 + q[1]), d = sp * (1 - Math.pow(1 - u, 2.2));
      return { x: c[0] + Math.cos(a) * d, y: c[1] + Math.sin(a) * d * 0.8 + 120 * u * u * (o.gravity ?? 1), k: (o.k ?? 1) + (q[2] - 0.5) * 0.35,
        size: (o.size ?? 8) * (1 - u * 0.6), a: (1 - u) * (o.a ?? 1), col: o.col ?? '#ffe7b0' }; } }; },
};
