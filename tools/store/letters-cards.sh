#!/usr/bin/env bash
# Store cards of Na Literę: screenshots from assets-raw/letters-store/shots + captions -> games/letters/store/screens.
# SPECS="name:W:H ..." narrows the sizes. BG=<file> uses a Flux background instead of the squared paper drawn by letters-card.sh.
set -euo pipefail
cd "$(dirname "$0")/../.."
R=assets-raw/letters-store/shots
OUT=games/letters/store/screens
# Captions: the same list as games/letters/store/listing.md ("Podpisy kart").
PL=("Ile słów zdążysz w minutę?" "Pojedynek o następną klasę" "Litera dnia: ta sama dla wszystkich" "Marki, zawody, sport, potrawy" "Dziennik ocen jak w szkole" "Świadectwo z czerwonym paskiem" "Ponad 50 tysięcy słów w słowniku")
for spec in ${SPECS:-"ios-6.9:1320:2868" "ios-6.5:1242:2688" "ipad-13:2064:2752" "android:1080:1920"}; do
  IFS=: read -r name W H <<<"$spec"
  dir=$OUT/$name
  rm -rf "$dir"; mkdir -p "$dir"
  for i in 1 2 3 4 5 6 7; do
    tools/store/letters-card.sh "$R/$name-pl/$i.png" "${BG:--}" "${PL[$((i - 1))]}" "$W" "$H" "$dir/$i.jpg"
  done
  echo "$dir"
done
