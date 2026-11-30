#!/usr/bin/bash
# Chamado sob a mesma trava da promoção e drenagem.
set -euo pipefail
umask 077

revision=${1:-}
receipt=${2:-}
[[ $revision =~ ^[0-9a-f]{40}$ && $receipt == /*/images ]]
repository=wezercarvalho/guess-my-move
if [[ $(git ls-remote --exit-code "https://github.com/$repository.git" refs/heads/main) != "$revision"$'\t'refs/heads/main ]]; then
    exit 76
fi

archive=$(mktemp --tmpdir="$(dirname "$receipt")" bundle.XXXXXXXX.tar.gz)
receipt_tmp=$archive.images
trap 'rm -f -- "$archive" "$receipt_tmp"' EXIT
limit=$((512 * 1024 * 1024))
timeout 300 head -c "$((limit + 1))" > "$archive"
bytes=$(stat -c %s -- "$archive")
(( bytes > 0 && bytes <= limit ))

timeout 60 gh attestation verify "$archive" \
    --repo "$repository" \
    --signer-workflow "$repository/.github/workflows/pilot-images.yml" \
    --source-ref refs/heads/main \
    --source-digest "$revision" \
    --deny-self-hosted-runners

docker image load --input "$archive"
printf '%s\n' "$revision" > "$receipt_tmp"
for target in frontend server; do
    image="intersectlogic/guess-my-move-$target:$revision"
    data=$(docker image inspect --format '{{.Id}} {{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")
    [[ $data =~ ^(sha256:[0-9a-f]{64})\ $revision$ ]]
    printf '%s\n' "${BASH_REMATCH[1]}" >> "$receipt_tmp"
done
mv -fT -- "$receipt_tmp" "$receipt"
