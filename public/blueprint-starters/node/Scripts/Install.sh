#!/bin/sh
set -eu
if [ ! -x /usr/bin/node ] || ! dpkg-query -s nodejs 2>/dev/null | grep -qx 'Status: install ok installed'; then
    apt-get update
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends nodejs
fi
id vertexnode >/dev/null 2>&1 || useradd --system --user-group --home-dir /srv/vpanel-node/data --no-create-home --shell /usr/sbin/nologin vertexnode
[ "$(id -u vertexnode)" != 0 ] || exit 1

for dir in /srv /srv/vpanel-node; do
    if [ ! -e "$dir" ]; then mkdir -m 755 "$dir"; fi
    if [ -L "$dir" ] || [ ! -d "$dir" ] || [ "$(stat -c %u:%a "$dir")" != 0:755 ]; then
        echo "Expected a root-owned directory with permissions 755 at $dir" >&2
        exit 1
    fi
done
cd /srv/vpanel-node
if [ ! -e data ]; then install -d -m 750 -o vertexnode data; fi
[ -d data ] && [ ! -L data ] || exit 1
[ ! -L app.js ] || exit 1
install -T -m 644 "$VNODE_ASSET_DIR/Resources/app.js" app.js
