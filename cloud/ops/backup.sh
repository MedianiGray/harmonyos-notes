#!/usr/bin/env bash
# 备份云服务：数据 + 对象 + 签名密钥 + TLS（含私钥，文件权限 600）
set -euo pipefail
cd "$(dirname "$0")/.."
TS=$(date +%Y%m%d-%H%M%S)
OUT="backups/harmony-cloud-$TS.tgz"
ARG_STORE=""
[ -d store ] && ARG_STORE="store"
tar czf "$OUT" server.mjs start.sh data.json $ARG_STORE blobs keys tls/server.pem tls/server.key tls/ca.pem tls/ca.key 2>/dev/null
sha256sum "$OUT" | awk '{print $1}' > "$OUT.sha256"
echo "备份完成 $OUT"
echo "sha256 $(cat "$OUT.sha256")"
