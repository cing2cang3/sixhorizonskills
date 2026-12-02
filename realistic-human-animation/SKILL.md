---
name: "realistic-human-animation"
description: "Animasi 2D semi-realistis dengan manusia berproporsi normal (5 jari beruas, wajah Loomis, tubuh 7,5 kepala, ekspresi, lip sync) ke HTML + MP4; juga untuk karakter The Sixth Horizon."
---

# Realistic Human Animation

Membuat adegan animasi 2D bergaya film animasi semi-realistis (garis tinta meruncing, cel shading, latar dilukis) dengan **rig manusia berbasis anatomi**. Kepala, torso dan tangan dibangun dari titik 3D lalu diproyeksikan, jadi wajah tetap benar saat menoleh, jari menekuk di sendi yang benar, dan proporsi tidak berubah antar shot. Output: satu HTML yang bisa diputar dengan suara + MP4 dari kode yang sama.

`SK` = folder skill ini, `P` = folder proyek.

## 0. Batas yang harus jujur disampaikan
- Ini gambar dari kode, bukan AI gambar/video. Hasilnya "semi-realistis film animasi": proporsi dan konstruksi nyata, gaya tetap digambar (cel). Bukan fotorealistis, tanpa tekstur kulit/pori.
- Yaw kepala/badan maks ±0,6 rad (3/4). Profil penuh, tampak belakang, berbaring, dan akrobatik belum didukung. Duduk/berlutut bisa lewat foreshortening (`fsLegL/R`) tapi perlu dicek ketat.
- Kalau premis butuh sudut di luar batas itu, katakan di awal dan tawarkan framing lain (3/4 + gerak kamera, siluet, over-the-shoulder) daripada diam-diam menghasilkan anatomi rusak.
- Panggung 3D (bagian 8) merender lewat WebGL software di perender headless, jadi lebih lambat. Di uji Kael, render penuhnya 129 dtk, sedangkan versi 2D 69 dtk. Panggung ini butuh npm sekali untuk membangun `src/00a_three.js`. Lapisan-lapisannya tetap kartu datar, jadi ini bukan karakter 3D.

## 1. Klarifikasi sebelum membangun
Jangan mengarang premis. Tanyakan sekaligus dalam satu pesan, hanya yang belum diberikan:
- **Siapa** (tiap karakter: pria/wanita, usia kasar, warna kulit, rambut, pakaian), **di mana/kapan**, **apa yang terjadi** dari awal sampai akhir, **dialog** (kalau ada).
- **Durasi** (default 30 dtk) dan **format**: 16:9 1920x1080 (default) atau Short 9:16 1080x1920.
- **Rencanakan bersama dulu** (lembar cast disetujui dulu) atau **langsung kerjakan** (default).
Saat menyerahkan, sebut dalam satu baris setiap pilihan yang dibuat atas nama user (warna baju, nama, gaya rambut).

## 2. Mulai proyek
Kode rig ada di repo GitHub `cing2cang3/sixhorizonskills` (folder `realistic-human-animation/`), bukan di file ini. Ambil dengan `git clone`; jangan mengetik ulang kode rig. Renderer, kit tinta/cat dan audio memakai skill **cinematic** yang sudah terpasang (folder saudara `cinematic/` di sebelah folder skill ini).
```bash
SK="<base directory skill ini>"; P="<folder proyek>"           # P default: ./<slug>-realistic/
CIN="$(dirname "$SK")/cinematic"; [ -f "$CIN/scripts/new_cinematic.sh" ] || CIN="$(dirname "$(find / -path '*/cinematic/scripts/new_cinematic.sh' 2>/dev/null | head -1)")/.."
bash "$CIN/scripts/new_cinematic.sh" "$P"
RIG=/tmp/sixhorizonskills; RIG_REF="${RIG_REF:-main}"           # nanti kunci ke tag, mis. RIG_REF=v0.1
if [ -d "$RIG/.git" ]; then git -C "$RIG" pull --ff-only -q; else git clone -q --depth 1 --branch "$RIG_REF" https://github.com/cing2cang3/sixhorizonskills.git "$RIG"; fi
RH="$RIG/realistic-human-animation"
bash "$RH/install.sh" "$P"                                        # Sixth Horizon: bash "$RH/install.sh" "$P" sixth-horizon
```
Kalau `git clone` gagal (jaringan diblokir, repo privat), katakan terus terang dan minta user melampirkan zip repo; jangan menulis ulang rig dari ingatan. Commit yang dipakai tercatat di `P/.rig-version`; sebutkan saat menyerahkan.
- Scaffold cinematic membawa contoh "The Straw Hat": hapus `src/10_example.js`, tulis ulang `src/beats.json` (judul, durasi, cue) dan `audio/audio.py` untuk adeganmu (cue lama tidak ada lagi). Cek cepat bahwa rig hidup: definisikan `window.CAST`, lalu `node build.mjs && node render.mjs --design`.
- **Short 9:16**: di `src/00_core.js` ganti `const W = 1920, H = 1080` → `const W = 1080, H = 1920`; di `build.mjs` ganti `width="1920" height="1080"` → `width="1080" height="1920"`.
- **Sixth Horizon**: `bash "$RH/install.sh" "$P" sixth-horizon` supaya preset `src/12_sixth_horizon.js` ikut (lihat bagian 7).
- Urutan file: kit cinematic `00`–`04` (+ `00a_three.js` bila memakai panggung 3D), rig `05_rigcore` `06_hand` `07_head` `08_hair` `09_body`, gerak `11_motion`, panggung `11_stage3d`, preset `12_*`, adegan `10_*`/`20_*`, `90_design.js` (lembar cast + cek anatomi), `99_main.js`. Jangan ubah file rig kecuali memperbaiki bug; kalau memperbaiki, sebutkan file dan perubahannya supaya bisa di-commit ke repo (bukan ke SKILL.md).

