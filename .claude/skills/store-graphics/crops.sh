#!/usr/bin/env bash
# Store crop preview: shows what the stores actually display from a graphic.
#   crops.sh feature <feature-graphic.png> <out-dir>   Google Play feature graphic (1024x500)
#   crops.sh header  <app-store-header.png> <out-dir>  App Store product page header (5244x2950)
# Writes the crops plus an overlay of the full image with the visible area outlined.
# Crop boxes are approximations measured on real devices in November 2026; keep a margin inside them.
set -euo pipefail
kind=${1:?feature|header}; src=${2:?image}; out=${3:?output directory}
mkdir -p "$out"
read -r W H < <(magick identify -format "%w %h\n" "$src")
base=$(basename "${src%.*}")

# box <name> <x0%> <y0%> <x1%> <y1%>  (tenths of a percent, so 315 = 31.5 %)
crop() {
  local name=$1 x0=$(( W * $2 / 1000 )) y0=$(( H * $3 / 1000 )) x1=$(( W * $4 / 1000 )) y1=$(( H * $5 / 1000 ))
  magick "$src" -crop "$(( x1 - x0 ))x$(( y1 - y0 ))+${x0}+${y0}" +repage -resize '1600x1600>' "$out/$base-$name.jpg"
  echo "$out/$base-$name.jpg"
}
# overlay <name> then pairs of: color x0 y0 x1 y1 (tenths of a percent)
overlay() {
  local name=$1; shift
  local draw=() sw=$(( W / 300 + 2 ))
  while [ $# -ge 5 ]; do
    draw+=( -stroke "$1" -draw "rectangle $(( W * $2 / 1000 )),$(( H * $3 / 1000 )) $(( W * $4 / 1000 )),$(( H * $5 / 1000 ))" )
    shift 5
  done
  magick "$src" -fill none -strokewidth "$sw" "${draw[@]}" -resize '1600x1600>' "$out/$base-$name.jpg"
  echo "$out/$base-$name.jpg"
}

case $kind in
  feature)
    # Play shows the graphic in 16:9 cards: the middle 889 px of 1024 (x 6.6-93.4 %).
    # Safe area for text and characters: x 100-924 px (9.8-90.2 %).
    crop play-16x9 66 0 934 1000
    overlay play-overlay red 66 0 934 1000 lime 98 0 902 1000
    ;;
  header)
    # iPhone shows roughly x 31-69 %, y 5-62 %; iPad a wide band y 5-62 %.
    # Safe area for characters: x 34-66 %, y 8-59 %.
    crop iphone 310 50 690 620
    crop ipad 0 50 1000 620
    overlay header-overlay red 310 50 690 620 orange 0 50 1000 620 lime 340 80 660 590
    ;;
  *) echo "unknown kind: $kind (feature|header)" >&2; exit 2 ;;
esac
