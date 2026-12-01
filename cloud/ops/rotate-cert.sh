#!/usr/bin/env bash
# 轮换服务端证书：沿用现有 CA 重签，旧证书自动留档。CA 不变 → 客户端固定的 CA 不用重发
set -euo pipefail
cd "$(dirname "$0")/../tls"
TS=$(date +%Y%m%d-%H%M%S)
SAN="subjectAltName=DNS:cloud.harmony.local,DNS:localhost,IP:127.0.0.1,IP:10.0.2.2"

openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out server.key.new 2>/dev/null
openssl req -new -key server.key.new -subj "/CN=cloud.harmony.local/O=Medianigray/C=CN" -out server.csr 2>/dev/null
printf "%s\nbasicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n" "$SAN" > ext.cnf
openssl x509 -req -in server.csr -CA ca.pem -CAkey ca.key -CAcreateserial -days 825 -sha256 \
  -extfile ext.cnf -out server.pem.new 2>/dev/null
# 先验证新证书确实由这张 CA 签发，再替换——避免把服务换成一张验不过的证书
openssl verify -CAfile ca.pem server.pem.new | grep -q "OK" || { echo "新证书验不过，已放弃"; rm -f server.pem.new server.key.new server.csr ext.cnf; exit 1; }
mv server.pem "server.pem.$TS.bak"; mv server.key "server.key.$TS.bak"
mv server.pem.new server.pem; mv server.key.new server.key
rm -f server.csr ext.cnf ca.srl
echo "已换新证书，旧的在 *.bak；公式：kill 旧进程 → 起 server.mjs 生效"
openssl x509 -in server.pem -noout -fingerprint -sha256 | cut -d= -f2