## 3. Cast dulu, lalu lembar cast
1. Baca Lampiran A (API rig) dan Lampiran B (anatomi) sebelum menulis kode karakter.
2. Definisikan tiap karakter dengan `makeHuman({...})` di file adegan dan daftarkan di `window.CAST = [{ name, h, note }]`.
3. `node build.mjs && node render.mjs --design` → `build/design/design-sheet*.png`: tiap karakter depan + 3/4 di atas penggaris kepala, 5 ekspresi, 6 pose tangan. **Lihat gambarnya** dan jalankan QC anatomi (Lampiran B, 10 poin). Mode rencana bersama: kirim lembar ini dan tunggu persetujuan.
4. Semua desain original. Jangan meniru karakter, kostum, atau logo dari franchise yang ada.

## 4. Akting dengan rig
- Shot: `shot(name, t0, t1, prep, draw, { in })`; lukis latar sekali di `prep` dengan `makePlate`, gambar karakter tiap frame dengan `drawHuman(g, H, x, y, s, pose)`. Kamera `cam()` bergerak on ones; karakter on twos (`tt = on2(t)`).
- Pose kunci ditahan, gerak pendek dan tegas (`kf` dengan `E.out3`, `E.in2`), antisipasi sebelum gerak besar, overshoot kecil di akhir. Selalu ada `breath`, `blinkAt(tt, seed)`, dan `weight` supaya karakter tidak kaku.
- Ekspresi berubah lewat `mixFace(a, b, k)` dalam 0,2–0,4 dtk, alis dulu, mulut menyusul. Dua perasaan sekaligus: `faceBlend({ determined: 0.8, angry: 0.3 })`.
- Lapisan gerak (`src/11_motion.js`, Lampiran D): pose kunci lewat `poseTrack` (crossfade, bukan lompatan), `idleLayer` supaya karakter diam tetap hidup, `gestureLayer` untuk angguk/geleng/menghela napas, `spring`/`springV` untuk overshoot dan tubuh yang menyusul (kepala telat, lengan mengendap), `hairFollow` untuk rambut yang tertinggal saat kepala menoleh.
- Dialog: `visemesFromText(teks, t0, dur)` + `viseme: speak(t, LINE)` (pakai `t` asli). Samakan dengan voiceover bila ada.
- Kontak (tangan di wajah, memegang benda): `ctx.headPt`, `reachArm`, `fs` lengan atas 0,45–0,6, urutan `'top'`. Lihat contoh IK di Lampiran A.
- Satu arah cahaya `L` untuk semua karakter dan latar dalam satu adegan.
- Close-up tangan/wajah adalah nilai jual skill ini: rencanakan minimal satu shot dekat yang memamerkan tangan atau wajah di setiap adegan yang cocok.

## 5. Suara
Edit `audio/audio.py` (pakai `audiolib`: musik, ambience, SFX di cue dari `beats.json`), jalankan `./py audio/audio.py build/audio.wav`. Voiceover hanya kalau diminta.

