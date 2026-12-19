#!/usr/bin/env bash
# Optional, local experiment. Never part of the renderer's normal asset build.
set -euo pipefail
cd "$(dirname "$0")/../.."
cache=.cache/facades
src=scripts/buildings
python="${FACADE_PYTHON:-.venv-terrain/bin/python}"
mkdir -p "$cache"
if [[ ! -s .cache/buildings/roofs_dump.bin ]]; then
  ROOF_DUMP=.cache/buildings/roofs_dump.bin node "$src/build_tiles.mjs"
fi
swiftc -module-cache-path "$cache/swift-cache" "$src/facade_prints.swift" -o "$cache/prints"
"$python" "$src/facade_roofs.py"
"$python" "$src/facade_sheets.py" "$@"
"$python" "$src/classify_facades.py"
echo "Review $cache/review.html"
