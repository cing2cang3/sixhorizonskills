// Kael lab v2: big crops of the problem areas
const K = SH_CAST.kael, LL = { lx: -0.55, ly: -0.8 };
window.CAST = [{ name: 'Kael', h: K, note: 'lab' }];
shot('lab', 0, 2, null, (g) => {
  const bg = g.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * 0.7); bg.addColorStop(0, '#1a2350'); bg.addColorStop(1, '#0c1233');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  drawHuman(g, K, 330, 1050, 1.3, { L: LL, t: 0, expr: 'determined' });
  drawHuman(g, K, 800, 1050, 1.3, { L: LL, t: 0, turn: 0.45, expr: 'determined', look: [0.4, 0] });
  g.save(); g.beginPath(); g.rect(1100, 20, 800, 700); g.clip();
  drawHuman(g, K, 1500, 2350, 2.7, { L: LL, t: 0, turn: 0.3, headTurn: 0.4, expr: 'determined', look: [0.3, 0] });
  g.restore();
  const sk = K.spec.skin;
  ['relax', 'open', 'fist', 'point'].forEach((p, i) => drawHand(g, [1170 + i * 190, 780], Math.PI / 2, 260, { pose: p, roll: i % 2 ? Math.PI : 0.3, side: 1, skin: sk, glove: null, lw: 1.6, L: LL }));
});