## 6. Render, QC, kirim
1. `node build.mjs` → `node render.mjs --stills <waktu tiap shot dan di kedua sisi tiap cut>` → buka `build/stills/sheet.jpg`.
2. QC: 10 poin anatomi (Lampiran B) + `$CIN/references/review.md` (komposisi, kontinuitas, akting, suara). Perbaiki, ulangi still. Gaya: `$CIN/references/look.md`.
3. `node render.mjs` (atau `--scale 0.5` untuk draft) → `build/<slug>.mp4` + contact sheet `build/review/`.
4. Kirim MP4 (dan HTML bila diminta) dengan satu baris: resolusi, durasi, audio, dan pilihan yang dibuat atas nama user. Kalau ada revisi, pindahkan versi lama ke `P/v1/` dulu.
5. Pelajaran baru dari feedback user: tawarkan untuk ditambahkan ke skill ini (Lampiran B) supaya berlaku di proyek berikutnya.

## 7. Mode The Sixth Horizon
Untuk episode/adegan Sixth Horizon: ekstrak preset (bagian 2), pakai format Short sesuai kebutuhan, dan **baca juga skill `sixth-horizon-style`** (bible, Shot ID dan ID aset, canon terkunci, kartu informasi, bloom, multiplane, audio). Aturan skill itu tetap berlaku; yang diganti hanya karakternya:
- Pakai `SH_CAST.kael` dan `SH_CAST.aethra` dari `src/12_sixth_horizon.js` (didaftarkan juga di `window.CAST` untuk lembar cast) sebagai pengganti rig lama `kael()`. Glow kekuatan lewat `pose.glow` (0..1). Kostum Kael mengikuti lembar desain CellCog yang disetujui user (jas obsidian, pelindung bahu putih + panel dada V berlist emas, garis emas dari sisi torso ke depan kaki, kerah tinggi, sarung tangan bermanset, bot setinggi betis); jangan menyimpang dari desain itu tanpa diminta.
- Hero lain: tambahkan ke `SH_CAST` dengan pola yang sama (palet dari tabel palet hero di sixth-horizon-style, `decor`/`decorArm` untuk detail kostum, misalnya headphone Rhyon sebagai `decorTop` memakai `ctx.headPt`).
- Detail yang belum ada di bible (gaya rambut Aethra = bun, patch ungu di rompi) adalah tebakan; sebutkan saat menyerahkan dan perbarui preset begitu bible menjawabnya.
- Kit dunia dan gaya dari sixth-horizon-style (bloom, kartu, multiplane, kota Elyndra) diekstrak dari SKILL.md skill itu. **Jangan** ambil `05_kael.js` lama (fungsi `ik2`-nya bentrok dengan rig ini):
```bash
python3 - "$(dirname "$SK")/sixth-horizon-style/SKILL.md" "$P" <<'PY'
import re, sys
s = open(sys.argv[1]).read()
for name, code in re.findall(r"### `src/(\S+)`.*?\n`{3}js\n(.*?)`{3}", s, re.S):
    if name in ('10_world_elyndra.js', '15_style.js'): open(f"{sys.argv[2]}/src/{name}", 'w').write(code)
PY
```
  `10_world_elyndra.js` sudah mendeklarasikan `const CUE = B.cues` (jangan deklarasi ulang di file adegan) dan membaca cue `migraine`/`gravity`; definisikan `const MOON = { lx: 0.55, ly: -0.83 }` di file adeganmu (dulu ada di `05_kael.js`). Hapus `src/10_example.js` saat memakai file ini.

## 8. Panggung 3D dan efek kamera (opsional)
Untuk shot yang kameranya bergerak atau butuh kesan film: `bash tools/three_vendor.sh` sekali di proyek, lalu baca `$RH/docs/stage3d.md` (API `makeStage`) dan bangun shot dengannya. Hasilnya:
- Paralaks perspektif asli antar layer.
- Depth of field dan rack focus.
- Kabut menurut kedalaman.
- Glow hanya pada garis yang ditandai (garis emas Kael lewat `glowLine`).
- Partikel 3D (`PARTS.dust/embers/gather/burst`).
- Color grading.

