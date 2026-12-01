#!/usr/bin/env bash
# 拉官方命令行工具（hvigor + ohpm + node）与 OpenHarmony SDK，全部匿名镜像，无需华为账号
# 落盘位置：./.toolchain（约 4 GB），SDK 布置为 .toolchain/sdk/26.0.0/{ets,js,native,toolchains,previewer}
set -euo pipefail
ROOT=$(cd "$(dirname "$0")" && pwd)
CLT="$ROOT/.toolchain"
CLT_URL="https://repo.huaweicloud.com/harmonyos/compiler/hvigor/26.0.0.621/command-line-tools.tar"
SDK_URL="https://repo.huaweicloud.com/openharmony/os/7.0-Release/ohos-sdk-windows_linux-public.tar.gz"
API="26.0.0"
mkdir -p "$CLT"

if [ ! -f "$CLT/bin/hvigorw" ]; then
  echo "1/3 下载命令行工具（约 336 MB）"
  curl -sL --fail "$CLT_URL" | tar -x -C "$CLT"
fi

if [ ! -d "$CLT/sdk/$API/ets" ]; then
  echo "2/3 下载 OpenHarmony SDK（约 3.2 GB，只取 linux 组件）"
  mkdir -p "$CLT/zip"
  curl -sL --fail "$SDK_URL" | tar -xz -C "$CLT/zip" --wildcards 'ohos-sdk/linux/*'
  echo "3/3 解压并布置为 sdk/$API/"
  mkdir -p "$CLT/sdk/$API"
  for z in ets js toolchains previewer native; do
    unzip -q "$CLT/zip/ohos-sdk/linux/${z}-linux-x64-26.0.0.38-Beta.zip" -d "$CLT/sdk/$API/"
  done
  rm -rf "$CLT/zip"
fi

echo "就绪：$CLT/bin/hvigorw $("$CLT"/bin/hvigorw -v 2>/dev/null | tail -1)"
