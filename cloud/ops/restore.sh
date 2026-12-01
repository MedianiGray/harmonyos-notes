#!/usr/bin/env bash
# 还原备份到指定目录，先校验 sha256 再解包，防止把坏档当好的用
set -euo pipefail
TGZ="${1:?备份文件}"
DEST="${2:?还原目录}"
[ -f "$TGZ.sha256" ] || { echo "缺 .sha256，拒绝还原"; exit 1; }
echo "$(cat "$TGZ.sha256")  $TGZ" | sha256sum -c - >/dev/null || { echo "校验不通过，拒绝还原"; exit 1; }
mkdir -p "$DEST"; tar xzf "$TGZ" -C "$DEST"
echo "已还原到 $DEST"