Aturannya:
- Satu shot = satu panggung, dibuat di `prep`, dirender di `draw` dengan `st.render(g, t, cam)`. Kartu dan teks digambar sesudahnya dalam koordinat layar.
- Wajah, tangan, dan tubuh tetap digambar rig 2D di layer `k = 1`, jadi QC anatomi (Lampiran B) tetap berlaku. Panggung tidak mengubah gambar karakter.
- Fokus: `aperture` 8–12 untuk shot lebar, 14–20 untuk close-up. Jangan blur subjek kecuali sedang rack focus.
- Gerak kamera kecil dan termotivasi: dorong 0,05–0,15, geser ±100 px, `roll` di bawah 0,015. `shake` hanya untuk benturan (dekay sekitar 0,3 dtk).
- Sixth Horizon: layer karakter pakai `{ glow: true }` supaya garis emas dan blueprint menyala lewat bloom GPU, sedangkan panel dan pelindung bahu putih tidak ikut menyala. Fungsi `bloom()` 2D dari sixth-horizon-style tidak dipakai di shot panggung.
- QC tambahan: tepi plate tidak terlihat di akhir gerak kamera; layer foreground buram dan tidak menutupi wajah; glow tidak menyala di cat putih atau kulit.

## Lampiran A — API rig

Semua fungsi global (file digabung `build.mjs`). Satuan tubuh: 1 kepala = 100 unit (`HU`). Ruang tubuh: titik (0,0) di lantai di antara kaki, y ke BAWAH (kepala orang 7,5 kepala ada di y = -750). Sudut layar dalam radian: `Math.PI/2` = lurus ke bawah, `0` = ke kanan, `-Math.PI/2` = ke atas. `L` / `R` = anggota tubuh di sisi kiri / kanan LAYAR.

### Karakter

```js
const RINA = makeHuman({
  sex: 'f',                 // 'm' | 'f'  (proporsi bahu, pinggul, leher, tangan, wajah)
  heads: 7.3,               // tinggi dalam kepala (default m 7.5, f 7.3; heroik 7.7–8)
  build: 1,                 // 1 rata-rata, 1.1–1.2 atletis, 0.9 ramping
  shape: { shoulders: 1, chest: 1, waist: 1, hips: 1, thighs: 1, calves: 1, arms: 1, neck: 1 }, // pengali lebar per bagian
                            // pria heroik: { shoulders: 1.1, chest: 1.08, waist: 0.9, hips: 0.92, thighs: 1.08, calves: 1.1, arms: 1.2, neck: 1.18 }
  muscle: 0.35,             // 0..1: seberapa terbaca otot (dada, perut, obliq, garis V panggul, paha, betis) di kulit atau kostum ketat
  skin: SKIN.medium,        // SKIN.light | medium | tan | deep, atau objek {base, sh, deep, rim, nail, line, lip, blush}
  eyes: '#3a2a20', browCol: null,
  hair: { style: 'long', col: '#1e1416', part: -0.5, length: 1, fringe: 0.6, volume: 1 },
        // style: short | swept | long | bob | bun | buzz | bald
  face: { jaw: 1, chin: 1, cheek: 1, eyeSize: 1, eyeTilt: 0.012, noseLen: 1, noseW: 1, lips: 1, brow: 1, mouthW: 1, stubble: 0.12 },
  outfit: { top: '#c9a46a', topSh: null, sleeves: 'long' /* long|short|none */, collar: 'crew' /* crew|v|high|none */,
            bottom: '#3b4252', legs: 'long' /* long|shorts|skirt */, shoes: '#2a2024', gloves: null, belt: null, tuck: null,
            boots: null, bootTop: 0.45, tight: false, // bot setinggi betis (0..1 dari lutut ke pergelangan); tight = otot terbaca menembus atasan
            rim: null, line: null },   // top === bottom → baju terusan tanpa sambungan (suit); top: null → bertelanjang dada
  decor(g, ctx) {},         // detail kostum setelah torso (pakai ctx.torsoPt)
  decorArm(g, ctx, side, A, aw) {},  // setelah tiap lengan baju, sebelum tangan (manset, jam, garis)
  decorShoulder(g, ctx, side, A, aw) {}, // di atas bahu, setelah lengan depan (pelindung bahu yang ikut berputar dengan lengan atas)
  decorLegs(g, ctx) {},     // setelah kaki dan torso (garis di paha/betis, saku kargo) memakai ctx.legPt
  decorTop(g, ctx) {},      // paling akhir
});
```

### Menggambar

```js
const ctx = drawHuman(g, RINA, x, y, s, pose);   // x, y = titik lantai di layar; s = px per unit (tinggi badan ≈ heads*100*s px)
```

