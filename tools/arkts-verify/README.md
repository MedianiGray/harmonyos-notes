# arkts-verify —— 用官方 SDK 声明对 .ets 做类型检查

不需要 DevEco、不需要华为账号、不需要模拟器。全部开源渠道。

## 依赖
- node ≥ 18（只需跑普通 JS）
- bash / curl / tar / unzip
- OpenHarmony SDK 的 `ets` 组件（脚本会匿名下载）

## 三步
```bash
./fetch-sdk.sh                                  # 3.2 GB 流出，只解出 linux ets（约 135 s）
SDK=./sdk/ets SRC=<仓库的 source 目录> ./run.sh  # 结果写 ../tsc-report.txt
./selftest.sh                                   # 反证：必须能抓出注入的类型错误
```

`run.sh` 退出码：0 = 无 error；1 = 有 error；3/4 = SDK 或源码路径不对。

## 它做了什么
1. `convert.mjs`：ArkTS 语法降级
   - `struct X { ... }` → `class X { constructor(..._args: any[]) {} ... }`，并把对它的调用改成 `new X(...)`（ArkTS 里"调用即实例化"）
   - 剥掉 `@Entry/@Component/@State/@Builder/@LocalStorageProp(...)` 等装饰器
   - `Column() { 子节点 }.width(...)` → `__ui(Column(), () => { 子节点 }).width(...)`
2. `tsconfig`：`@kit.*`、`@ohos.*` 映射到 SDK 真声明；`component/**/*.d.ts` 作全局环境；`lib` 只留 ES2021（否则 lib.dom 的 `Text` 会顶掉 ArkUI 的 `Text`）
3. 跑 SDK 自带的 tsc（华为定制分支），`strict: true`、`noEmit`

## 已知边界
- 容器组件自身的属性链（`.width()/.padding()` 挂在 Column/Row/Stack 上时）走过 `__ui` 的 `any`，不受检
- 父子节点语义（ListItem 必须在 List 里等）无法校验
- 不做 hvigor 打包 / 签名 / 安装，不跑 ArkTS lint 规则集

## 顺手修的两个坑（脚本里已固化）
- SDK 的 `arkts/@arkts.lang.d.ets` 使用 `@interface` 注解，普通 TS 解析失败 → 就地降级为 `interface`
- `Text` 在 `lib.dom` 与 ArkUI 同名冲突 → `lib` 去掉 DOM
