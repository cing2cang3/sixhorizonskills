// Test scene for the realistic-human-animation upgrade: dusk street, two people talking, then a face close-up.
// B.upgrade = true switches on the new stage features (ground plane, relight, contact shadow, rays, tone mapping).
const UPG = !!B.upgrade;
const RINA = makeHuman({ sex: 'f', skin: SKIN.medium, eyes: '#3a2418',
  hair: { style: 'long', col: '#1e1416', part: -0.4, length: 1, fringe: 0.55, volume: 1 },
  outfit: { top: '#c97a5a', sleeves: 'long', collar: 'v', bottom: '#2f3646', legs: 'long', shoes: '#2a2024' } });
const BIMA = makeHuman({ sex: 'm', skin: SKIN.tan, eyes: '#2a1a12', build: 1.05,
  hair: { style: 'short', col: '#161112', volume: 1 }, face: { stubble: 0.16 },
  outfit: { top: '#3f5a6e', sleeves: 'short', collar: 'crew', bottom: '#3a3530', legs: 'long', shoes: '#231c18' } });
window.CAST = [{ name: 'Rina', h: RINA, note: 'test' }, { name: 'Bima', h: BIMA, note: 'test' }];
const LD = UPG ? { lx: 0.55, ly: -0.6, lz: -0.3 } : { lx: 0.55, ly: -0.6 };            // light from the low sun at screen right, behind the people
const SUN = [1180, 330];

function duskPlates() {
  const r = RNG(41);
  const sky = makePlate(-300, -200, W + 600, H + 400, 0.5, g => {
    paintSky(g, W + 600, H + 400, [[0, '#2a2350'], [380, '#6a4a78'], [640, '#d9805a'], [760, '#f4c27a'], [900, '#f7d79a']], r, { n: 500 });
    g.save();
    const sg = g.createRadialGradient(SUN[0], SUN[1], 0, SUN[0], SUN[1], 260); sg.addColorStop(0, 'rgba(255,240,200,1)'); sg.addColorStop(0.18, 'rgba(255,214,150,0.9)'); sg.addColorStop(1, 'rgba(255,170,110,0)');
    g.fillStyle = sg; g.fillRect(SUN[0] - 300, SUN[1] - 300, 600, 600); g.restore();
  });
  const far = makePlate(-300, -200, W + 600, H + 400, 0.5, g => {
    for (let i = 0; i < 34; i++) { const x = -300 + i * 78 + r() * 30, w = 60 + r() * 70, h = 160 + r() * 330; const y = 720 - h;
      g.fillStyle = css(mixv('#4a3558', '#7a4a60', r() * 0.4)); g.fillRect(x, y, w, h + 400);
      for (let k = 0; k < 14; k++) if (r() < 0.45) { g.fillStyle = css(r() < 0.5 ? '#ffd38a' : '#ffb870', 0.5 + r() * 0.4); g.fillRect(x + 6 + r() * (w - 14), y + 10 + r() * (h - 20), 5, 7); } }
  });
  const near = makePlate(-300, -200, W + 600, H + 400, 0.5, g => {
    // a shop front on the left and a wall on the right
    paintRegion(g, [[-300, 120], [520, 160], [520, 900], [-300, 900]], '#3b2c3a', r, { cols: ['#3b2c3a', '#46344a', '#30242f'], size: 30, a: 0.25 });
    g.fillStyle = css('#f0b46a', 0.9); g.fillRect(40, 420, 380, 220); g.fillStyle = css('#2a1e26'); for (let i = 0; i < 4; i++) g.fillRect(40 + i * 95, 420, 6, 220);
    paintRegion(g, [[1340, 60], [W + 300, 20], [W + 300, 900], [1340, 900]], '#33283a', r, { cols: ['#33283a', '#3e3046'], size: 30, a: 0.25 });
  });
  const floor2d = makePlate(-300, 700, W + 600, 700, 0.5, g => {
    const gr = g.createLinearGradient(0, 720, 0, 1400); gr.addColorStop(0, '#6a5060'); gr.addColorStop(1, '#2a2030'); g.fillStyle = gr; g.fillRect(-300, 720, W + 600, 680);
    g.strokeStyle = css('#1e1622', 0.5); g.lineWidth = 2; for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(W / 2 + i * 60, 720); g.lineTo(W / 2 + i * 260, 1400); g.stroke(); }
    for (let j = 0; j < 8; j++) { const y = 720 + Math.pow(j / 8, 1.8) * 680; g.beginPath(); g.moveTo(-300, y); g.lineTo(W + 300, y); g.stroke(); }
  });
  const post = makePlate(0, 0, 400, H + 400, 1, g => {
    g.fillStyle = '#17121c'; g.fillRect(150, -50, 46, H + 400); g.fillRect(120, 140, 110, 30);
  });
  return { sky, far, near, floor2d, post };
}
const POSE_R = t => ({ t, L: LD, turn: 0.3, headTurn: 0.35, weight: 0.4, breath: 0.5 + 0.5 * Math.sin(t * 2), blink: blinkAt(t, 3), expr: 'smile', look: [0.5, 0] });
const POSE_B = t => ({ t, L: LD, turn: -0.35, headTurn: -0.3, weight: -0.3, breath: 0.5 + 0.5 * Math.sin(t * 2 + 1), blink: blinkAt(t, 7), expr: 'neutral', look: [-0.5, -0.05], armR: [1.75, 1.2], handR: 'relax' });
const LINE1 = visemesFromText('Lihat, matahari sudah turun.', 0.6, 2.4);
const LINE2 = visemesFromText('Ayo pulang sekarang.', 4.6, 1.8);

