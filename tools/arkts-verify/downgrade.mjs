// 把 SDK 声明副本降级成 tsc 能吃的普通 TS。
// 只改副本：直接 sed 官方 SDK 的 .d.ets 会把 hvigor 弄坏（@interface 是 ArkTS 专有语法）。
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const mirror = process.argv[2];
if (!mirror) {
  console.error('用法: node downgrade.mjs <mirror-dir>');
  process.exit(2);
}

// 已知只有这一处会在编译链里露头：注解类的属性带初值，普通 interface 不允许
const target = join(mirror, 'api', '@ohos.annotation.d.ets');
if (!existsSync(target)) {
  console.log('跳过（副本里没有 @ohos.annotation.d.ets）');
  process.exit(0);
}

let s = readFileSync(target, 'utf8');
s = s.replace(/export @interface/g, 'export interface').replace(/@interface/g, 'interface');
// interface 体里的 `name: type = value;` 去掉初值，否则 tsc 报 TS1246
s = s.replace(/^(\s{4}[A-Za-z_$][\w$]*\s*:\s*[^=;\n]+?)\s*=\s*[^;\n]+;/gm, '$1;');
writeFileSync(target, s);
console.log('已降级：' + target);