`pose` (semua opsional):

| kunci | arti |
|---|---|
| `t` | waktu (biasanya `on2(t)`), untuk rambut/angin |
| `L` | arah cahaya `{lx, ly}` (vektor ke arah cahaya). Sama untuk semua karakter di satu adegan |
| `turn` | yaw badan, ±0.6 maks (3/4). + = menghadap ke kanan layar |
| `headTurn`, `nod`, `tilt` | yaw kepala (default = turn), angguk (+ ke atas), miring layar |
| `lean`, `weight`, `breath` | condong badan (rad), tumpuan berat −1..1 (kontrapposto), napas 0..1 |
| `armL`, `armR` | `[sudutLenganAtas, sudutLenganBawah]` sudut LAYAR absolut |
| `fsL`, `fsR` | foreshortening `[lenganAtas, lenganBawah]` 0.3–1 (lengan mengarah ke/menjauh kamera) |
| `armLOrder` | `'back'` (di belakang torso) / `'front'` / `'top'` (di atas kepala, untuk tangan di wajah). Default otomatis |
| `handL`, `handR` | nama pose atau `{ pose, roll, flex, dev, bend, curl, spread, thumb }` |
| `legL`, `legR`, `footL`, `footR` | sudut kaki `[paha, betis]`, atau target pergelangan kaki (ruang tubuh) untuk IK. Default berdiri |
| `fsLegL`, `fsLegR`, `footYawL/R` | foreshortening kaki (duduk/berlutut), arah ujung sepatu |
| `expr` | nama (`neutral smile happy sad angry determined pain shock fear confused sleepy laugh`) atau objek wajah |
| `viseme`, `visemeK` | bentuk mulut lip sync (nama atau objek dari `speak()`); hanya mengganti mulut |
| `look`, `blink` | arah mata `[x, y]` −1..1, kedip 0..1 |
| `glow` | dipakai decor preset (Sixth Horizon) |
| `lwK` | pengali tebal garis |

`ctx` yang dikembalikan: `J` (sendi ruang tubuh), `T`/`TP` (ruang tubuh → layar), `hm` (matriks kepala), `headPt([x,y,z])` (titik di kepala → layar), `torsoPt(y, u)` (titik di depan torso; `y = h.yh(tinggiDalamKepala)`, `u` −1..1 melintang), `legPt(side, 'th'|'sh', s, off)` (titik di paha/betis; `off` +1 = tepi luar, −1 = tepi dalam), `s`, `ls`, `lw`.

Kostum yang bagus menempel pada landmark tubuh, bukan pada koordinat layar: panel dan garis dibangun dari `torsoPt`/`legPt`, jadi ikut menoleh, bernapas, dan berganti tinggi badan. Lihat preset Sixth Horizon (`$RH/preset/12_sixth_horizon.js`) sebagai contoh lengkap: panel dada, pelindung bahu (`decorShoulder` + `shoulderPlate`), garis emas dari torso ke kaki, manset sarung tangan, bot.

### Wajah

Kunci objek wajah (−1..1 atau 0..1; alis bisa `[kiri, kanan]`): `browIn browOut browDown lidUp lidLow smile cheek open wide press teeth lipIn sneer look`.
- `mixFace(a, b, k)` — campur dua ekspresi (untuk transisi: `mixFace('neutral', 'pain', E.out3(seg(t, t0, t0+0.3)))`).
- Lip sync: `const LINE = visemesFromText('Hai, apa kabar?', t0, durasi)` lalu tiap frame `viseme: speak(t, LINE)` (pakai `t` asli, bukan `on2`, supaya mulut kena tiap bunyi). Ejaan Indonesia fonetik, jadi pemetaan huruf→mulut cukup akurat. Untuk voiceover sungguhan, samakan `t0`/durasi tiap kalimat dengan audio.
- `blinkAt(t, seed)` — kedipan alami tiap 2,5–4,5 dtk.

### Tangan

Pose: `relax open flat fist point grip claw pinch press tense`. Override: `curl: [telunjuk, tengah, manis, kelingking]` (0 lurus .. 1 kepal, atau `[mcp, pip, dip]` per jari), `spread` 0..1, `thumb: { opp, curl, out }`.
Orientasi: `roll` memutar tangan di sumbu panjangnya (0 = punggung tangan ke kamera, π = telapak), `flex` (+ menekuk ke arah telapak), `dev` (tekuk samping), `bend` (tambahan sudut arah tangan dari lengan bawah, rad).
`drawHand(g, wristPx, dirRad, pxPerHead, opts)` bisa dipakai sendiri untuk close-up tangan.

