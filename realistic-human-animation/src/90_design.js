// ---------- design sheet / anatomy check (node render.mjs --design, or open the page with ?design=1) ----------
// Draws every character in window.CAST = [{ name, h (from makeHuman), note, pose }] front and three-quarter on a head-unit
// ruler, a row of expressions, and the hand poses — the sheet to approve before building shots, and the sheet to check
// proportions, finger counts and faces against the anatomy QC in SKILL.md (Lampiran B).
window.renderDesign = function () {
  const g = CTX; g.setTransform(SC, 0, 0, SC, 0, 0);
  g.fillStyle = '#e9e1cf'; g.fillRect(0, 0, W, H);
  const cast = window.CAST || [], L = { lx: -0.6, ly: -0.8 }, portrait = H > W;
  const label = (x, y, txt, sz = 26, a = 1) => { g.fillStyle = css(P.ink, a); g.font = `600 ${sz}px Georgia, "Times New Roman", serif`; g.textAlign = 'center'; g.fillText(txt, x, y); };
  g.textAlign = 'left'; g.fillStyle = css(P.ink); g.font = '600 40px Georgia, serif'; g.fillText((B.title || '') + ': cast sheet', 40, 60);
  if (!cast.length) { label(W / 2, H / 2, 'define window.CAST in a scene file'); return document.getElementById('c').toDataURL('image/png'); }
  const n = cast.length, colW = (portrait ? W : W * 0.62) / n, feetY = portrait ? H * 0.46 : H * 0.93;
  const tallest = Math.max(...cast.map(c => c.h.N)), s = Math.min((feetY - 110) / (tallest * HU), colW / 2 / (2.4 * HU));
  // head-unit ruler for the tallest figure
  g.strokeStyle = css(P.ink, 0.18); g.lineWidth = 1; g.font = '16px Georgia'; g.fillStyle = css(P.ink, 0.5);
  for (let i = 0; i <= Math.ceil(tallest); i++) { const y = feetY - i * HU * s; g.beginPath(); g.moveTo(20, y); g.lineTo(n * colW, y); g.stroke(); g.fillText(String(i), 22, y - 3); }
  cast.forEach((c, i) => {
    const x0 = colW * i;
    drawHuman(g, c.h, x0 + colW * 0.3, feetY, s, { L, ...(c.pose || {}) });
    drawHuman(g, c.h, x0 + colW * 0.72, feetY, s, { L, turn: 0.45, expr: 'smile', ...(c.pose || {}) });
    label(x0 + colW * 0.5, feetY + 34, c.name, 26); if (c.note) label(x0 + colW * 0.5, feetY + 62, c.note, 18, 0.7);
  });
  // expressions (head close-ups) and hands
  const ex = ['neutral', 'smile', 'angry', 'sad', 'shock'], ox = portrait ? 40 : W * 0.64, oy = portrait ? H * 0.52 : 120;
  const cw = portrait ? (W - 80) / ex.length : (W * 0.36 - 20) / ex.length, hs = cw * 0.8;
  cast.slice(0, 2).forEach((c, r) => { ex.forEach((e, j) => {
    const hm = mat(ox + cw * (j + 0.5), oy + hs * 0.55 + r * hs * 1.6, 0, hs);
    drawHairBack(g, hm, hs, c.h.spec, { turn: j % 2 ? 0.3 : -0.2 });
    drawHead(g, hm, hs, c.h.spec, { turn: j % 2 ? 0.3 : -0.2, expr: e, L });
    if (r === 0) label(ox + cw * (j + 0.5), oy - 6, e, 18, 0.7);
  }); });
  const hy = portrait ? H * 0.88 : H * 0.8, poses = ['relax', 'open', 'fist', 'point', 'grip', 'pinch'], hw = (portrait ? W - 80 : W * 0.36) / poses.length;
  poses.forEach((p, j) => { drawHand(g, [ox + hw * (j + 0.5), hy - hw * 0.55], Math.PI / 2, hw * 1.15, { pose: p, roll: j % 2 ? Math.PI : 0, side: 1, skin: cast[0].h.spec.skin, glove: cast[0].h.spec.outfit.gloves, lw: 1.6, L }); label(ox + hw * (j + 0.5), hy + hw * 0.45, p, 16, 0.7); });
  return document.getElementById('c').toDataURL('image/png');
};
