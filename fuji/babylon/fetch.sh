#!/bin/bash
# CC0 texture sets. Download once during asset preparation, never at runtime.
set -eu
cd "$(dirname "$0")"
mkdir -p pbr
for asset in rock_ground rock_face weathered_planks; do
  for map in diff nor_gl rough ao disp; do
    to="pbr/${asset}_${map}.jpg"
    if [ ! -s "$to" ]; then
      url="https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/$asset/${asset}_${map}_2k.jpg"
      curl -fLsS --retry 2 --max-time 150 "$url" -o "$to.tmp" && mv "$to.tmp" "$to" || { echo "Missing: $url"; exit 1; }
    fi
  done
done
# The sky shader uses directional scattering and fine cloud structure from
# the upper hemisphere only. No photographs of buildings or terrain.
for asset in qwantani_sunset_puresky kloofendal_38d_partly_cloudy_puresky; do
  to="pbr/$asset.hdr"
  if [ ! -s "$to" ]; then
    curl -fLsS --retry 2 --max-time 150 "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/${asset}_4k.hdr" -o "$to.tmp" && mv "$to.tmp" "$to" || exit 1
  fi
done
