#!/usr/bin/env bash
# Salin rig realistic-human-animation ke folder proyek (yang sudah di-scaffold oleh skill cinematic).
# Pakai:  bash install.sh <folder-proyek> [sixth-horizon]
#   sixth-horizon  -> ikut salin preset/12_sixth_horizon.js ke src/
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
P="${1:?pakai: bash install.sh <folder-proyek> [sixth-horizon]}"
PRESET="${2:-}"
[ -d "$P/src" ] || { echo "ERROR: $P/src tidak ada. Jalankan new_cinematic.sh dulu." >&2; exit 1; }

mkdir -p "$P/src" "$P/tools"
cp "$HERE"/src/*.js "$P/src/"
cp "$HERE"/tools/*.sh "$P/tools/"
if [ "$PRESET" = "sixth-horizon" ]; then
  cp "$HERE"/preset/*.js "$P/src/"
elif [ -n "$PRESET" ]; then
  echo "ERROR: argumen kedua tidak dikenal: $PRESET (yang ada: sixth-horizon)" >&2; exit 1
fi

REV="$(git -C "$HERE" rev-parse --short HEAD 2>/dev/null || echo unknown)"
echo "$REV" > "$P/.rig-version"
echo "rig terpasang di $P (commit $REV${PRESET:+, preset $PRESET})"
