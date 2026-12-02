#!/usr/bin/env bash
# 用 OpenHarmony SDK 的真实 .d.ts 对仓库里的 .ets 做类型检查
# 用法: SDK=/path/to/ets SRC=/path/to/source ./run.sh
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
SDK=${SDK:-$HERE/sdk/ets}
SRC=${SRC:-$HERE/../../verify-src/source}
# 允许传 <sdk>/<api>/ets 或 <sdk>/<api>（后者自动进 ets）
if [ -d "$SDK/ets/kits" ]; then SDK="$SDK/ets"; fi
[ -d "$SDK/kits" ] || { echo "找不到 SDK：$SDK（传 SDK 的 ets 目录，或用 SDK= 指定）"; exit 3; }
TSC="$SDK/build-tools/ets-loader/node_modules/typescript/bin/tsc"
[ -f "$TSC" ] || { echo "SDK 里没有内置 tsc：$TSC"; exit 3; }
[ -d "$SRC" ] || { echo "找不到源码目录：$SRC（用 SRC= 指定）"; exit 4; }

# 0) 在"副本"上降级：绝不能改官方 SDK 原件——@interface 是 ArkTS 专有语法，
#    改坏后 hvigor 会直接编不过（这个坑真踩过一次）。
MIRROR="$HERE/.sdk-mirror"
if [ ! -d "$MIRROR/api" ] || [ ! -d "$MIRROR/kits" ] || [ ! -d "$MIRROR/component" ]; then
  rm -rf "$MIRROR"
  mkdir -p "$MIRROR"
  cp -r "$SDK/api" "$SDK/kits" "$SDK/component" "$MIRROR"/
fi
node "$HERE/downgrade.mjs" "$MIRROR" >/dev/null 2>&1 || true

sed "s|__SDK__|$MIRROR|g" "$HERE/tsconfig.template.json" > "$HERE/tsconfig.json"

# 1) 收集 struct 名（ArkTS 的组件类，调用即实例化）
STRUCTS=$(grep -hoE 'struct[[:space:]]+[A-Za-z_$][A-Za-z0-9_$]*' "$SRC"/*.ets | awk '{print $2}' | paste -sd, -)
export STRUCTS

# 2) 按真实工程目录降级成 .ts
rm -rf "$HERE/src"
mkdir -p "$HERE/src/model" "$HERE/src/common" "$HERE/src/pages" "$HERE/src/entryformability" "$HERE/src/widget/pages" "$HERE/src/logic"
place() { [ -f "$SRC/$1.ets" ] && node "$HERE/convert.mjs" "$SRC/$1.ets" "$HERE/src/$(dirname "$2")" >/dev/null; }
place StudyItem model/StudyItem
place Store common/Store
place I18n common/I18n
place RemoteLessons common/RemoteLessons
place Progress common/Progress
place CloudClient common/CloudClient
place SessionsPage pages/SessionsPage
place LoginPage pages/LoginPage
place Reminder common/Reminder
for lf in VersionRule ReminderLogic ProgressLogic WidgetLogic ProgressMerge OfflineLogic AuthFlow NetFail ErrorHint; do
  node "$HERE/convert.mjs" "$SRC/logic/$lf.ets" "$HERE/src/logic" >/dev/null
done
place ReminderPage pages/ReminderPage
place Index pages/Index
place AgcCloud common/AgcCloud
place Index pages/Index
place DetailPage pages/DetailPage
place StatsPage pages/StatsPage
place EntryFormAbility entryformability/EntryFormAbility
place WidgetCard widget/pages/WidgetCard

# HAR 出口等价：页面的 import 来自 'libcommon'，这里造一个同名的桶文件指向降级后的 .ts
{
  printf "export * from './common/Store';\n"
  printf "export * from './common/I18n';\n"
  printf "export * from './model/StudyItem';\n"
  printf "export * from './common/Progress';\n"
  printf "export * from './common/RemoteLessons';\n"
  printf "export * from './common/CloudClient';\n"
  printf "export * from './common/AgcCloud';\n"
  printf "export * from './common/Reminder';\n"
  printf "export * from './logic/VersionRule';\n"
  printf "export * from './logic/ReminderLogic';\n"
  printf "export * from './logic/ProgressLogic';\n"
  printf "export * from './logic/WidgetLogic';\n"
  printf "export * from './logic/ProgressMerge';\n"
  printf "export * from './logic/OfflineLogic';\n"
  printf "export * from './logic/AuthFlow';\n"
  printf "export * from './logic/NetFail';\n"
  printf "export * from './logic/ErrorHint';\n"
} > "$HERE/src/libcommon.ts"

# 3) 跑检查
"$(command -v node)" "$TSC" -p "$HERE/tsconfig.json" 2>&1 | tee "$HERE/../tsc-report.txt"
STATUS=${PIPESTATUS[0]}
ERR=$(grep -c 'error TS' "$HERE/../tsc-report.txt" || true)
WARN=$(grep -c 'warning TS' "$HERE/../tsc-report.txt" || true)
echo "-- 结果：error=$ERR warning=$WARN"
[ "$ERR" -eq 0 ] || exit 1
exit 0
