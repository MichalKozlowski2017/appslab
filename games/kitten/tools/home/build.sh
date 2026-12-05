#!/usr/bin/env bash
# Builds props (ids or module names, default all) on Legion and copies the fresh ones into the game.
#   games/kitten/tools/home/build.sh sofa kitchen
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
tmp="$(mktemp -d)"
echo "$*" > "$tmp/only.txt"
log="$tmp/log.txt"
"$root/tools/mesh/blender.sh" "$here/build.py" "$tmp/out" "$tmp/only.txt" "$here"/{kit,kitchen,bathroom,living,bedroom,care,play,extra,wear,wings,balcony,luxury,chores,pranks,wild,packs}.py > "$log" 2>&1 || true
grep -E "^PROP |FAILED|Error|File|^  " "$log" || cat "$log"
game="$root/games/kitten/public/models/home" icons="$root/assets-raw/kitten/home/icon-models"
mkdir -p "$game" "$icons"
for id in $(sed -n 's/^PROP \([^ ]*\).*/\1/p' "$log"); do
  case "$id" in icon-*) cp "$tmp/out/$id.glb" "$icons/" ;; *) cp "$tmp/out/$id.glb" "$game/" ;; esac
done
