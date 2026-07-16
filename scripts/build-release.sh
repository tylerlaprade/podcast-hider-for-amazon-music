#!/usr/bin/env bash

set -euo pipefail

root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
version="$(node -p 'require(process.argv[1]).version' "${root_dir}/manifest.json")"
build_dir="${root_dir}/dist/build"
archive="${root_dir}/dist/podcast-hider-for-amazon-music-${version}.zip"

rm -rf "${build_dir}"
mkdir -p "${build_dir}/icons"

cp "${root_dir}/manifest.json" "${build_dir}/"
cp "${root_dir}/hide-podcast-suggestions.js" "${build_dir}/"
cp "${root_dir}/hide-podcast-suggestions.css" "${build_dir}/"
cp "${root_dir}/LICENSE" "${build_dir}/"
cp "${root_dir}"/icons/*.png "${build_dir}/icons/"

rm -f "${archive}"
(
  cd "${build_dir}"
  zip -qr "${archive}" .
)

unzip -t "${archive}" >/dev/null
printf '%s\n' "${archive}"
