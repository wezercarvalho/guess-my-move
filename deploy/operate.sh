#!/usr/bin/env bash
set -euo pipefail

: "${GMM_STATE_FILE:?configure o caminho do estado}"
exec flock -w 120 "${GMM_STATE_FILE}.lock" node "$(dirname "${BASH_SOURCE[0]}")/operate.mjs" "$@"
