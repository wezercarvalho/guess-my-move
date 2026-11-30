#!/usr/bin/env bash
# Instalar como comando forçado do usuário dedicado. O arquivo de configuração é local e protegido.
set -euo pipefail
umask 077

if [[ ! ${SSH_ORIGINAL_COMMAND:-} =~ ^(check-verified|upload|promote-verified)\ ([0-9a-f]{40})$ ]]; then
    exit 64
fi
operation=${BASH_REMATCH[1]}
revision=${BASH_REMATCH[2]}
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
set -a
source "$here/receiver.env"
set +a
: "${GMM_STATE_FILE:?configure o caminho do estado}"
[[ ${GMM_PILOT_POLICY_VERIFIED:-} == true ]]

# O carregamento nunca recebe acesso ao daemon Docker que mantém os outros serviços da VPS.
if ! docker info --format '{{json .SecurityOptions}}' | grep -q 'name=rootless'; then
    printf '%s\n' 'O receptor exige um daemon rootless dedicado ao piloto.' >&2
    exit 1
fi

export GMM_REQUIRE_CURRENT_MAIN=true
case "$operation" in
    check-verified)
        exec bash "$here/operate.sh" check-config "$revision"
        ;;
    upload)
        flock -w 120 "${GMM_STATE_FILE}.upload.lock" bash -o pipefail -c 'gzip -dc | docker image load'
        for target in frontend server; do
            image="intersectlogic/guess-my-move-$target:$revision"
            [[ $(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image") == "$revision" ]]
        done
        ;;
    promote-verified)
        exec bash "$here/operate.sh" deploy "$revision"
        ;;
esac
