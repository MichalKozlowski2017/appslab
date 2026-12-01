#!/usr/bin/env bash
# Google Play feature graphic of Na Literę (1024x500): the Flux background (store/keyart/feature-bg.png), the title
# drawn like the menu (hand-drawn font, navy ink, blue double underline) and the subtitle over a yellow marker,
# all inside the 16:9 crop (x 100..924) between the pen and the stamp. Check: crops.sh feature ...
set -euo pipefail
cd "$(dirname "$0")/../.."
K=games/letters/store/keyart; F=games/letters/public/fonts/shantell-sans.ttf; T=$(mktemp -d)
magick -background none -fill '#24324a' -stroke '#24324a' -strokewidth 7 -font $F -pointsize 84 label:"Na Literę" -trim +repage -bordercolor none -border 8 "$T/title.png"
read -r tw th < <(magick identify -format "%w %h\n" "$T/title.png")
magick -size ${tw}x32 xc:none -stroke '#2f6fde' -strokewidth 7 -fill none -draw "path 'M 10,8 Q $((tw / 2)),2 $((tw - 6)),7'" -strokewidth 4 -draw "path 'M 40,25 Q $((tw / 2)),20 $((tw - 44)),22'" "$T/under.png"
magick -background none -fill '#24324a' -stroke '#24324a' -strokewidth 2 -font $F -pointsize 31 -gravity center -interline-spacing -4 label:"Ile słów na literę
zdążysz w minutę?" -trim +repage -bordercolor none -border 8 "$T/sub.png"
read -r sw sh < <(magick identify -format "%w %h\n" "$T/sub.png")
magick -size $((sw + 20))x$((sh * 38 / 100)) xc:none -fill '#ffd84a' -draw "roundrectangle 0,0 $((sw + 19)),$((sh * 38 / 100 - 1)) 9,9" -channel A -evaluate multiply 0.8 +channel "$T/mk.png"
y1=118; y2=$((y1 + th - 4)); y3=$((y2 + 40))
magick $K/feature-bg.png "$T/title.png" -gravity north -geometry +4+$y1 -composite "$T/under.png" -gravity north -geometry +4+$y2 -composite \
  "$T/mk.png" -gravity north -geometry +4+$((y3 + sh * 58 / 100)) -composite "$T/sub.png" -gravity north -geometry +4+$y3 -composite games/letters/store/feature-graphic.png
rm -rf "$T"
echo games/letters/store/feature-graphic.png
