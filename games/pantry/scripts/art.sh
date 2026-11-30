#!/bin/bash
# Art from assets-raw/pantry/night1 (Flux on Legion) -> public/art/<style>/: trimmed, resized, WebP / JPG,
# plus public/art/manifest.json (what exists). Only the cartoon3d style ships (the owners picked it on 2026-11-29).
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
    *) [ "$src" -nt "$dst.webp" ] && magick "$src" -trim +repage -resize 512x512\> -quality 88 -define webp:alpha-quality=95 "$dst.webp" ;;
  esac
  [ -f "${src%.png}.json" ] && cp "${src%.png}.json" "$META/$4/$2/$3.json"
  return 0
}

for f in "$RAW"/*.png; do
  base=$(basename "$f" .png); key=${base%-*}
  IFS=- read -r style group item <<<"$key"
  # Only the chosen style ships (decided 2026-11-29); the raw files of the others stay in assets-raw.
  [ "$style" = cartoon3d ] || continue
  convert_one "$key" "$group" "$item" "$style"
done

# Shop props and fixes from assets-raw/pantry/shop1 (picked by the owner on 2026-11-29). They are wider than
# products, so each has its own size; the cork board was generated without the cutout and keyed out by hand
# (the "-cut" file), because the automatic cutout removed the cork.
SHOP=../../assets-raw/pantry/shop1
shop_one() { # source (without .png), destination group/item, max size
  [ -f "$SHOP/$1.png" ] || return 0
  mkdir -p "$(dirname "$OUT/cartoon3d/$2")" "$(dirname "$META/cartoon3d/$2")"
  case "$2" in
    bg/*) magick "$SHOP/$1.png" -resize "$3>" -quality 84 "$OUT/cartoon3d/$2.jpg" ;;
    *) magick "$SHOP/$1.png" -trim +repage -resize "$3>" -quality 88 -define webp:alpha-quality=95 "$OUT/cartoon3d/$2.webp" ;;
  esac
  local json="$SHOP/${1%-cut}.json"
  [ -f "$json" ] && cp "$json" "$META/cartoon3d/$2.json"
  return 0
}
shop_one cartoon3d-shop-plank-203 shop/plank 1024x
shop_one cartoon3d-shop-basketwide-212 shop/basket 1024x
shop_one cartoon3d-shop-tag-204 shop/tag 400x
shop_one cartoon3d-up-board-223-cut up/board 320x320
# The Hidden Object shop (spec v3.0): a crate for goods (ho1).
SHOP=../../assets-raw/pantry/ho1
shop_one cartoon3d-ho-crate-301 ho/crate 512x512
# The dense shop (owner's notes 2026-11-30): a full wall of shelves (1088 wide, sharp when zoomed) and props.
SHOP=../../assets-raw/pantry/ho2
shop_one cartoon3d-ho2-shop-406 bg/shopHo2 1088x
shop_one cartoon3d-ho2-jarJam-401 ho2/jarJam 384x384
shop_one cartoon3d-ho2-jarPickles-401 ho2/jarPickles 384x384
shop_one cartoon3d-ho2-bottleSyrup-401 ho2/bottleSyrup 384x384
shop_one cartoon3d-ho2-tinBiscuits-401 ho2/tinBiscuits 384x384
shop_one cartoon3d-ho2-boxCereal-401 ho2/boxCereal 384x384
shop_one cartoon3d-ho2-sackPotatoes-401 ho2/sackPotatoes 384x384
shop_one cartoon3d-ho2-garlicBraid-401 ho2/garlicBraid 384x384
shop_one cartoon3d-ho2-herbBundle-402 ho2/herbBundle 384x384
shop_one cartoon3d-ho2-copperPan-401 ho2/copperPan 384x384
shop_one cartoon3d-ho2-canStack-402 ho2/canStack 384x384
shop_one cartoon3d-ho2-cheeseWheel-401 ho2/cheeseWheel 384x384
shop_one cartoon3d-ho2-orangeHeap-401 ho2/orangeHeap 384x384
shop_one cartoon3d-ho2-lemonHeap-401 ho2/lemonHeap 384x384
shop_one cartoon3d-ho2-pearHeap-402 ho2/pearHeap 384x384
shop_one cartoon3d-ho2-flowerBucket-401 ho2/flowerBucket 384x384
shop_one cartoon3d-ho2-basilPot-401 ho2/basilPot 384x384
shop_one cartoon3d-ho2-cat-401 ho2/cat 384x384
shop_one cartoon3d-ho2-register-401 ho2/register 384x384
shop_one cartoon3d-ho2-breadBasket-401 ho2/breadBasket 384x384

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
