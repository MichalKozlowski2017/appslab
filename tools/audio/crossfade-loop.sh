#!/usr/bin/env bash
# crossfade-loop.sh <in.flac> <start_s> <loop_len_s> <xfade_s> <out.m4a> [lufs=-23]
# Loop = source [start, start+len]; the last <xfade> seconds are blended (equal power) into the material that
# precedes <start>, so the wrap from the end to the beginning continues the music. Then -23 LUFS, AAC 96k.
set -euo pipefail
in=$1; s=$2; L=$3; X=$4; out=$5; T=${6:--23}
e=$(python3 -c "print($s+$L)"); b=$(python3 -c "print($e-$X)"); p=$(python3 -c "print($s-$X)")
wav=${out%.m4a}.loop.wav
ffmpeg -hide_banner -loglevel error -y -i "$in" -filter_complex "
[0:a]atrim=$s:$b,asetpts=PTS-STARTPTS[body];
[0:a]atrim=$b:$e,asetpts=PTS-STARTPTS,afade=t=out:d=$X:curve=qsin[t1];
[0:a]atrim=$p:$s,asetpts=PTS-STARTPTS,afade=t=in:d=$X:curve=qsin[t2];
[t1][t2]amix=inputs=2:normalize=0:duration=longest[blend];
[body][blend]concat=n=2:v=0:a=1[o]" -map "[o]" -ar 44100 -c:a pcm_f32le "$wav"
I=$(ffmpeg -hide_banner -nostats -i "$wav" -af ebur128 -f null - 2>&1 | grep -A1 "Integrated loudness" | grep -oE -- '-?[0-9.]+ LUFS' | head -1 | cut -d' ' -f1)
g=$(python3 -c "print($T-($I))")
echo "measured $I LUFS, gain $g dB"
ffmpeg -hide_banner -loglevel error -y -i "$wav" -af "volume=${g}dB,alimiter=limit=0.89:level=disabled" -c:a aac_at -b:a 96k -movflags +faststart "$out"
