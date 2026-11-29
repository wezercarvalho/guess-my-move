#!/usr/bin/env bash
set -euo pipefail
umask 077

revision=${1:-}
[[ $revision =~ ^[0-9a-f]{40}$ ]]
[[ ${GMM_DEPLOY_HOST:-} =~ ^[A-Za-z0-9][A-Za-z0-9.-]+$ ]]
[[ ${GMM_DEPLOY_USER:-} =~ ^[a-z_][a-z0-9_-]*$ ]]
port=${GMM_DEPLOY_PORT:-22}
[[ $port =~ ^[0-9]{1,5}$ ]] && (( 10#$port > 0 && 10#$port <= 65535 ))
: "${GMM_DEPLOY_KEY:?configure a chave dedicada}"
: "${GMM_DEPLOY_KNOWN_HOSTS:?configure a chave do host verificada}"

directory=$(mktemp -d)
trap 'rm -rf -- "$directory"' EXIT
printf '%s\n' "$GMM_DEPLOY_KEY" > "$directory/identity"
printf '%s\n' "$GMM_DEPLOY_KNOWN_HOSTS" > "$directory/known_hosts"
ssh_command=(ssh -F /dev/null -T -p "$port" -i "$directory/identity"
    -o BatchMode=yes -o ConnectTimeout=10 -o IdentitiesOnly=yes
    -o StrictHostKeyChecking=yes -o GlobalKnownHostsFile=/dev/null
    -o "UserKnownHostsFile=$directory/known_hosts" "${GMM_DEPLOY_USER}@${GMM_DEPLOY_HOST}")

docker image save "intersectlogic/guess-my-move-frontend:$revision" \
    "intersectlogic/guess-my-move-server:$revision" |
    gzip -1 | "${ssh_command[@]}" "upload $revision"

for (( attempt=1; attempt<=24; attempt++ )); do
    result=0
    "${ssh_command[@]}" "promote $revision" || result=$?
    case "$result" in
        0) exit 0 ;;
        75) sleep 30 ;;
        76) printf '%s\n' 'Revisão substituída por outro merge na main.'; exit 0 ;;
        *) exit "$result" ;;
    esac
done
printf '%s\n' 'Ainda há um slot em drenagem. Reexecute a entrega quando houver capacidade.' >&2
exit 75
