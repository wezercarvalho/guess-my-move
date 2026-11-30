#!/usr/bin/env bash
set -euo pipefail
umask 077

revision=${1:-}
[[ $revision =~ ^[0-9a-f]{40}$ ]]
archive=${2:-}
bundle=${3:-}
mode=${4:-publish}
[[ $# -le 4 && ( $mode == publish || $mode == stage ) ]]
[[ $mode == publish || -n $archive ]]
[[ -z $archive && -z $bundle || -n $archive && -n $bundle ]]
check=check-verified
upload=upload
promote=promote-verified
if [[ -n $archive ]]; then
    [[ -f $archive && -s $archive && -f $bundle && -s $bundle ]]
    check=check-attested
    upload=upload-attested
    promote=promote-attested
fi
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

if "${ssh_command[@]}" "$check $revision"; then
    :
else
    result=$?
    printf '%s\n' 'Receptor ou Compose incompatível com a publicação verificada. Consulte o runbook do piloto.' >&2
    exit "$result"
fi

if [[ -n $archive ]]; then
    {
        stat -c %s -- "$bundle"
        cat -- "$bundle" "$archive"
    } | "${ssh_command[@]}" "$upload $revision"
else
    docker image save "intersectlogic/guess-my-move-frontend:$revision" \
        "intersectlogic/guess-my-move-server:$revision" |
        gzip -1 | "${ssh_command[@]}" "$upload $revision"
fi
if [[ $mode == stage ]]; then
    printf 'Imagens da revisão %s verificadas e carregadas na VPS.\n' "$revision"
    exit 0
fi

deadline=$((SECONDS + 600))
for (( attempt = 1; attempt <= 30 && SECONDS < deadline; attempt++ )); do
    result=0
    timeout 180 "${ssh_command[@]}" "$promote $revision" || result=$?
    case "$result" in
        0) printf 'Publicação confirmada: %s\n' "$revision"; exit 0 ;;
        75) printf '%s\n' 'Revisão enfileirada na VPS. Aguardando publicação.' ;;
        76) printf '%s\n' 'Revisão substituída por outro merge na main.' >&2; exit 76 ;;
        *) exit "$result" ;;
    esac
    if (( attempt < 30 && SECONDS < deadline )); then sleep 20; fi
done
printf '%s\n' 'Publicação ainda pendente. O temporizador da VPS pode retomar a revisão.' >&2
exit 75
