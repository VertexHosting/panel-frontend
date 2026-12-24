#!/bin/sh
set -eu
if [ ! -x /usr/bin/python3 ] || ! dpkg-query -s python3 2>/dev/null | grep -qx 'Status: install ok installed'; then
    apt-get update
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends python3
fi
id vertexsite >/dev/null 2>&1 || useradd --system --user-group --home-dir /srv/vpanel-site --no-create-home --shell /usr/sbin/nologin vertexsite
[ "$(id -u vertexsite)" != 0 ] || exit 1

for dir in /srv /srv/vpanel-site; do
    if [ ! -e "$dir" ]; then mkdir -m 755 "$dir"; fi
    if [ -L "$dir" ] || [ ! -d "$dir" ] || [ "$(stat -c %u:%a "$dir")" != 0:755 ]; then
        echo "Expected a root-owned directory with permissions 755 at $dir" >&2
        exit 1
    fi
done
cd /srv/vpanel-site
extra=$(find . -mindepth 1 ! -name index.html -print -quit)
if [ -n "$extra" ]; then
    echo "Expected only index.html in /srv/vpanel-site" >&2
    exit 1
fi
[ ! -L index.html ] || exit 1
install -T -m 644 "$VNODE_ASSET_DIR/Resources/index.html" index.html
