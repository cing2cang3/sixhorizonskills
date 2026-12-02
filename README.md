# sixhorizonskills

Kode pendukung untuk skill Claude milik The Sixth Horizon. Skill (`SKILL.md`) hanya berisi aturan dan API; kodenya diambil dari repo ini lewat `git clone` saat skill dipakai.

> Status: masih dalam pengembangan. API bisa berubah tanpa pemberitahuan.

## Isi

```
realistic-human-animation/
  install.sh                  # bash install.sh <folder-proyek> [sixth-horizon]
  src/05_rigcore.js           # inti rig: titik 3D, proyeksi, sendi
  src/06_hand.js              # tangan 5 jari beruas
  src/07_head.js              # kepala Loomis, wajah, ekspresi, viseme
  src/08_hair.js              # rambut
  src/09_body.js              # tubuh, makeHuman, drawHuman, IK
  src/11_motion.js            # lapisan gerak: poseTrack, idle, gestur, pegas
  src/11_stage3d.js           # panggung 3D (makeStage), butuh src/00a_three.js
  src/90_design.js            # lembar cast + cek anatomi (--design)
  preset/12_sixth_horizon.js  # SH_CAST (Kael, Aethra) — hanya dengan argumen sixth-horizon
  tools/three_vendor.sh       # bangun src/00a_three.js sekali per proyek (butuh npm)
  docs/stage3d.md             # API panggung 3D, dibaca hanya saat dipakai
```

## Cara skill memakainya

```bash
RIG=/tmp/sixhorizonskills
git clone --depth 1 https://github.com/cing2cang3/sixhorizonskills.git "$RIG"
bash "$RIG/realistic-human-animation/install.sh" "$P" sixth-horizon
```

Rig ini butuh scaffold dari skill `cinematic` (file `00`–`04`, `build.mjs`, `render.mjs`).

## Aturan perubahan

- Perbaikan bug rig di-commit ke repo ini, bukan disalin ke SKILL.md.
- Kalau API berubah (nama fungsi, argumen), perbarui juga Lampiran A di SKILL.md.
- Setelah stabil, beri tag (`v0.1`, `v0.2`, …) supaya skill bisa dikunci ke versi tertentu.

Lisensi three.js (MIT) berlaku untuk `src/00a_three.js` yang dibangun `three_vendor.sh`.
