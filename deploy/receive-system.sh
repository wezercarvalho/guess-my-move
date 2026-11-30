#!/usr/bin/bash
set -euo pipefail
umask 077

if [[ $EUID != 0 ]]; then exit 77; fi
operation=${1:-}
revision=${2:-}
case "$operation" in
    check-attested|upload-attested|promote-attested)
        [[ $# -eq 2 && $revision =~ ^[0-9a-f]{40}$ ]] || exit 64
        ;;
    bootstrap)
        [[ -z ${SUDO_USER:-} || ${SUDO_USER:-} != guess-my-move-publish ]] || exit 77
        [[ $# -eq 2 && $revision =~ ^[0-9a-f]{40}$ ]] || exit 64
        ;;
    drain|rollback|pause-admissions|resume-admissions|status)
        [[ ${SUDO_USER:-} != guess-my-move-publish && $# -eq 1 ]] || exit 64
        ;;
    *) exit 64 ;;
esac

export PATH=/opt/guess-my-move-system/bin:/usr/bin:/bin
export HOME=/root
unset DOCKER_CONTEXT DOCKER_CONFIG COMPOSE_FILE COMPOSE_ENV_FILES NODE_OPTIONS GIT_CONFIG_COUNT
cd /opt/guess-my-move-system
set -a
source /etc/guess-my-move-system/receiver.env
set +a
export DOCKER_HOST=unix:///var/run/docker.sock
export COMPOSE_DISABLE_ENV_FILE=1
export GIT_TERMINAL_PROMPT=0
export GMM_REQUIRE_CURRENT_MAIN=true
export GMM_COMPOSE_FILE=/opt/guess-my-move-system/compose.production.yaml
export GMM_STATE_FILE=/var/lib/guess-my-move-system/state/state.json
export GMM_ATTESTED_IMAGES=/var/lib/guess-my-move-system/private/images
[[ ${GMM_PILOT_POLICY_VERIFIED:-} == true ]]
daemon_security=$(/usr/bin/docker info --format '{{json .SecurityOptions}}')
[[ $daemon_security != *name=rootless* ]]

case "$operation" in
    check-attested)
        command -v gh >/dev/null
        exec /usr/bin/bash ./operate.sh check-config "$revision"
        ;;
    upload-attested)
        exec /usr/bin/flock -w 120 "${GMM_STATE_FILE}.lock" \
            /usr/bin/bash ./import-attested.sh "$revision" "$GMM_ATTESTED_IMAGES"
        ;;
    promote-attested) exec /usr/bin/bash ./operate.sh deploy "$revision" ;;
    bootstrap|drain|rollback|pause-admissions|resume-admissions|status)
        exec /usr/bin/bash ./operate.sh "$@"
        ;;
esac
