#!/usr/bin/env bash
# Store card of Na Literę in the game's notebook style: squared paper (or a Flux background), the caption in the
# game's hand-drawn font in navy ink over a yellow marker stroke, the screenshot in a navy pen frame with a yellow
# offset under it (like the game's buttons).
#   letters-card.sh <shot.png> <background.png|-> "<caption>" <width> <height> <out.jpg>
set -euo pipefail
raw=$1; bg=$2; caption=$3; W=$4; H=$5; out=$6
FONT="$(cd "$(dirname "$0")/../.." && pwd)/games/letters/public/fonts/shantell-sans.ttf"
INK='#24324a'; MARK='#ffd84a'
tmp=$(mktemp -d)
capH=$((H * 17 / 100))
# Background: the Flux art, or squared paper drawn here (grid every W/20, red margin on the left).
if [ "$bg" != "-" ] && [ -f "$bg" ]; then
  magick "$bg" -resize "${W}x${H}^" -gravity center -extent "${W}x${H}" "$tmp/bg.png"
else
  g=$((W / 20))
  magick -size "${W}x${H}" xc:'#fffdf7' -stroke '#dfe6ef' -strokewidth $((W / 540 + 1)) \
    -draw "$(python3 -c "W,H,g=$W,$H,$g;print(' '.join(f'line {x},0 {x},{H}' for x in range(g,W,g))+' '+' '.join(f'line 0,{y} {W},{y}' for y in range(g,H,g)))")" \
    -stroke '#f2a5a5' -strokewidth $((W / 270 + 1)) -draw "line $((W * 6 / 100)),0 $((W * 6 / 100)),$H" "$tmp/bg.png"
fi
# Screenshot: fits under the caption, rounded corners, a navy pen frame, a yellow offset shape under it.
maxW=$((W * 80 / 100)); maxH=$((H - capH - H * 6 / 100))
magick "$raw" -resize "${maxW}x${maxH}" "$tmp/shot.png"
read -r sw sh < <(magick identify -format "%w %h\n" "$tmp/shot.png")
r=$((sw / 14)); b=$((W / 110)); o=$((W / 45))
magick "$tmp/shot.png" \( +clone -alpha extract -fill black -colorize 100 -fill white -draw "roundrectangle 0,0 $((sw - 1)),$((sh - 1)) $r,$r" \) -alpha off -compose CopyOpacity -composite "$tmp/round.png"
fw=$((sw + 2 * b + o)); fh=$((sh + 2 * b + o))
magick -size ${fw}x${fh} xc:none \
  -fill "$MARK" -draw "roundrectangle $o,$o $((fw - 1)),$((fh - 1)) $((r + b)),$((r + b))" \
  -fill "$INK" -draw "roundrectangle 0,0 $((sw + 2 * b - 1)),$((sh + 2 * b - 1)) $((r + b)),$((r + b))" \
  "$tmp/round.png" -geometry +$b+$b -composite "$tmp/framed.png"
# Caption: one size for the whole set, broken at the space nearest the middle when it does not fit one line.
pt=$((W * 78 / 1000)); sw2=$((pt / 16 + 1))
one=$(magick -font "$FONT" -pointsize $pt -stroke "$INK" -strokewidth $sw2 label:"$caption" -format %w info:)
if [ "$one" -gt $((W * 86 / 100)) ]; then
  caption=$(python3 -c 'import sys
t=sys.argv[1]; m=len(t)/2
i=min((k for k,c in enumerate(t) if c==" "), key=lambda k: abs(k-m))
print(t[:i]+"\n"+t[i+1:])' "$caption")
fi
wide=$(magick -font "$FONT" -pointsize $pt -stroke "$INK" -strokewidth $sw2 -interline-spacing $((-pt / 8)) label:"$caption" -format %w info:)
if [ "$wide" -gt $((W * 88 / 100)) ]; then pt=$((pt * W * 88 / 100 / wide)); sw2=$((pt / 16 + 1)); fi
magick -background none -fill "$INK" -stroke "$INK" -strokewidth $sw2 -font "$FONT" -pointsize $pt -interline-spacing $((-pt / 8)) -gravity center label:"$caption" "$tmp/cap.png"
read -r cw ch < <(magick identify -format "%w %h\n" "$tmp/cap.png")
# The yellow marker stroke under the lower half of the caption, a little wider than the text and slightly tilted.
mw=$((cw + W / 20)); mh=$((ch * 55 / 100))
magick -size ${mw}x$((ch + W / 30)) xc:none -fill "$MARK" -draw "roundrectangle 0,$((ch - mh)) $((mw - 1)),$((ch + W / 40)) $((mh / 3)),$((mh / 3))" -channel A -evaluate multiply 0.8 +channel -background none -rotate -1.2 "$tmp/mark.png"
capY=$(((capH - ch) / 2 + H * 2 / 100))
shotY=$((capH + H * 2 / 100))
magick "$tmp/bg.png" \
  "$tmp/mark.png" -gravity north -geometry +0+$((capY - W / 80)) -composite \
  "$tmp/cap.png" -gravity north -geometry +0+$capY -composite \
  "$tmp/framed.png" -gravity north -geometry +$((o / 2))+$shotY -composite \
  -quality 90 "$out"
rm -rf "$tmp"
