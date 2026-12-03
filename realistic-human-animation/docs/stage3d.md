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
- **Cahaya adegan** (`st.light`, v0.2): satu rig cahaya untuk semua layer yang di-relight, dan nilai `L` yang sama untuk rig 2D.
  ```js
  const L = st.light({ key: { dir: [0.55, -0.6], lz: -0.3, col: '#ffc890', k: 0.9 },   // lz: + di depan wajah, - di belakang (backlight)
                       sky: '#7a6aa8', ground: '#5a3a40', fill: 0.6,                    // isi hemisfer: langit dari atas, pantulan tanah dari bawah
                       rim: { col: '#ffc27a', k: 1.1, w: 3 }, shadow: '#120c1a' });      // rim mengikuti arah key kecuali diberi dir
  drawHuman(g, RINA, x, y, s, { ...pose, L });                                         // pakai L yang sama di layer karakter
  ```
- **Relight karakter** (`{ relight: true }` atau `{ relight: { r, key, fill, rim } }` di layer): normal ditebak dari siluet (gradien alfa di dua radius), lalu key half-lambert, isi langit/tanah, dan rim fresnel berwarna lingkungan ditambahkan di shader. Garis dan cel 2D tetap utuh; tepinya ikut "membulat" dan berwarna cahaya adegan. `r` = radius tepi dalam px frame (default 12; close-up 25–40). Butuh `st.light`.
- **Bayangan dan pantulan** (`shadow` di layer karakter): `{ ground: y, len: 0.45, skew: 0.5, a: 0.45, blur: 1.4, fade: 0.35, contact: 0.55, reflect: 0, rfade: 0.12 }`.
  - `ground` = y frame tempat kaki menapak (sama dengan y `drawHuman`). `len` = panjang bayangan per tinggi badan (+ ke arah lensa, − ke belakang), `skew` = geser samping per tinggi (tanda berlawanan dengan arah cahaya).
  - Penumbra melebar makin jauh dari kaki (contact hardening); `contact` menggelapkan lantai tepat di bawah sol.
  - `reflect` 0,15–0,3 untuk lantai basah (hujan, marmer). Warna bayangan dari `st.light({ shadow })`.
- **Lantai 3D** (`st.ground`): bidang horizontal sungguhan, jadi lantai tetap berperspektif saat kamera dolly/pan/tilt (dulu lantai di kartu datar ikut bergeser kaku).
  ```js
  st.ground({ y: 980, k: [0.45, 6], res: 0.75, draw: (g, f) => {
    // lukis dalam px frame seperti terlihat dari kamera diam. f.y(k) = y frame untuk kedalaman k, f.k(y) kebalikannya,
    // f.win = [x0, y0, w, h] area kanvas, f.paint(g, plate) = gambar plate lantai 2D apa adanya
  } });
  ```
  - `y` = y frame lantai di bidang subjek (k = 1). Garis horizon = tengah frame (H/2) karena kamera setinggi mata; lukis garis ubin dengan `f.y(k)` supaya hilang di titik yang benar.
  - Kartu yang berdiri di lantai (gedung, tiang) otomatis dipotong di garis lantainya masing-masing, jadi bagian bawah plate tidak menembus lantai. Matikan per layer dengan `clip: false`, atau geser batasnya dengan `clip: 20` (px).
  - Kabut dan fokus dihitung per piksel menurut kedalaman lantai itu sendiri.
- **Hujan / garis gerak** (`st.streaks(name, PARTS.rain({ n, k: [0.5, 4], a, col, slant, speed }))`): ratusan quad dalam satu draw call. Partikel buatan sendiri: `at(i, t) => ({ x, y, k, dx, dy, w, a, col })`.
- **Sinar matahari** (`rays` di `render`): `{ at: [x, y], k: 7, a: 1, col, decay: 0.955, len: 0.85 }`. Radial blur bright pass ke arah sumber cahaya; gedung dan orang di depannya memotong berkas. Paling terlihat saat sumber cahaya sebagian tertutup.
- **Grade v0.2**: `tone: 'aces'` (kurva filmic, bloom ditambahkan di linear lalu bahu kurva menahan highlight; `white` 0,6 = pre-gain), `grain` 0,02–0,05 (deterministik per frame), `ca` 0,4–0,8 (fringing lensa di tepi frame). `fog.height` 0,1–0,3 = kabut tanah di bagian bawah kartu jauh dan di lantai.
- **Tampilan rig** (`RIG_LOOK`, global di `05_rigcore.js`): `{ soft, sss, spec, eyes, lashes, ao }` masing-masing 0..1. Set ke 0 untuk kembali ke cel datar v0.1 per fitur, misalnya `RIG_LOOK.spec = 0` untuk gaya yang sangat grafis.
- **Biaya** (uji 9 dtk 1920x1080, 2 worker, WebGL software): rig lama 164 dtk; rig v0.2 tanpa fitur panggung baru 161 dtk; dengan lantai 3D, relight, bayangan + pantulan, hujan, sinar, ACES, grain, CA 173 dtk. Masing-masing satu kali jalan, jadi selisih kecil bisa noise.
- **Batas**:
  - Layer tetap kartu datar. Lantai sekarang bisa memakai `st.ground`, tapi benda lain yang memanjang ke arah kamera (dinding samping, meja panjang) masih kartu.
  - Relight menebak normal dari siluet saja: bagian dalam badan tetap datar; lengan di depan torso tidak mendapat rim di tepinya sendiri.
  - Bayangan diproyeksikan dari siluet kartu ke satu garis tanah; tidak jatuh ke dinding atau benda lain.
  - `st.ground` butuh `Vector4` di `src/00a_three.js`: jalankan ulang `bash tools/three_vendor.sh` untuk proyek lama.
  - Gerak kamera besar memperlihatkan tepi plate, jadi lukis plate dengan margin (contoh Kael: ±300 px).
  - `pan`/`tilt` besar membuat kartu terlihat datar.

