#!/usr/bin/env bash
# App Store product page header of Na Literę (5244x2950, no text: the store lays the name over it).
# Built from parts by tools/store/letters-header.py: procedural graph paper, rays and doodles, plus the Flux item
# sprites (things starting with A) and the game tile in games/letters/store/keyart/header-items/ (layout.json
# places them in the area an iPhone shows: x 34..66 %, y 8..59 %). Needs python3 with Pillow and ImageMagick.
# Usage: tools/store/letters-header.sh [out.png]   (default: games/letters/store/app-store-header.png)
# Check: .claude/skills/store-graphics/crops.sh header <out> .shots/crops-letters
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT=${1:-games/letters/store/app-store-header.png}
python3 tools/store/letters-header.py "$OUT"
magick "$OUT" -strip "$OUT"
if [ "$(stat -f%z "$OUT")" -gt 9500000 ]; then magick "$OUT" -posterize 64 -strip "$OUT"; fi
magick identify -format "%f %wx%h %b\n" "$OUT"
if [ "$(stat -f%z "$OUT")" -gt 9900000 ]; then echo "still over 10 MB: upload will fail" >&2; exit 1; fi
