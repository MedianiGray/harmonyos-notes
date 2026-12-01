#!/usr/bin/env bash
# 一条命令出 HAP：./build.sh
set -euo pipefail
ROOT=$(cd "$(dirname "$0")" && pwd)
CLT="$ROOT/.toolchain"
[ -f "$CLT/bin/hvigorw" ] || { echo "先跑 ./fetch-toolchain.sh"; exit 3; }
printf 'sdk.dir=%s\nnodejs.dir=%s\n' "$CLT/sdk" "$CLT/tool/node" > "$ROOT/local.properties"
OHOS_BASE_SDK_HOME="$CLT/sdk" DEVECO_SDK_HOME="$CLT/sdk" \
  "$CLT/bin/hvigorw" assembleHap --mode module -p product=default -p buildMode=debug --no-daemon
ls -lh "$ROOT"/entry/build/default/outputs/default/*.hap
