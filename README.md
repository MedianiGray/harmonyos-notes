# 鸿蒙学习记录 · HarmonyOS Notes

从零到上架的鸿蒙应用开发笔记。目标不是读完文档，而是每课产出一份能落到工程里的代码。

在线版：https://medianigray.github.io/harmonyos-notes/

## 四课

| 课 | 主题 | 落地产物 |
| --- | --- | --- |
| 01 | 环境与第一个页面 | DevEco 安装、Empty Ability 工程、`@State` 驱动的声明式页面 |
| 02 | Navigation 多页应用 | `NavPathStack` + `PageMap` + `NavDestination` 的带参跳转与返回 |
| 03 | 打卡落盘与云端同步 | Preferences 的 `put`/`flush`、HTTP 的超时与 `destroy` |
| 04 | 服务卡片与打包 | Form Kit 卡片、调试签名与发布签名、`.app` 产物 |
| 05 | 搜索与学习统计 | `Search` 本地过滤、按章节聚合完成率、统计子页 |

## 目录

```
index.html            目录页
lesson-1..4.html      四课正文
source/               ArkTS 源码与配置片段（按工程路径对应）
assets/style.css      样式
```

纯静态站点，无构建步骤、无外部依赖，直接由 GitHub Pages 发布。

## 进度

- [x] 五课正文与源码交付
- [ ] 安装 DevEco Studio（本机未装）
- [ ] 代码编译验证（当前全部未经编译）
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

本仓库代码在未安装 DevEco 与 SDK 的机器上写出，**未经编译验证**。首次 Sync 可能出现类型报错，以报错原文为准修正。
