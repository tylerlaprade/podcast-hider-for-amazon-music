#!/usr/bin/env bash

set -euo pipefail

root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Credentials come from .env (see .env.example); generate the OAuth values
# with: npx chrome-webstore-upload-keys
if [[ -f "${root_dir}/.env" ]]; then
  set -a
  source "${root_dir}/.env"
  set +a
fi

: "${EXTENSION_ID:?missing in .env}"
: "${PUBLISHER_ID:?missing in .env}"
: "${CLIENT_ID:?missing in .env}"
: "${CLIENT_SECRET:?missing in .env}"
: "${REFRESH_TOKEN:?missing in .env}"

archive="$("${root_dir}/scripts/build-release.sh")"

npx --yes chrome-webstore-upload-cli@4 --source "${archive}" --extension-id "${EXTENSION_ID}"
