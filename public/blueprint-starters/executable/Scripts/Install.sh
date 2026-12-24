#!/bin/sh
set -eu
id vertexapp >/dev/null 2>&1 || useradd --system --user-group --home-dir /srv/vpanel-app/data --no-create-home --shell /usr/sbin/nologin vertexapp
[ "$(id -u vertexapp)" != 0 ] || exit 1

for dir in /srv /srv/vpanel-app; do
    if [ ! -e "$dir" ]; then mkdir -m 755 "$dir"; fi
    if [ -L "$dir" ] || [ ! -d "$dir" ] || [ "$(stat -c %u:%a "$dir")" != 0:755 ]; then
        echo "Expected a root-owned directory with permissions 755 at $dir" >&2
        exit 1
    fi
done
cd /srv/vpanel-app
if [ ! -e data ]; then install -d -m 750 -o vertexapp data; fi
[ -d data ] && [ ! -L data ] || exit 1
[ ! -L program ] || exit 1
install -T -m 755 "$VNODE_ASSET_DIR/Resources/program" program