### IK dan kontak

```js
const pz = { turn: 0.15, tilt: -0.1, fsR: [0.5, 0.92], expr: 'pain' };
const temple = headPointAt(H, pz, [0.36, -0.12, 0.08]);            // titik di kepala -> ruang tubuh
pz.armR = reachArm(H, pz, 'R', [temple[0] + 10, temple[1] + 30]);   // pergelangan sedikit di bawah titik sentuh
drawHuman(g, H, x, y, s, { ...pz, armROrder: 'top', handR: { pose: 'press', roll: -1.3, bend: 0.35 } });
```
Titik kepala berguna (ruang kepala, kepala = 1): pelipis `[±0.36, -0.12, 0.08]`, pipi `[±0.25, 0.12, 0.22]`, dagu `[0, 0.5, 0.27]`, mulut `[0, 0.31, 0.35]`, dahi `[0, -0.25, 0.3]`.
`ik2(root, target, L1, L2, bend)` untuk rantai lain (kaki: `H.th`, `H.sn`). Tekukan siku default keluar ke samping; tangan ke wajah hampir selalu butuh `fs` lengan atas 0.45–0.6.

### Kepala/rambut saja (close-up ekstrem, lembar ekspresi)

```js
const hm = mat(cx, cy, tilt, headPx);   // pusat kepala di layar, tinggi kepala px
drawHairBack(g, hm, headPx, H.spec, hpose); drawHead(g, hm, headPx, H.spec, hpose);
```

## Lampiran B — Anatomi dan QC

Rig sudah menyimpan proporsi ini. Dokumen ini untuk (1) tahu kapan sebuah pose melanggarnya, (2) mengecek still sebelum render penuh. Semua ukuran dalam "kepala" (puncak tengkorak sampai dagu).

### Tubuh dewasa berdiri (7,5 kepala; wanita 7,3)
- Dari lantai: dagu 6,5 · bahu (akromion) ~6,05 · puting ~5,4 · siku dan pinggang/pusar ~4,6 · pergelangan tangan dan selangkangan ~3,6 · ujung jari tengah paha ~2,9 · lutut ~2 · pergelangan kaki ~0,26.
- Lebar bahu pria ~2 kepala, wanita ~1,6. Pinggul wanita lebih lebar dari pinggang, pria hampir lurus.
- Lengan atas 1,4 · lengan bawah 1,15 · tangan 0,75 (dagu sampai tengah dahi). Paha ≈ betis ≈ 1,8.
- Leher terlihat dari depan pendek (±0,2–0,3 kepala): otot trapezius turun miring dari bawah telinga ke bahu; bahu bukan garis datar seperti gantungan baju. Otot sternokleidomastoid membentuk V ke lekuk leher.
- Torso pria berbentuk V: lat melebar di bawah ketiak, rusuk menyempit ke pinggang, obliq sedikit menonjol di atas tulang panggul. Wanita: pinggang sempit, pinggul paling lebar di trokanter.
- Paha bertemu di selangkangan (garis dalam paha mulai dari selangkangan, bukan dari sendi pinggul); lutut dan kaki berada di dalam lebar pinggul, jadi kaki menyempit ke bawah. Betis bagian dalam lebih rendah dan lebih penuh dari bagian luar.
- Lengan yang tergantung di samping digambar DI BELAKANG torso (tudung bahu terlihat lewat tepi torso, ketiak tersembunyi). Lengan yang menyilang badan di DEPAN. Tangan di wajah: `armXOrder: 'top'`.

### Kepala (konstruksi Loomis)
- Mata di garis tengah kepala (bukan di atas). Lebar kepala = 5 lebar mata, jarak antar mata = 1 lebar mata.
- Wajah tiga bagian sama: garis rambut → alis → dasar hidung → dagu. Telinga dari alis sampai dasar hidung.
- Mulut sepertiga jarak dari hidung ke dagu; sudut mulut kira-kira di bawah pupil. Lebar hidung ≈ jarak sudut dalam mata.
- Iris tertutup sedikit oleh kelopak atas saat santai; putih mata di atas iris = kaget/takut saja.
- Saat menoleh, semua fitur bergeser bersama di bola kepala; mata sisi jauh lebih sempit, garis batang hidung muncul di sisi jauh. Rig dibatasi ±0,6 rad (3/4). Profil penuh dan tampak belakang belum didukung: kalau cerita butuh, ubah framing (3/4 + kamera, siluet, over-the-shoulder dari belakang bahu dengan kepala 3/4).
- Saat mulut terbuka, rahang dan dagu turun (siluet berubah), bukan hanya lubang di wajah.

