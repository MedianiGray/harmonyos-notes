#!/usr/bin/env bash
# 装机前一公里：查设备 → 装 HAP → 反查是否真的装上了
# 用法：./tools/install.sh <已签名.hap> [工程根目录]
set -uo pipefail
HAP=${1:?用法: install.sh <已签名.hap> [工程根]}
ROOT=${2:-$(cd "$(dirname "$0")/../../hvigor-project" && pwd)}
HDC="$ROOT/.toolchain/sdk/26.0.0/toolchains/hdc"

[ -x "$HDC" ] || { echo "找不到 hdc：$HDC"; exit 3; }
[ -f "$HAP" ] || { echo "找不到 HAP：$HAP"; exit 4; }

echo "1/3 查设备"
TARGETS=$("$HDC" list targets 2>/dev/null | tr -d '\r' | grep -v '^[[:space:]]*$' | grep -v '[Empty]')
if [ -z "$TARGETS" ]; then
  cat <<TXT
没有可见设备。需要：
  - USB 连上手机/平板，开发者模式 + USB 调试已开（部分机型还要"允许安装未知应用"）
  - 或在设备上开无线调试后用 hdc tconn <ip>:<port>
检查完再跑一次。
TXT
  exit 2
fi
echo "设备：$TARGETS"

echo "2/3 安装（覆盖安装 -r）"
OUT=$("$HDC" -t "$(echo "$TARGETS" | head -1)" install -r "$HAP" 2>&1)
echo "$OUT"
case "$OUT" in
  *"install bundle successfully"*|*"Success"*) ;; 
  *) echo "安装失败，错误码含义见 lesson-12.html 的表"; exit 5 ;;
esac

echo "3/3 反查 bundle 是否存在"
BUNDLE=$(unzip -p "$HAP" module.json | tr -d '\n' | sed -n 's/.*"bundleName":"([^\"]*)".*/\1/p')
echo "bundleName=$BUNDLE"
"$HDC" -t "$(echo "$TARGETS" | head -1)" shell bm dump -n "$BUNDLE" 2>/dev/null | head -5 || true
echo "装完先看 Launcher 里有没有图标，再点进去走一遍登录 → 同步 → 踢设备"
