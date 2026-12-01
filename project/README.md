# project —— 能打出 HAP 的真实工程

不是源码片段拼装，这是 `hvigor assembleHap` 跑通过的工程：`entry-default-unsigned.hap`（149 KB）就在 `artifact/` 里。

## 三行重建

```bash
./fetch-toolchain.sh     # 匿名镜像拉命令行工具(336 MB) + OpenHarmony SDK(3.2 GB)
./build.sh               # 出 HAP，产物在 entry/build/default/outputs/default/
```

**路径必须是纯 ASCII**：hvigor 会拒绝含中文的项目路径（`00306003 Invalid project path`）。这也是它没放在中文目录下的原因。

## 这套骨架的坑（都已踩通）

| 报错 | 原因 | 解法 |
|---|---|---|
| `00303034 Please configure compileSdkVersion` | runtimeOS 为 OpenHarmony 时必须显式给 | 补 `compileSdkVersion` |
| `00306042 must be a string` | API 26 起版本号必须是 `"26.0.0"`，不能写 `26` | 三个字段统一写字符串 |
| `00303208 Unable to find 'sdk.dir'` | 找不到 SDK | `local.properties` 写 `sdk.dir`，或设 `OHOS_BASE_SDK_HOME` |
| `00308018 The SDK management mode has changed` | SDK 目录必须叫 `<platformVersion>`，即 `26.0.0`，不是 `26` | 重命名目录 |
| `00303060 syscap 交集为空` | OpenHarmony SDK 没有 `phone` 这个 device-define | `deviceTypes` 改 `["default","tablet"]` |

## 服务卡片

`entry` 里同时挂着卡片扩展：`ets/entryformability/EntryFormAbility.ets` + `ets/widget/pages/WidgetCard.ets` + `resources/base/profile/form_config.json`，`module.json5` 里是 `type: "form"` 的 `extensionAbilities`。产物 180 KB，包内可见 `ets/widgets.abc`。

卡片页那条 `'@Entry' should have a parameter, like '@Entry (storage)'` 的修法：先建 `const storage: LocalStorage = new LocalStorage();`，再 `@Entry(storage)`，否则 `@LocalStorageProp` 没有宿主。

## 模块内容

`entry` 里就是前五课的代码：`pages/Index|DetailPage|StatsPage`、`common/Store|RemoteLessons|Progress`、`model/StudyItem`、`entryability/EntryAbility`，配上 `module.json5`（声明 `ohos.permission.INTERNET`）与资源。

## 还没做的

签名（当前 `entry-default-unsigned.hap`，真机装不上）；真机验证；卡片模块（FormExtensionAbility 需独立模块与 `form_config.json`）。