shot('street', 0, 4.2, () => {
  const S = duskPlates(), st = makeStage({ fov: 38 });
  st.layer('sky', 7, g => plateDraw(g, S.sky), { static: true, bloom: 0.5, thr: 0.55 });
  st.layer('far', 2.8, g => plateDraw(g, S.far), { static: true, bloom: 0.4, thr: 0.5 });
  st.layer('near', 1.6, g => plateDraw(g, S.near), { static: true, bloom: 0.35, thr: 0.55 });
  if (UPG) st.ground({ y: 980, k: [0.45, 6], draw: (g, f) => {   // paving painted by depth: f.y(k) = where depth k sits on screen at rest
    const [x0, y0, w, h] = f.win, gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, '#8a6670'); gr.addColorStop(0.25, '#6a5060'); gr.addColorStop(1, '#2a2030');
    g.fillStyle = gr; g.fillRect(x0, y0, w, h); const r = RNG(77);
    for (let i = 0; i < 900; i++) { const k = 0.45 + r() * 5.5, x = x0 + r() * w; dab(g, x, f.y(k), 30 / k + 10, 6 / k + 2, 0, jit('#5a4252', r, 14), 0.25, r); }
    g.strokeStyle = css('#1e1622', 0.55); g.lineWidth = 2;
    for (let X = -3000; X <= 3000; X += 150) { g.beginPath(); for (let k = 0.45; k <= 6; k += 0.05) { const px = W / 2 + X / k; k === 0.45 ? g.moveTo(px, f.y(k)) : g.lineTo(px, f.y(k)); } g.stroke(); }
    for (let k = 0.5; k < 6; k *= 1.16) { g.beginPath(); g.moveTo(x0, f.y(k)); g.lineTo(x0 + w, f.y(k)); g.stroke(); }
    // a warm puddle of light from the shop window
    const pg = g.createRadialGradient(260, f.y(1.5), 10, 260, f.y(1.5), 420); pg.addColorStop(0, 'rgba(255,190,110,0.45)'); pg.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = pg; g.fillRect(-200, f.y(2.4), 900, 700);
  } });
  else st.layer('floor', 1.0, g => plateDraw(g, S.floor2d), { static: true });
  const people = g => {
    const tt = on2(g.__t);
    drawHuman(g, BIMA, 1180, 985, 0.86, { ...POSE_B(tt), viseme: null });
    drawHuman(g, RINA, 820, 980, 0.86, { ...POSE_R(tt), viseme: speak(g.__t, LINE1) });
  };
  st.layer('people', 1, (g, info) => { g.__t = info.t; people(g); },
    UPG ? { bloom: 0.08, relight: true, shadow: { ground: 980, len: 0.55, skew: -0.9, a: 0.5, reflect: 0.22 } } : { bloom: 0.08 });
  st.layer('post', 0.5, g => plateDraw(g, S.post), { static: true, fog: 0 });
  st.particles('dust', PARTS.dust({ n: 120, seed: 5, k: [0.6, 3], col: '#ffd9a8' }), { bloom: 0.6 });
  if (UPG) st.streaks('rain', PARTS.rain({ n: 260, k: [0.55, 4], a: 0.22, col: '#ffd8c0' }), { bloom: 0.2 });
  if (UPG) st.light({ key: { dir: [LD.lx, LD.ly], lz: LD.lz, col: '#ffc890', k: 0.9 }, sky: '#7a6aa8', ground: '#5a3a40', rim: { col: '#ffc27a', k: 1.1 } });
  return { st };
}, (g, local, t, X) => X.st.render(g, t, {
  dolly: 0.08 * E.io2(seg(local, 0, 4.2)), x: -40 + 50 * E.io2(seg(local, 0, 4.2)), focus: 1, aperture: 9,
  fog: { col: '#c9909a', near: 1.4, far: 7, max: 0.35, ...(UPG ? { height: 0.2 } : {}) }, bloom: 1,
  grade: UPG ? { tone: 'aces', exposure: 1.05, contrast: 1.02, saturation: 1.05, grain: 0.035, ca: 0.6 } : { contrast: 1.04, saturation: 1.05 },
  ...(UPG ? { rays: { at: SUN, k: 7, a: 1.2, col: '#ffcf96' } } : {}) }));

