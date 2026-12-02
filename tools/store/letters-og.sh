#!/usr/bin/env bash
# Link preview (Open Graph / Twitter, 1200x630) of Na Literę for the game page on mkdev.com.pl: the Flux background
# (store/keyart/og-bg.png), the title and subtitle drawn like the Google Play feature graphic (letters-feature.sh),
# centred. Messengers crop the preview to a square or 1.91:1 around the centre, so the text stays in x 300..900.
# Output: games/letters/store/og-image.jpg
set -euo pipefail
cd "$(dirname "$0")/../.."
K=games/letters/store/keyart; F=games/letters/public/fonts/shantell-sans.ttf; T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
W=1200; H=630
magick $K/og-bg.png -resize ${W}x${H}^ -gravity center -extent ${W}x${H} "$T/bg.png"
magick -background none -fill '#24324a' -stroke '#24324a' -strokewidth 8 -font $F -pointsize 100 label:"Na Literę" -trim +repage -bordercolor none -border 10 "$T/title.png"
read -r tw th < <(magick identify -format "%w %h\n" "$T/title.png")
magick -size ${tw}x38 xc:none -stroke '#2f6fde' -strokewidth 8 -fill none -draw "path 'M 12,10 Q $((tw / 2)),3 $((tw - 8)),9'" -strokewidth 5 -draw "path 'M 48,30 Q $((tw / 2)),24 $((tw - 52)),26'" "$T/under.png"
magick -background none -fill '#24324a' -stroke '#24324a' -strokewidth 2 -font $F -pointsize 37 -gravity center -interline-spacing -5 label:"Ile słów na literę
zdążysz w minutę?" -trim +repage -bordercolor none -border 10 "$T/sub.png"
read -r sw sh < <(magick identify -format "%w %h\n" "$T/sub.png")
magick -size $((sw + 24))x$((sh * 38 / 100)) xc:none -fill '#ffd84a' -draw "roundrectangle 0,0 $((sw + 23)),$((sh * 38 / 100 - 1)) 11,11" -channel A -evaluate multiply 0.8 +channel "$T/mk.png"
block=$((th - 4 + 48 + sh))
y1=$(((H - block) / 2)); y2=$((y1 + th - 4)); y3=$((y2 + 48))
magick "$T/bg.png" "$T/title.png" -gravity north -geometry +4+$y1 -composite "$T/under.png" -gravity north -geometry +4+$y2 -composite \
  "$T/mk.png" -gravity north -geometry +4+$((y3 + sh * 58 / 100)) -composite "$T/sub.png" -gravity north -geometry +4+$y3 -composite \
  -quality 88 games/letters/store/og-image.jpg
echo games/letters/store/og-image.jpg
