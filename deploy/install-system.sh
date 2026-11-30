#!/usr/bin/bash
set -euo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin

[[ $EUID == 0 && $# -eq 1 ]] || {
    printf 'Uso: %s CHAVE_PUBLICA_ED25519\n' "$0" >&2
    exit 64
}
read -r type public_key _ < "$1"
[[ $type == ssh-ed25519 && $public_key =~ ^[A-Za-z0-9+/]+={0,2}$ ]]
ssh-keygen -l -f "$1" >/dev/null
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

service=/opt/guess-my-move-system
data=/var/lib/guess-my-move-system
config=/etc/guess-my-move-system
publisher=guess-my-move-publish
publisher_home=$data/publisher
visudo -c -f guess-my-move-publish.sudoers
id guess-my-move-deploy >/dev/null
[[ -x /opt/guess-my-move-deploy/bin/node ]]
[[ $(uname -m) == x86_64 ]]
gh_version=2.106.0
gh_sha256=a476449fa9625413c54a3734eded62e9e480e49f421ff08e7f3b3879c059a033
download=$(mktemp -d)
key_file=
cleanup() {
    rm -f -- "$download/gh.tar.gz" "$download/gh"
    if [[ -n $key_file ]]; then rm -f -- "$key_file"; fi
    rmdir -- "$download"
}
trap cleanup EXIT
curl --fail --silent --show-error --location --max-time 120 \
    --proto '=https' --proto-redir '=https' \
    --output "$download/gh.tar.gz" \
    "https://github.com/cli/cli/releases/download/v$gh_version/gh_${gh_version}_linux_amd64.tar.gz"
printf '%s  %s\n' "$gh_sha256" "$download/gh.tar.gz" | sha256sum --check --status
tar -xOzf "$download/gh.tar.gz" "gh_${gh_version}_linux_amd64/bin/gh" > "$download/gh"

if ! id "$publisher" >/dev/null 2>&1; then
    useradd --system --no-create-home --user-group --home-dir "$publisher_home" \
        --shell /bin/bash "$publisher"
fi
[[ $(id -gn "$publisher") == "$publisher" && $(id -Gn "$publisher") == "$publisher" ]]
[[ $(getent passwd "$publisher" | cut -d: -f6) == "$publisher_home" ]]

install -d -m 0755 "$service" "$service/bin" "$publisher_home" "$publisher_home/.ssh"
install -d -m 0711 "$data"
install -d -m 0700 "$data/private" "$config"
install -d -m 0755 "$data/state"
install -m 0755 /opt/guess-my-move-deploy/bin/node "$service/bin/node"
install -m 0755 "$download/gh" "$service/bin/gh"
install -m 0755 receive-system-ssh.sh receive-system-request.sh receive-system.sh "$service/"
install -m 0644 import-attested.sh operate.sh operate.mjs release-router.mjs \
    slot-controller.mjs pilot-smoke.mjs release-artifacts.mjs \
    compose.production.yaml compose.isolated.yaml "$service/"
install -m 0644 guess-my-move-system-router.service \
    guess-my-move-system-drain.service guess-my-move-system-drain.timer /etc/systemd/system/
install -m 0440 guess-my-move-publish.sudoers /etc/sudoers.d/guess-my-move-publish

key_file=$(mktemp --tmpdir="$publisher_home/.ssh" authorized.XXXXXXXX)
printf 'restrict,command="%s/receive-system-ssh.sh" %s %s\n' \
    "$service" "$type" "$public_key" > "$key_file"
chmod 0644 "$key_file"
mv -fT -- "$key_file" "$publisher_home/.ssh/authorized_keys"
systemctl daemon-reload