shot('close', 4.2, 7, () => {
  const S = duskPlates(), st = makeStage({ fov: 30 });
  st.layer('bg', 3, g => { plateDraw(g, S.sky); plateDraw(g, S.far); plateDraw(g, S.near); }, { static: true, bloom: 0.6, thr: 0.45 });
  st.layer('rina', 1, (g, info) => {
    const tt = on2(info.t);
    drawHuman(g, RINA, 900, 3120, 3.9, { ...POSE_R(tt), turn: 0.25, headTurn: 0.4, expr: mixFace('smile', 'neutral', seg(info.t, 4.4, 4.8)), look: [0.3, 0], viseme: speak(info.t, LINE2) });
  }, UPG ? { relight: true } : {});
  st.particles('dust', PARTS.dust({ n: 80, seed: 9, k: [0.5, 2.5], col: '#ffd9a8', size: 7 }), { bloom: 0.7 });
  if (UPG) st.light({ key: { dir: [LD.lx, LD.ly], lz: LD.lz, col: '#ffc890', k: 0.9 }, sky: '#7a6aa8', ground: '#5a3a40', rim: { col: '#ffc27a', k: 1.2 } });
  return { st };
}, (g, local, t, X) => X.st.render(g, t, { dolly: 0.04 * E.io2(seg(local, 0, 2.8)), focus: 1, aperture: 18, bloom: 1,
  grade: UPG ? { tone: 'aces', exposure: 1.05, saturation: 1.05, grain: 0.035, ca: 0.6 } : { contrast: 1.04 },
  ...(UPG ? { rays: { at: [1700, 380], k: 3, a: 0.4, col: '#ffcf96' } } : {}) }));

// 2D face lab (no stage): the same two faces under a front key, a side light and a back light
shot('facelab', 7, 9, null, (g, local, t) => {
  g.fillStyle = '#d9cfbd'; g.fillRect(0, 0, W, H);
  const Ls = [{ lx: -0.6, ly: -0.8 }, { lx: 0.9, ly: -0.35, lz: 0.1 }, { lx: 0.55, ly: -0.6, lz: -0.5 }];
  [RINA, BIMA].forEach((h, r) => Ls.forEach((L, j) => {
    const hs = 300, hm = mat(330 + j * 620, 290 + r * 500, 0, hs), pz = { turn: j === 1 ? 0.35 : -0.25, expr: r ? 'neutral' : 'smile', L, t: 0 };
    drawHairBack(g, hm, hs, h.spec, pz); drawHead(g, hm, hs, h.spec, pz);
  }));
});
