#!/bin/bash
# Art from assets-raw/pantry/night1 (Flux on Legion) -> public/art/<style>/: trimmed, resized, WebP / JPG,
# plus public/art/manifest.json (what exists). Only the clay style ships (the owners picked it on 2026-11-29).
# Each file gets the .json with its prompt and seed next to it in art-meta/ (not shipped).
# Variant: seed 101, or 102 when 101 is missing; art-picks.txt overrides ("<style>-<group>-<item> <seed>").
# Usage: games/pantry/scripts/art.sh
set -euo pipefail
cd "$(dirname "$0")/.."
RAW=../../assets-raw/pantry/night1
OUT=public/art
META=art-meta
mkdir -p "$OUT" "$META"

pick() { # style-group-item -> source png path or empty
  local key="$1" seed=""
  [ -f art-picks.txt ] && seed=$(awk -v k="$key" '$1==k {print $2}' art-picks.txt)
  for s in $seed 101 102; do [ -f "$RAW/$key-$s.png" ] && { echo "$RAW/$key-$s.png"; return; }; done
}

convert_one() { # key group item style
  local src; src=$(pick "$1")
  [ -n "$src" ] || return 0
  local dir="$OUT/$4/$2"; mkdir -p "$dir" "$META/$4/$2"
  local dst="$dir/$3"
  case "$2" in
    bg) [ "$src" -nt "$dst.jpg" ] && magick "$src" -resize 900x -quality 82 "$dst.jpg" ;;
    npc|misc) [ "$src" -nt "$dst.webp" ] && magick "$src" -trim +repage -resize 512x512\> -quality 88 -define webp:alpha-quality=95 "$dst.webp" ;;
    *) [ "$src" -nt "$dst.webp" ] && magick "$src" -trim +repage -resize 320x320\> -quality 88 -define webp:alpha-quality=95 "$dst.webp" ;;
  esac
  [ -f "${src%.png}.json" ] && cp "${src%.png}.json" "$META/$4/$2/$3.json"
  return 0
}

for f in "$RAW"/*.png; do
  base=$(basename "$f" .png); key=${base%-*}
  IFS=- read -r style group item <<<"$key"
  # Only the chosen style ships (decided 2026-11-29); the raw files of the others stay in assets-raw.
  [ "$style" = clay ] || continue
  convert_one "$key" "$group" "$item" "$style"
done

# Manifest: { style: { group: [item, ...] } }
python3 - "$OUT" <<'PY'
import json, os, sys
out = sys.argv[1]
manifest = {}
for style in sorted(os.listdir(out)):
    p = os.path.join(out, style)
    if not os.path.isdir(p): continue
    manifest[style] = {g: sorted(os.path.splitext(f)[0] for f in os.listdir(os.path.join(p, g))) for g in sorted(os.listdir(p)) if os.path.isdir(os.path.join(p, g))}
json.dump(manifest, open(os.path.join(out, 'manifest.json'), 'w'), indent=1)
print({s: {g: len(v) for g, v in m.items()} for s, m in manifest.items()})
PY
