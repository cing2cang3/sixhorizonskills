# Panggung 3D — API `makeStage` (realistic-human-animation)

Dibaca hanya saat sebuah shot memakai panggung 3D (SKILL.md bagian 8).

## Panggung
```js
shot('S1', 0, 4.6, () => {
  const S = plates(RNG(61)), st = makeStage({ fov: 40 });
  st.layer('sky', 7, g => plateDraw(g, S.sky), { static: true, bloom: 0.35, thr: 0.6 });
  st.layer('town', 2.4, g => plateDraw(g, S.town), { static: true, bloom: 0.55, thr: 0.45 });
  st.layer('roof', 1, g => plateDraw(g, S.roof), { static: true });
  st.layer('hero', 1, (g, info) => drawHuman(g, KAEL, 520, 1780, 1.36, poseAt(info.t)), { glow: true, glowW: 2.8, bloom: 0.12, thr: 0.6 });
  st.layer('fore', 0.5, g => foreClutter(g), { static: true, fog: 0 });
  st.particles('dust', PARTS.dust({ n: 170, seed: 11, k: [0.6, 4] }), { bloom: 0.6 });
  return { st };
}, (g, local, t, X) => X.st.render(g, t, { x, y, dolly, zoom, pan, tilt, roll, shake, focus: 1, aperture: 9, fog: FOG, bloom: 1, grade: GRADE }));
```
- **Kedalaman `k`**: 1 = bidang subjek, 2 = dua kali lebih jauh, 0,5 = setengah jarak ke lensa. Saat kamera diam, setiap layer tepat menutupi frame, jadi `draw(g)` memakai koordinat frame biasa (0..W, 0..H), sama seperti shot 2D. Patokan: langit 6–8, kota 2–3, subjek 1, foreground 0,4–0,6.
- **Urutan gambar**: dari jauh ke dekat. Layer dengan `k` sama digambar sesuai urutan pembuatannya. Callback layer dipanggil berurutan juga, jadi nilai yang dihitung layer karakter (misalnya posisi telapak) bisa dibaca partikel yang dibuat sesudahnya.
- **Opsi layer**:
  - `static`: digambar ulang hanya saat jendela yang terlihat berubah.
  - `bloom`: bobot bright-pass. Cat putih hampir tidak ikut menyala.
  - `thr`: ambang bright-pass.
  - `glow` + `glowW`: masker glow.
  - `fog`: pengali kabut.
  - `dof`: pengali blur.
  - `opacity`: angka atau `fn(t)`.
- **Kamera** di `render`:
  - `x`, `y`: geser kamera, dalam px bidang subjek.
  - `dolly`: maju, sebagai fraksi jarak subjek; 0,1 berarti subjek tampak sekitar 11% lebih besar.
  - `zoom`: memperbesar lensa tanpa paralaks.
  - `pan`, `tilt`, `roll`: rotasi dalam radian, jaga di bawah 0,03.
  - `shake`: getaran handheld deterministik, dalam px.
- **Fokus**: `focus` = kedalaman yang tajam; `aperture` = blur (px) untuk benda di tak hingga. Rack focus: animasikan `focus` dari foreground (0,42) ke subjek (1) dalam 0,6–0,8 dtk.
- **Kabut**: `{ col, near, far, max }`. Lapisan di antara `near` dan `far` dicampur ke `col`, maksimal `max`. Kabut menipiskan latar tanpa harus melukis ulang plate.
- **Glow selektif**: layer `{ glow: true }` punya masker. Setiap `glowLine` yang digambar di layer itu menandai masker dengan warnanya sendiri, lalu bloom GPU membuat halonya. Halo 2D `glowLine` dimatikan di sini supaya tidak dobel. Masker hanya menyala di piksel yang terang di layar, jadi bagian gelap yang menutupi garis (lengan di depan dada) ikut memadamkan glow-nya. Benda lain yang harus menyala (mata, layar, senjata energi) ditandai dengan `glowMark(g, pts, w, k, col)`.
- **Grade**: `{ exposure, contrast, saturation, shadows: [r,g,b], highlights: [r,g,b], vignette }`. Pergeseran warna kecil saja (±0,03). Vignette biarkan 0, karena `finish()` sudah memberi vignette.
- **Partikel**: `PARTS.dust`, `PARTS.embers({ at: t => [x, y] })`, `PARTS.gather({ t: [t0, t1], to: t => [x, y] })`, `PARTS.burst({ tb, from })`. Partikel buatan sendiri: `{ n, k: [k0, k1], at: (i, t) => ({ x, y, k, size, a, col }) | null }`. Posisi harus fungsi murni dari `t`.
- **Overlay 2D** (kartu, teks) digambar sesudah `render` dengan koordinat layar. Untuk menempel ke benda 3D: `stageToScreen(st, px, py, k)`.
- **Batas**:
  - Layer tetap kartu datar; benda yang memanjang ke arah kamera (lantai atap) tidak berubah perspektifnya.
  - Gerak kamera besar memperlihatkan tepi plate, jadi lukis plate dengan margin (contoh Kael: ±300 px).
  - `pan`/`tilt` besar membuat kartu terlihat datar.

