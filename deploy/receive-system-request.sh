#!/usr/bin/bash
set -euo pipefail

[[ $EUID == 0 && $# -eq 0 ]] || exit 77
if ! IFS= read -r -t 5 -n 60 request ||
    [[ ! $request =~ ^(check-attested|upload-attested|promote-attested)\ ([0-9a-f]{40})$ ]]; then
    exit 64
fi
exec /opt/guess-my-move-system/receive-system.sh "${BASH_REMATCH[1]}" "${BASH_REMATCH[2]}"
