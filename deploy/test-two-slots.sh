#!/usr/bin/env bash
set -euo pipefail

blue=${1:-}
green=${2:-}
test_image=${3:-}
[[ $blue =~ ^[0-9a-f]{40}$ && $green =~ ^[0-9a-f]{40}$ && $blue != "$green" && -n $test_image ]]
group="gmm-test-${RANDOM}-$$"
token=$(openssl rand -hex 32)
cleanup() {
    status=$?
    if (( status != 0 )); then
        for name in "$group-blue" "$group-blue-server" "$group-green" "$group-green-server"; do
            docker logs --tail 12 "$name" 2>&1 || true
        done
    fi
    docker rm -f "$group-runner" "$group-blue-server" "$group-green-server" "$group-blue" "$group-green" >/dev/null 2>&1 || true
    docker network rm "$group" >/dev/null 2>&1 || true
    docker volume rm "$group" >/dev/null 2>&1 || true
}
trap cleanup EXIT
docker network create "$group" >/dev/null
docker volume create "$group" >/dev/null
for slot in blue green; do
    revision=${!slot}
    docker run -d --name "$group-$slot" --network "$group" --network-alias "$slot" \
        --read-only --tmpfs /tmp:size=16m,mode=1777 --cpus .25 --memory 128m --memory-swap 128m \
        "intersectlogic/guess-my-move-frontend:$revision" >/dev/null
    docker run -d --name "$group-$slot-server" --network "container:$group-$slot" \
        --read-only --cpus .50 --memory 512m --memory-swap 512m \
        -v "$group:/run/gmm:ro" -e "DEPLOYMENT_SLOT=$slot" -e DEPLOYMENT_STATE_FILE=/run/gmm/state.json \
        -e ALLOWED_ORIGINS=https://guess-my-move.intersectlogic.com -e TRUSTED_PROXY_IPS=127.0.0.1 \
        -e "METRICS_TOKEN=$token" "intersectlogic/guess-my-move-server:$revision" >/dev/null
done
docker create --name "$group-runner" --network "$group" -v "$group:/run/gmm" -e "GMM_METRICS_TOKEN=$token" \
    "$test_image" node deploy/pilot-e2e.mjs "$blue" "$green" >/dev/null
docker cp "$(dirname "${BASH_SOURCE[0]}")/pilot-e2e.mjs" "$group-runner:/workspace/deploy/pilot-e2e.mjs"
docker start -a "$group-runner"
docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}' \
    "$group-blue-server" "$group-green-server" "$group-blue" "$group-green"
