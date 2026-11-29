#!/usr/bin/env bash
set -euo pipefail

root=$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel)
revision=$(git -C "$root" rev-parse --verify HEAD)
if [[ ${1:-} != "$revision" ]]; then
    printf '%s\n' 'Informe o SHA completo do checkout a empacotar.' >&2
    exit 1
fi

context=$(mktemp -d)
trap 'rm -rf -- "$context"' EXIT
git -C "$root" archive "$revision" | tar --same-permissions -x -C "$context"

for target in frontend server; do
    image="intersectlogic/guess-my-move-$target:$revision"
    docker build --file "$context/deploy/Dockerfile" --platform linux/amd64 \
        --target "$target" --build-arg "REVISION=$revision" --tag "$image" "$context"
    actual=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")
    [[ $actual == "$revision" ]]
done
