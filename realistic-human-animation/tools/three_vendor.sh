#!/usr/bin/env bash
# Build src/00a_three.js: the parts of three.js the stage needs, as one minified script that sets window.THREE.
# Run once per project, from the project folder: bash tools/three_vendor.sh   (needs npm; about 0.5 MB)
set -euo pipefail
V="${THREE_VERSION:-0.187.0}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
cd "$TMP" && npm init -y >/dev/null && npm i --silent "three@$V" esbuild >/dev/null
NAMES="WebGLRenderer Scene PerspectiveCamera OrthographicCamera Mesh PlaneGeometry ShaderMaterial CanvasTexture WebGLRenderTarget Points BufferGeometry BufferAttribute Vector2 Vector3 Vector4 Color MathUtils ColorManagement NoColorSpace LinearSRGBColorSpace HalfFloatType UnsignedByteType LinearFilter CustomBlending OneFactor ZeroFactor OneMinusSrcAlphaFactor"
LIST="$(echo $NAMES | tr ' ' ',')"
printf "import { %s } from 'three';\nwindow.THREE = { %s };\n" "$LIST" "$LIST" > entry.js
npx esbuild entry.js --bundle --minify --format=iife --legal-comments=none --log-level=warning --outfile=out.js
cd - >/dev/null
mkdir -p src && { echo "// three.js r${V#0.} (MIT License, Copyright 2010-2025 three.js authors), minimal build for the stage"; cat "$TMP/out.js"; } > src/00a_three.js
echo "wrote src/00a_three.js ($(wc -c < src/00a_three.js) bytes, three $V)"
