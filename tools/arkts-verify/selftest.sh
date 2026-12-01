#!/usr/bin/env bash
# 反证：故意注入一个类型错误，确认检查器真的会报（否则“0 错误”没有意义）
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
SRC=${SRC:-$HERE/../../verify-src/source}
TMP=$(mktemp -d)
cp -r "$SRC"/. "$TMP"/
printf '\nexport const __probe: number = "not-a-number"\n' >> "$TMP/Progress.ets"
SRC="$TMP" "$HERE/run.sh" >/dev/null 2>&1
CODE=$?
echo "注入错误后退出码=$CODE（期望 1）"
grep -m1 '__probe\|TS2322' "$HERE/../tsc-report.txt" || true
rm -rf "$TMP"
[ "$CODE" -eq 1 ] || { echo "自测失败：检查器没有报错"; exit 1; }
echo "自测通过：检查器能抓住类型错误"
