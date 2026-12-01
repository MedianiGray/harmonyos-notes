#!/usr/bin/env bash
# 匿名拉取 OpenHarmony SDK（华为云镜像，不需要华为账号登录），只解出 Linux 的 ets 组件
# 版本：7.0-Release / ets-linux-x64-26.0.0.38-Beta
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
DEST=${DEST:-$HERE/sdk}
URL=${URL:-https://repo.huaweicloud.com/openharmony/os/7.0-Release/ohos-sdk-windows_linux-public.tar.gz}
mkdir -p "$DEST/zip"
echo "1/3 下载 SDK（约 3.2 GB，镜像实测 50 MB/s 上下）"
curl -L --fail "$URL" | tar -xz -C "$DEST/zip" --wildcards 'ohos-sdk/linux/ets-linux-x64-*.zip' 'ohos-sdk/linux/toolchains-linux-x64-*.zip'
echo "2/3 解压 ets"
cd "$DEST/zip/ohos-sdk/linux"
unzip -q ets-linux-x64-*.zip -d "$DEST"
echo "3/3 完成：$DEST/ets"
ls "$DEST/ets/kits" | head -5
