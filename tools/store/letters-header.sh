#!/usr/bin/env bash
# App Store product page header of Na Literę (5244x2950, no text: the store lays the name over it). The Flux
# background (store/keyart/header-bg.png) has its drawings in the upper middle, the part an iPhone shows
# (x 31..69 %, y 5..62 %). Kept under the 10 MB upload limit. Check: .claude/skills/store-graphics/crops.sh header ...
set -euo pipefail
cd "$(dirname "$0")/../.."
K=games/letters/store/keyart; OUT=games/letters/store/app-store-header.png
magick $K/header-bg.png -filter Lanczos -resize 5244x2950^ -gravity center -extent 5244x2950 -strip "$OUT"
if [ "$(stat -f%z "$OUT")" -gt 9500000 ]; then
  magick "$OUT" -posterize 64 -strip "$OUT"
fi
magick identify -format "%f %wx%h %b\n" "$OUT"
if [ "$(stat -f%z "$OUT")" -gt 9900000 ]; then echo "still over 10 MB: upload will fail" >&2; exit 1; fi
