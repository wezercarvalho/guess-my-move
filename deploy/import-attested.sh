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
bundle=$archive.bundle.json
receipt_tmp=$archive.images
trap 'rm -f -- "$archive" "$bundle" "$receipt_tmp"' EXIT
IFS= read -r -t 10 -n 8 bundle_size
[[ $bundle_size =~ ^[1-9][0-9]{0,6}$ ]] && (( bundle_size <= 1024 * 1024 ))
timeout 15 head -c "$bundle_size" > "$bundle"
[[ $(stat -c %s -- "$bundle") == "$bundle_size" ]]
limit=$((512 * 1024 * 1024))
timeout 300 head -c "$((limit + 1))" > "$archive"
bytes=$(stat -c %s -- "$archive")
(( bytes > 0 && bytes <= limit ))

verified_repository=$(timeout 60 gh attestation verify "$archive" \
    --bundle "$bundle" \
    --repo "$repository" \
    --signer-workflow "$repository/.github/workflows/pilot-images.yml" \
    --source-ref refs/heads/main \
    --source-digest "$revision" \
    --deny-self-hosted-runners \
    --format json \
    --jq '.[].verificationResult.signature.certificate.sourceRepositoryIdentifier')
[[ $verified_repository == 1426760894 ]]

docker image load --input "$archive"
printf '%s\n' "$revision" > "$receipt_tmp"
for target in frontend server; do
    image="intersectlogic/guess-my-move-$target:$revision"
    data=$(docker image inspect --format '{{.Id}} {{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")
    [[ $data =~ ^(sha256:[0-9a-f]{64})\ $revision$ ]]
    printf '%s\n' "${BASH_REMATCH[1]}" >> "$receipt_tmp"
done
mv -fT -- "$receipt_tmp" "$receipt"
