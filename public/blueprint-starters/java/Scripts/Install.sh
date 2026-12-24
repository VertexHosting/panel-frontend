#!/bin/sh
set -eu
if [ ! -x /usr/bin/java ] || ! dpkg-query -s openjdk-21-jre-headless 2>/dev/null | grep -qx 'Status: install ok installed'; then
    apt-get update
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends openjdk-21-jre-headless
fi
id vertexjava >/dev/null 2>&1 || useradd --system --user-group --home-dir /srv/vpanel-java/data --no-create-home --shell /usr/sbin/nologin vertexjava
[ "$(id -u vertexjava)" != 0 ] || exit 1

for dir in /srv /srv/vpanel-java; do
    if [ ! -e "$dir" ]; then mkdir -m 755 "$dir"; fi
    if [ -L "$dir" ] || [ ! -d "$dir" ] || [ "$(stat -c %u:%a "$dir")" != 0:755 ]; then
        echo "Expected a root-owned directory with permissions 755 at $dir" >&2
        exit 1
    fi
done
cd /srv/vpanel-java
if [ ! -e data ]; then install -d -m 750 -o vertexjava data; fi
[ -d data ] && [ ! -L data ] || exit 1
[ ! -L app.jar ] || exit 1
install -T -m 644 "$VNODE_ASSET_DIR/Resources/app.jar" app.jar
