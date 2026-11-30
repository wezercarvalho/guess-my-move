#!/usr/bin/bash
set -euo pipefail

if [[ ! ${SSH_ORIGINAL_COMMAND:-} =~ ^(check-attested|upload-attested|promote-attested)\ ([0-9a-f]{40})$ ]]; then
    exit 64
fi
operation=${BASH_REMATCH[1]}
{
    printf '%s\n' "$SSH_ORIGINAL_COMMAND"
    if [[ $operation == upload-attested ]]; then /usr/bin/cat; fi
} | /usr/bin/sudo -n -- /opt/guess-my-move-system/receive-system-request.sh