### Tangan
- 5 jari: ibu jari 2 ruas bebas (tulang ketiganya di dalam bantalan telapak), 4 jari masing-masing 3 ruas (proporsi ±46/30/24 %).
- Jari tengah terpanjang; telunjuk ≈ jari manis; ujung kelingking di ruas terakhir jari manis. Buku jari membentuk lengkung.
- Tangan santai: jari menekuk makin banyak dari telunjuk ke kelingking. Kepalan: ujung jari masuk ke telapak, ibu jari menutup di depan ruas tengah telunjuk–tengah (rig memakai IK ibu jari untuk ini). Ibu jari yang mencuat keluar dari kepalan = salah.
- Ukuran: tangan menutup wajah dari dagu ke dahi. Tangan yang terlalu kecil adalah tanda paling cepat "animasi murahan".

### Gerak
- Siku dan lutut hanya menekuk satu arah. Siku tidak pernah lebih tinggi dari bahu kecuali lengan memang diangkat.
- Kaki menapak di lantai (y pergelangan ≈ −26 unit saat berdiri); tumpuan berat menggeser pinggul dan memiringkan bahu berlawanan (`weight`).
- Bagian yang menyentuh (tangan di pelipis, tangan memegang benda) memakai IK atau titik `headPt`, supaya tetap menempel saat kepala/badan bergerak.

### QC anatomi (cek di `--design` dan di still setiap shot)
1. Hitung jari setiap tangan yang terlihat: 5 (atau kurang hanya karena tertutup, dan itu masuk akal dari sudutnya).
2. Tidak ada jari yang menekuk ke belakang, ibu jari di sisi yang benar (sisi tubuh untuk lengan tergantung dengan punggung tangan ke kamera).
3. Proporsi sama di setiap shot (ukur dengan penggaris kepala di lembar cast; `heads` tidak boleh berubah antar shot).
4. Mata sejajar, pupil melihat ke arah yang sama, kedua mata tidak juling kecuali disengaja.
5. Mulut di bawah hidung dan bergerak bersama rahang; lip sync kena bunyi vokal.
6. Siku/lutut menekuk ke arah yang benar; lengan tidak menembus badan atau wajah (tangan di wajah: urutan 'top').
7. Tangan yang menyentuh benar-benar menempel (tidak melayang 5 px di depan wajah).
8. Leher masuk ke kerah; tidak ada celah kulit atau garis kerah aneh.
9. Kaki menapak; kedua sepatu menghadap sesuai arah badan.
10. Yaw kepala dan badan ≤ 0,6; tidak ada wajah yang "rusak" karena menoleh terlalu jauh.

### Pelajaran dari uji (perbarui terus)
- Tangan bersarung gelap di atas latar gelap: rig memberi rim light per jari; jangan matikan, dan beri sarung tangan nilai warna sedikit lebih terang dari kostum.
- Tangan yang meraih sesuatu (jam tangan, wajah): pakai `reachArm` tanpa `bend`; rig memilih siku yang keluar ke samping. Lengan atas yang menyilang dada = salah tekuk.
- Arah pandang `look` dihitung di layar: kalau benda ada di kiri layar, `look[0]` negatif (bukan mengikuti sisi tangan).
- Gerak membuka sebelum mengepal (antisipasi) perlu `curl` ≥ 0 dan `spread` naik; curl negatif membuat jari saling silang.
- Close-up tangan: `drawHand` langsung dengan `pxPerHead` 700–1000 dan lengan bawah dari `limbShape`; cek di still bahwa kepalan benar-benar menutup (siluet memendek, buku jari terlihat).
- Kepalan paling terbaca dari depan atau 3/4 depan (`roll` 0,75–0,9π dengan tangan menghadap kamera); dari samping kepalan memang berbentuk blok.
- Baju terusan (top === bottom) tidak boleh punya garis di pinggang: rig menggambar kaki dulu dan torso menutup panggul tanpa garis tinta di keliman.
- Kostum terlihat murahan kalau panelnya hanya bentuk datar: beri bidang bayangan di sisi yang menjauhi cahaya, highlight tipis di puncak lengkungan, dan garis aksen yang mengikuti otot (lihat preset Kael).

