#!/usr/bin/env bash
# 构建耗时基准：冷构建（清掉 build 产物）与增量构建各跑两轮
set -uo pipefail
ROOT=$(cd "$(dirname "$0")" && pwd)
cd "$ROOT"
BUILD() {
  OHOS_BASE_SDK_HOME="$ROOT/.toolchain/sdk" DEVECO_SDK_HOME="$ROOT/.toolchain/sdk" \
    "$ROOT/.toolchain/bin/hvigorw" assembleHap --mode module -p product=default \
    -p buildMode=debug --no-daemon >/tmp/bench-build.log 2>&1
  grep -q "BUILD SUCCESSFUL" /tmp/bench-build.log
}
run() {
  local label=$1 clean=$2
  [ "$clean" = "clean" ] && rm -rf entry/build libcommon/build
  local t0=$(date +%s%3N)
  BUILD || { echo "$label FAIL"; return 1; }
  local t1=$(date +%s%3N)
  local size=$(stat -c %s entry/build/default/outputs/default/entry-default-unsigned.hap)
  printf '%s\t%s\t%s\n' "$label" "$((t1-t0))" "$size"
}
run cold-1 clean
run incr-1 keep
run cold-2 clean
run incr-2 keep
