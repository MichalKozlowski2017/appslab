#!/usr/bin/env bash
# Runs a Blender script on Legion without a window. Files go to a work folder there, results come back.
#   tools/mesh/blender.sh script.py <out dir> <input files...>
# The script gets the work folder as its only argument; everything it writes to <folder>/out is copied back.
set -euo pipefail
script="$1" out="$2"; shift 2
job="$(basename "$script" .py)"
remote="appslab-3d/$job"
ps="$HOME/.claude/skills/comfyui/scripts/legion-ps.sh"
quiet() { "$@" 2> >(grep -v -e 'post-quantum' -e 'pq.html' -e 'store now' >&2); }
"$ps" <<PS
New-Item -ItemType Directory -Force "\$HOME/$remote/out" | Out-Null
PS
quiet scp -q "$script" "$@" "legion:$remote/"
"$ps" <<PS
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --python-exit-code 1 --python "\$HOME/$remote/$(basename "$script")" -- "\$HOME/$remote" 2>&1 | ForEach-Object { "\$_" }
exit \$LASTEXITCODE
PS
mkdir -p "$out"
quiet scp -q -r "legion:$remote/out/*" "$out/" || true