## Lampiran D — Panggung 3D dan gerak

### Kapan dipakai
- **Panggung 3D** (`src/11_stage3d.js` + `src/00a_three.js`): untuk shot yang kameranya bergerak atau butuh optik. Fiturnya: paralaks perspektif asli, fokus kamera (depth of field) dan rack focus, kabut atmosfer per kedalaman, glow hanya pada garis yang ditandai, partikel 3D, dan color grading. Karakter dan latar tetap digambar 2D; three.js hanya menaruhnya di kedalaman dan mengurus kamera serta optik.
- **Lapisan gerak** (`src/11_motion.js`): berguna di semua shot, dengan atau tanpa panggung. Isinya: crossfade antar pose, lapisan aditif (idle, gestur), ekspresi berbobot, pegas dan follow-through.
- Biaya: di uji Kael (9:16, 11 dtk, 2 worker, render WebGL lewat software) render penuh butuh 129 dtk, sedangkan versi 2D yang sama 69 dtk. Pakai `--scale 0.5` untuk draft.

### Menyiapkan
`bash tools/three_vendor.sh` dari folder proyek, sekali saja. Hasilnya `src/00a_three.js` (sekitar 0,5 MB, three r187, tanpa addon) yang ikut terbundel ke HTML. Tanpa file ini, `makeStage` gagal; fungsi lain tetap jalan.

### Panggung
API lengkap `makeStage` (layer, kamera, fokus, kabut, partikel, grading) ada di `$RH/docs/stage3d.md`. Baca file itu hanya saat shot memakai panggung.

### Gerak
- `poseTrack([{ t, pose, fade, ease }])` → `t => pose`. Setiap kunci melakukan crossfade dari keadaan track saat itu. `pose` boleh berupa objek atau `fn(t)` (siklus jalan, raihan hidup); crossfade antara dua fungsi sama dengan crossfade dua klip yang sedang bergerak.
- `poseBlend(a, b, k)` dipakai di dalam track:
  - Pose tangan (`'fist'`, `'relax'`) diurai jadi angka, jadi tangan benar-benar menutup secara bertahap.
  - `expr` dan `viseme` dicampur lewat `mixFace`.
  - `roll` yang hilang di salah satu sisi mengambil nilai sisi lain.
- `addPose(base, delta, w)` + `withDefaults(h, pose)`: lapisan aditif. `idleLayer(t, { seed, amt })` memberi napas, pergeseran berat badan, ayunan kecil, dan kepala bergerak mikro. `gestureLayer(t, t0, 'nod'|'shake'|'sigh'|'flinch'|'lookAround', amt)` memberi gestur dengan amplop sendiri.
- `faceBlend({ determined: 0.85, angry: 0.3, sad: 0.1 })`: dua perasaan sekaligus di satu wajah.
- **Pegas**:
  - `spring(key, target, t, { f, z, t0 })`: `f` = frekuensi dalam Hz (2–3 untuk lengan, 1,5–2 untuk kepala), `z` = redaman (0,4–0,5 sedikit overshoot, 1 tanpa overshoot).
  - `springV` untuk array (dua sudut lengan), `damped(key, target, t, lambda)` untuk pengejaran eksponensial.
  - Pegas berintegrasi ulang dari `t0`, jadi frame yang dirender acak tetap identik. `key` harus unik per shot dan per bagian. `target` adalah fungsi waktu: berikan `s => track(on2(s)).armR`, bukan nilai.
- **Follow-through**:
  - `hairFollow(key, headTurnFn, t, { base, k })`: `wind` bertanda, rambut tertinggal saat kepala menoleh lalu mengendap.
  - `lagged(fn, t, d)`: bagian yang menyusul sedikit terlambat.
  - `vel(fn, t)`: laju perubahan sebuah sinyal.
- **Pola yang terbukti di uji Kael**:
  - Lengan naik lewat crossfade 0,6 dtk, lalu `springV` (f 2,2, z 0,42) memberi overshoot kecil.
  - Kepala menyusul dengan `spring` (f 1,8).
  - Kepalan menutup lewat `spring` pada nilai curl (f 3,2, z 0,5), lalu di-clamp ke 1, sehingga terasa seperti meremas.
  - Wajah memakai `faceBlend` dengan bobot marah naik-turun, plus `gestureLayer('nod')` di akhir.
