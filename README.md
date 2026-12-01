# 鸿蒙学习记录 · HarmonyOS Notes

从零到上架的鸿蒙应用开发笔记。目标不是读完文档，而是每课产出一份能落到工程里的代码。

在线版：https://medianigray.github.io/harmonyos-notes/

## 六课

| 课 | 主题 | 落地产物 |
| --- | --- | --- |
| 01 | 环境与第一个页面 | DevEco 安装、Empty Ability 工程、`@State` 驱动的声明式页面 |
| 02 | Navigation 多页应用 | `NavPathStack` + `PageMap` + `NavDestination` 的带参跳转与返回 |
| 03 | 打卡落盘与云端同步 | Preferences 的 `put`/`flush`、HTTP 的超时与 `destroy` |
| 04 | 服务卡片与打包 | Form Kit 卡片、调试签名与发布签名、`.app` 产物 |
| 05 | 搜索与学习统计 | `Search` 本地过滤、按章节聚合完成率、统计子页 |
| 06 | 让代码被真正校验 | 匿名拉 SDK、ArkTS→TS 降级、真声明类型检查（0 error）、修 5 处漏洞，最后 `assembleHap` 真打出 HAP |
| 07 | 云开发的两种走法 | AGC SDK 可匿名装编、自建三层云、Ed25519 双 token、自签 HTTPS、AGC 适配层、签名验签、自愈、多设备会话，全部实测 |

## 云开发（第 7 课）

`cloud/server.mjs` 是自建的三层云（云函数 `/fn/*`、云数据库 `/db/*`、云存储 `/blob/*`），零第三方依赖：

```bash
cd cloud && ./start.sh
curl -s -X POST -d '{"user":"qzy","password":"harmony2026","invite":"harmony-2026"}' localhost:8787/auth/register
R=$(curl -s -X POST -d '{"user":"qzy","password":"harmony2026"}' localhost:8787/auth/token)
T=$(echo "$R" | jq -r .accessToken)
curl -H "Authorization: Bearer $T" -X POST localhost:8787/fn/lessons
curl -s localhost:8787/auth/pubkey      # 公钥可独立验签
curl --cacert cloud/tls/ca.pem https://127.0.0.1:8443/health   # 只信这张 CA
```

`project/entry/src/main/ets/common/CloudClient.ets` 是与它对接的 ArkTS 客户端；换真 AGC 只改其中 `call()` 的实现。

## 签名

```bash
cd tools/sign && SDK=/path/to/sdk/26.0.0 ./sign.sh <unsigned.hap> signed.hap
```

用 SDK 自带 OpenHarmony 证书签 profile 与 HAP，再 `verify-app` 验签，最后翻一个字节做篡改反证。

## 运维

```bash
cloud/ops/backup.sh                      # 数据+对象+密钥+TLS，带 sha256
cloud/ops/restore.sh <tgz> <dest>        # 先校验再解包
cloud/ops/rotate-cert.sh                 # 只换服务端证书，CA 不变，客户端不用重发
cloud/ops/systemd/harmony-cloud.service  # systemd-analyze verify 通过
cloud/ops/nginx/harmony-cloud.conf       # nginx -t 通过，并真跑通代理
cloud/ops/watch.mjs                      # 探活+自愈+水位+证书到期+日志轮转
cloud/ops/watch.mjs --once               # 单次体检，异常 exit 1
```

## 目录

```
index.html            目录页
lesson-1..6.html      六课正文
tools/arkts-verify/   类型检查工具（拉 SDK / 降级 / 跑 tsc / 反证自测）
project/              能真打出 HAP 的工程（fetch-toolchain.sh + build.sh + artifact/，含服务卡片）
source/               ArkTS 源码与配置片段（按工程路径对应）
assets/style.css      样式
```

纯静态站点，无构建步骤、无外部依赖，直接由 GitHub Pages 发布。

## 进度

- [x] 五课正文与源码交付
- [ ] 安装 DevEco Studio（本机未装）
- [x] 代码类型检查（官方 SDK 声明级，0 error 0 warning，见第 6 课）
- [x] hvigor 打出 HAP（`project/`，`assembleHap` BUILD SUCCESSFUL，产物 unsigned）
- [x] 第 4 课服务卡片编入同一模块（`EntryFormAbility` + `form_config.json`，HAP 180 KB）
- [ ] 签名（需 AGC 证书）与真机安装
- [ ] 真机跑通第 3 课验收 2、5 条
- [ ] 第 4 课卡片真机验收
- [ ] 选定后续方向：A 完整应用 / B 系统与安全

## 环境实测

内存 7.4 GB（要求 ≥16 GB）、C 盘余 6.3 GB、I 盘余 33.1 GB、虚拟化固件关闭、无 DevEco / SDK / hdc。
路线：装 IDE 到 I 盘，预览器看界面，真机做验收。模拟器本机不可行。

## 三处更正

1. SDK 内置在 DevEco 安装目录 `sdk` 下，不用单独下载。
2. 页面跳转用 `Navigation`，`@ohos.router` 官方已标为不推荐。
3. 只有 `@Entry` 页需要注册 `main_pages.json`，`NavDestination` 子页不用。

## 声明

本仓库代码在未安装 DevEco 的机器上写出，**已用 OpenHarmony 官方 SDK 的声明做过严格类型检查**（第 6 课，工具在 `tools/arkts-verify/`）：0 error / 0 warning。

但这**不等于 hvigor 打包通过**：容器自身属性链、父子节点语义、ArkTS lint 规则、签名与真机安装都还没覆盖。首次 Sync 若报错，以报错原文为准。
