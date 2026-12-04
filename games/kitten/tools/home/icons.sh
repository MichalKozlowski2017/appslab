#!/usr/bin/env bash
# Renders 128 px WebP icons from built props (default: the whole interface set), and 192 px shop pictures:
#   icons.sh [id...]        icons.sh --shop [id...]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
game="$root/games/kitten/public/models/home" extra="$root/assets-raw/kitten/home/icon-models"
all="icon-bowl kibble-box can fish treats litter-box scoop brush shampoo pill-jar ointment paste drops thermometer stethoscope magnifier blanket towel laser ball mouse hoop button-coin carton sofa bed bathtub cat-tree icon-lamp fridge cone icon-wand icon-heart icon-bag icon-basket icon-paw icon-shower icon-star icon-gift icon-moon icon-collar icon-wallpaper icon-trophy icon-note icon-bell fountain aquarium tunnel lantern sofa-teal sofa-honey bed-honey bed-mint cat-tree-castle cat-tree-mint pet-bed pet-bed-mint plant armchair bookshelf wardrobe nightstand robot table washer"
out="$root/games/kitten/public/art/icons" size=128
if [ "${1:-}" = --shop ]; then
  shift
  out="$out/shop" size=192
  all="sofa sofa-teal sofa-honey cat-tree cat-tree-mint cat-tree-castle bed bed-mint bed-honey pet-bed pet-bed-mint lamp bowl-water fountain tunnel aquarium lantern mushroom-house piano pouf cat-shelf wall-clock rug-cat armchair bookshelf plant table xmas-tree hat-bow hat-wreath hat-party hat-crown hat-wizard hat-santa hat-strawberry hat-chef"
fi
tmp="$(mktemp -d)"
ids="${*:-$all}"
echo "$ids" > "$tmp/only.txt"
files=()
for id in $ids; do case "$id" in icon-*) files+=("$extra/$id.glb") ;; *) files+=("$game/$id.glb") ;; esac; done
"$root/tools/mesh/blender.sh" "$here/icons.py" "$tmp/out" "$tmp/only.txt" "${files[@]}" > "$tmp/log.txt" 2>&1 || { tail -20 "$tmp/log.txt"; exit 1; }
mkdir -p "$out" "$root/assets-raw/kitten/home/icons"
for id in $ids; do
  cp "$tmp/out/$id.png" "$root/assets-raw/kitten/home/icons/$id.png"
  # White feathers would be lost on a white card.
  case "$id" in wings-*) magick "$tmp/out/$id.png" \( +clone -background '#a9704a' -shadow 70x5+0+4 \) +swap -background none -layers merge +repage -gravity center -extent "$(magick identify -format '%wx%h' "$tmp/out/$id.png")" "$tmp/out/$id.png" ;; esac
  magick "$tmp/out/$id.png" -filter Lanczos -resize ${size}x${size} -define webp:alpha-quality=95 -quality 88 "$out/${id#icon-}.webp"
done
ls "$out" | wc -l
