#!/usr/bin/env bash
# 本机起“云”：node server.mjs，端口 8787，APP_KEY 可用环境变量覆盖
set -euo pipefail
cd "$(dirname "$0")"
PORT=${PORT:-8787} APP_KEY=${APP_KEY:-learn-demo-key} node server.mjs
