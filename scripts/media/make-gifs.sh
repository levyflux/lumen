#!/bin/bash
# Render the four localized Playwright recordings. Run after record-demo.mjs.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
input_dir=${1:-"$root/tools/demo-video-raw"}
output_dir=${2:-"$root/docs/demo"}
for name in hero.en hero.zh mobile.en mobile.zh; do
  [[ -s "$input_dir/$name.webm" ]] || { echo "Missing recording: $name.webm" >&2; exit 1; }
done
mkdir -p "$output_dir"
stage=$(mktemp -d "$output_dir/.convert.XXXXXX")
trap 'rm -rf "$stage"' EXIT
for name in hero.en hero.zh mobile.en mobile.zh; do
  width=800
  [[ $name == mobile.* ]] && width=320
  ffmpeg -v error -y -i "$input_dir/$name.webm" -vf "fps=10,scale=$width:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" -loop 0 "$stage/$name.gif"
  ffmpeg -v error -y -i "$input_dir/$name.webm" -c:v libx264 -pix_fmt yuv420p -crf 26 -preset slow -movflags +faststart "$stage/$name.mp4"
done
mv "$stage"/*.gif "$stage"/*.mp4 "$output_dir/"
