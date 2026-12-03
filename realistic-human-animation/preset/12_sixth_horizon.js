// ================= PRESET: The Sixth Horizon cast on the realistic rig =================
// Kael follows the approved CellCog design sheet: obsidian bodysuit, white shoulder plates and a wide white V chest
// panel with pale-gold trim, gold piping that runs down the sides of the torso and the front of the legs into
// calf-high boots, high collar, cuffed gloves. Aethra: paramedic uniform (midnight blue, silver, violet).
// Glow: pose.glow 0..1 (power in use) brightens every gold line. Everything here is original costume design.
function glowLine(g, pts, w, col, k, seed) {
  if (window.GLOW_SINK) glowMark(g, pts, w * 3.2, k, col);   // on the 3D stage the GPU bloom builds the halo from the mask
  else { g.save(); g.globalCompositeOperation = 'lighter'; g.filter = `blur(${(3 + 7 * k) * Math.max(1, w / 3)}px)`;
    ink(g, pts, w * (2 + 2 * k), { col: css(col, 0.2 + 0.55 * k), t0: 0.05, t1: 0.05, min: 0.6, seed }); g.restore(); }
  ink(g, pts, w, { col: css(mixv(col, '#fff6dc', k * 0.6), 0.95), t0: 0.05, t1: 0.05, min: 0.7, seed: seed + 1 });
}
const SH_PAL = {
  kael: { suit: '#24232e', suitSh: '#121119', rim: '#5d6fae', plate: '#e9e6df', plateSh: '#aeb0c4', gold: '#e2c27c', glove: '#2b2a36', boot: '#1a1920' },
  aethra: { uni: '#1d2748', uniSh: '#0f1530', vest: '#2a3462', vestSh: '#161d3e', silver: '#c9cfdc', violet: '#8a6ad8', rim: '#9a8ae0', boot: '#15151c', pant: '#222a44' },
};
// a costume plate pinned to the shoulder joint: local points in heads (x outward, y down), turned with the upper arm
function shoulderPlate(c, side, A, pts) {
  const sd = side === 'L' ? -1 : 1, rest = Math.PI / 2 - sd * 0.13, rot = (A.a[0] - rest) * 0.45, cr = Math.cos(rot), sr = Math.sin(rot);
  const kx = 0.8 + 0.2 * c.J.c, j = A.root;
  const sc = c.plateScale ?? 1.15;
  return c.T(pts.map(([x, y]) => { const X = (x * sc + 0.04) * sd * kx * HU, Y = (y * sc + 0.03) * HU; return [j[0] + X * cr - Y * sr, j[1] + X * sr + Y * cr]; }));
}
const SH_CAST = {
  // Hero 01 — Solvane / Kael Ardyn, architect, 34
  kael: makeHuman({
    sex: 'm', heads: 8, build: 1.04, muscle: 0.85, shape: { shoulders: 1.16, chest: 1.1, waist: 0.84, hips: 0.88, thighs: 1.12, calves: 1.1, arms: 1.22, neck: 1.22 },
    skin: { ...SKIN.light, base: '#e6bc98', sh: '#b98d79', rim: '#f6dcc4' }, eyes: '#4a3328',
    neckLen: 0.6,
    hair: { style: 'spiky', col: '#1b1a26', rim: '#5d6aa8', part: 0.4, sweep: 0.6, fringe: 0.6, volume: 0.72, messy: 0.5, seed: 17 },
    face: { headW: 0.9, jaw: 0.9, chin: 0.88, cheek: 0.92, brow: 1.25, stubble: 0.06, angular: 1, ear: 0.78, eyeSize: 1.12, eyeH: 1.2, lid: 1.45 },
    outfit: { top: SH_PAL.kael.suit, topSh: SH_PAL.kael.suitSh, bottom: SH_PAL.kael.suit, bottomSh: SH_PAL.kael.suitSh, sleeves: 'long', collar: 'high', shoes: SH_PAL.kael.boot, boots: SH_PAL.kael.boot, bootTop: 0.1, gloves: SH_PAL.kael.glove, rim: SH_PAL.kael.rim, line: '#14141c', tight: true },
    decor(g, c) {
      const K = SH_PAL.kael, h = c.h, gl = c.pose.glow ?? 0.08, T = (hh, u) => c.torsoPt(h.yh(hh), u);
      // the white V panel (design sheet): from under the pauldrons to a point between the pecs, gold trim just inside its
      // lower edges, a gold centre seam from the collar to the point
      const panel = [T(6.34, -0.36), T(6.34, 0.36), T(6.2, 0.9), T(5.98, 0.92), T(5.42, 0.0), T(5.98, -0.92), T(6.2, -0.9)];
      celGroup(g, [catmull(panel, true, 2)], { base: K.plate, sh: K.plateSh, sw: 3 * c.ls, rim: '#ffffff', rw: 1.2 * c.ls, rimA: 0.4, L: c.L, line: '#14141c', lw: c.lw * 0.8, seed: 901, soft: 0.7, after: gg => {
        for (const sd of [-1, 1]) muscleForm(gg, catmull([T(6.1, sd * 0.05), T(6.16, sd * 0.5), T(6.0, sd * 0.82), T(5.62, sd * 0.3), T(5.5, sd * 0.04)], true, 3), K.plate, c.L, 0.7, { hi: '#ffffff', lo: K.plateSh });
      } });
      const lineW = 2.0 * c.ls;
      glowLine(g, catmull([T(5.96, -0.8), T(5.52, 0), T(5.96, 0.8)], false, 4), lineW, K.gold, gl, 905);
      glowLine(g, catmull([T(6.34, 0), T(5.9, 0), T(5.52, 0)], false, 3), lineW * 0.9, K.gold, gl, 906);
      // below the panel: the long V over the abs (panel corners to the navel) and the centre seam to the waist
      for (const sd of [-1, 1]) glowLine(g, catmull([T(5.98, sd * 0.9), T(5.5, sd * 0.62), T(5.0, sd * 0.3), T(4.55, 0)], false, 4), lineW, K.gold, gl, 908 + sd);
      glowLine(g, catmull([T(5.42, 0), T(4.95, 0.0), T(4.55, 0)], false, 4), lineW, K.gold, gl, 910);
      // lat lines: from under each arm down the side of the torso, curving in over the hip bone toward the legs
      for (const sd of [-1, 1]) glowLine(g, catmull([T(5.72, sd * 0.93), T(5.2, sd * 0.85), T(4.7, sd * 0.72), T(4.3, sd * 0.62), T(4.0, sd * 0.5)], false, 4), lineW, K.gold, gl, 912 + sd);
    },
    decorLegs(g, c) { // the side piping continues over the hips and down the front of each leg into the boot
      const K = SH_PAL.kael, h = c.h, gl = c.pose.glow ?? 0.08, lineW = 2.0 * c.ls;
      for (const side of ['L', 'R']) { // from the waist point, over the hip and down the front-outer thigh, the knee and into the boot
        const sd = side === 'L' ? -1 : 1, P = (seg, s0, off) => c.legPt(side, seg, s0, off);
        glowLine(g, catmull([c.torsoPt(h.yh(4.55), 0), c.torsoPt(h.yh(4.2), sd * 0.3), P('th', 0.08, 0.35), P('th', 0.5, 0.45), P('th', 0.92, 0.2), P('sh', 0.06, 0.15)], false, 4), lineW, K.gold, gl, 920 + sd);
      }
    },
    decorShoulder(g, c, side, A) { // white shoulder plates with a gold rim along the lower edge
      const K = SH_PAL.kael, gl = c.pose.glow ?? 0.08;
      if (side === 'L') { const h = c.h, w0 = h.neck[0]; glowLine(g, c.T([c.J.up([0, h.chinY + 2]), c.J.up([0, h.yh(6.3)])]), 1.8 * c.ls, K.gold, gl, 929); }  // gold seam up the front of the collar
      // an angular plate over the top of the deltoid: flat crown, a crisp outer corner dropping onto the upper arm,
      // the lower edge running diagonally back up into the armpit
      const plate = [[-0.14, -0.15], [0.04, -0.205], [0.2, -0.18], [0.3, -0.08], [0.32, 0.08], [0.24, 0.14], [0.08, 0.1], [-0.06, 0.03], [-0.16, -0.03]];   // sits on the outer shoulder, not over the chest
      const P = shoulderPlate(c, side, A, plate);
      celGroup(g, [catmull(P, true, 4)], { base: K.plate, sh: K.plateSh, sw: 5 * c.ls, rim: '#ffffff', rw: 1.4 * c.ls, rimA: 0.5, L: c.L, line: '#14141c', lw: c.lw * 0.9, seed: 930 + (side === 'L' ? 0 : 1), after: gg => {
        // the curved shell turns away at the outer edge: a soft band of the shadow tone, and a thin highlight along the crown
        path(gg, catmull(shoulderPlate(c, side, A, [[0.12, -0.19], [0.22, -0.13], [0.255, -0.01], [0.21, 0.08], [0.15, 0.04], [0.18, -0.06]]), true, 3)); gg.fillStyle = css(K.plateSh, 0.45); gg.fill();
        seam(gg, catmull(shoulderPlate(c, side, A, [[-0.06, -0.165], [0.06, -0.19], [0.16, -0.17]]), false, 4), c.lw * 0.9, '#ffffff', 933, 0.7);
      } });
      glowLine(g, catmull(shoulderPlate(c, side, A, [[-0.13, -0.02], [-0.04, 0.025], [0.09, 0.08], [0.23, 0.115], [0.295, 0.065], [0.29, -0.07]]), false, 3), 2.6 * c.ls, K.gold, gl, 935);
    },
    decorArm(g, c, side, A, aw) { // flared glove cuff with a gold edge
      const K = SH_PAL.kael, gl = c.pose.glow ?? 0.08, a = A.a[1], w0 = pol(A.wr, a + Math.PI, 0.3 * aw);
      const cuff = c.T([pol(w0, a + Math.PI / 2, 0.135 * aw), pol(A.wr, a + Math.PI / 2, 0.125 * aw), pol(A.wr, a - Math.PI / 2, 0.125 * aw), pol(w0, a - Math.PI / 2, 0.135 * aw)]);
      celGroup(g, [catmull(cuff, true, 2)], { base: K.glove, sh: '#0b0b10', sw: 2 * c.ls, rim: K.rim, rw: 1.2 * c.ls, L: c.L, line: '#0b0b10', lw: c.lw * 0.8, seed: 940 });
      glowLine(g, c.T([pol(w0, a + Math.PI / 2, 0.13 * aw), pol(w0, a - Math.PI / 2, 0.13 * aw)]), 1.8 * c.ls, K.gold, gl, 942);
    },
  }),
  // Hero 02 — Aethra / Elara Venn, field paramedic, 30
  aethra: makeHuman({
    sex: 'f', heads: 7.4, build: 1.0, muscle: 0.15, skin: SKIN.medium, eyes: '#3b2a3e',
    hair: { style: 'bun', col: '#20161e', part: -0.4, volume: 1.1 }, face: { lips: 0.95, eyeSize: 1.02 },
    outfit: { top: SH_PAL.aethra.uni, topSh: SH_PAL.aethra.uniSh, bottom: SH_PAL.aethra.pant, sleeves: 'long', collar: 'high', shoes: SH_PAL.aethra.boot, boots: SH_PAL.aethra.boot, bootTop: 0.55, belt: '#11131e', rim: SH_PAL.aethra.rim, line: '#141a30' },
    decor(g, c) {
      const A = SH_PAL.aethra, h = c.h, T = (hh, u) => c.torsoPt(h.yh(hh), u);
      // medical vest: zip, two flap pockets, reflective silver bands that wrap with the torso, a violet patch
      const vest = catmull([T(6.24, -0.5), T(6.04, -0.95), T(4.24, -1.0), T(4.24, 1.0), T(6.04, 0.95), T(6.24, 0.5), T(5.75, 0.14), T(5.75, -0.14)], true, 2);
      celGroup(g, [vest], { base: A.vest, sh: A.vestSh, sw: 3.5 * c.ls, rim: A.rim, rw: 1.4 * c.ls, L: c.L, line: '#141a30', lw: c.lw * 0.85, seed: 951, after: gg => {
        for (const hh of [5.02, 4.66]) { const band = [-1, -0.6, -0.2, 0.2, 0.6, 1].map(u => T(hh, u)).concat([1, 0.6, 0.2, -0.2, -0.6, -1].map(u => T(hh - 0.1, u))); path(gg, catmull(band, true, 2)); gg.fillStyle = css(A.silver, 0.92); gg.fill(); }
        seam(gg, catmull([T(5.75, 0), T(5.0, 0), T(4.24, 0)], false, 4), c.lw * 0.8, css('#0e1326'), 953, 0.9);           // zip
        for (const sd of [-1, 1]) { const p = [T(4.92 - 0.1, sd * 0.3), T(4.92 - 0.1, sd * 0.72), T(4.45, sd * 0.72), T(4.45, sd * 0.3)]; path(gg, p); gg.fillStyle = css(A.vestSh, 0.55); gg.fill(); seam(gg, densify([p[0], p[1]], false, 4), c.lw * 0.7, css('#0e1326'), 954 + sd, 0.8); }
        const pc = T(5.5, 0.5), r = 0.1 * HU * c.s; path(gg, ellipsePts(pc[0], pc[1], r * Math.max(0.5, c.J.c), r, 0, 18)); gg.fillStyle = css(A.violet); gg.fill();
        gg.fillStyle = css(A.silver); gg.fillRect(pc[0] - r * 0.15, pc[1] - r * 0.6, r * 0.3, r * 1.2); gg.fillRect(pc[0] - r * 0.6, pc[1] - r * 0.15, r * 1.2, r * 0.3);
      } });
    },
    decorLegs(g, c) { // cargo pockets on the outer thighs and a reflective band above each boot
      const A = SH_PAL.aethra;
      for (const side of ['L', 'R']) {
        const P = (seg, s0, off) => c.legPt(side, seg, s0, off), pk = [P('th', 0.38, 0.95), P('th', 0.38, 0.25), P('th', 0.62, 0.22), P('th', 0.62, 0.92)];
        celGroup(g, [pk], { base: mixv(A.pant, '#ffffff', 0.04), sh: mixv(A.pant, '#000000', 0.35), sw: 2 * c.ls, L: c.L, line: '#141a30', lw: c.lw * 0.7, seed: 970 });
        const b = [P('sh', 0.44, 1.05), P('sh', 0.44, -1.05), P('sh', 0.5, -1.05), P('sh', 0.5, 1.05)]; path(g, b); g.fillStyle = css(A.silver, 0.9); g.fill();
      }
    },
    decorArm(g, c, side, A, aw) { // silver reflective band on the upper arm; a watch on the screen-left wrist
      const S = SH_PAL.aethra, p0 = pol(A.root, A.a[0], c.h.ua * 0.55), p1 = pol(A.root, A.a[0], c.h.ua * 0.65);
      path(g, c.T([pol(p0, A.a[0] + Math.PI / 2, 0.18 * aw), pol(p1, A.a[0] + Math.PI / 2, 0.17 * aw), pol(p1, A.a[0] - Math.PI / 2, 0.17 * aw), pol(p0, A.a[0] - Math.PI / 2, 0.18 * aw)])); g.fillStyle = css(S.silver, 0.9); g.fill();
      if (side === 'L') {
        const w0 = pol(A.wr, A.a[1] + Math.PI, 0.16 * aw), w1 = pol(A.wr, A.a[1] + Math.PI, 0.05 * aw);
        celGroup(g, [c.T([pol(w0, A.a[1] + Math.PI / 2, 0.115 * aw), pol(w1, A.a[1] + Math.PI / 2, 0.115 * aw), pol(w1, A.a[1] - Math.PI / 2, 0.115 * aw), pol(w0, A.a[1] - Math.PI / 2, 0.115 * aw)])], { base: '#1a1a22', sh: '#0a0a10', sw: 1.5 * c.ls, L: c.L, line: '#0a0a10', lw: c.lw * 0.6, seed: 960 });
        const fc = c.TP(pol(A.wr, A.a[1] + Math.PI, 0.105 * aw)); path(g, ellipsePts(fc[0], fc[1], 0.075 * aw * c.s, 0.07 * aw * c.s, 0, 16)); g.fillStyle = css(S.silver); g.fill(); path(g, ellipsePts(fc[0], fc[1], 0.055 * aw * c.s, 0.05 * aw * c.s, 0, 16)); g.fillStyle = css('#3a2e6a'); g.fill();
      }
    },
  }),
};
// Daftarkan untuk lembar cast (--design). File adegan boleh menimpanya dengan window.CAST sendiri.
window.CAST = window.CAST || [
  { name: 'Kael', h: SH_CAST.kael, note: 'Solvane — preset Sixth Horizon' },
  { name: 'Aethra', h: SH_CAST.aethra, note: 'preset Sixth Horizon' },
];
