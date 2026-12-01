// 语言残留守门：@State 里存"已经翻译好的字符串"，语言切换后不会自己变。
// 正确做法只有两种：存资源引用（ResourceStr）或存状态枚举（渲染时再取文案）。
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, '..', '..');
const ROOT = process.env.PROJECT_ROOT || join(SITE, '..', 'hvigor-project');
const ETS = join(ROOT, 'entry', 'src', 'main', 'ets');

function walk(p, out) {
  if (!existsSync(p)) return;
  const st = statSync(p);
  if (st.isFile()) { if (p.endsWith('.ets')) out.push(p); return; }
  for (const f of readdirSync(p)) walk(join(p, f), out);
}
const files = [];
walk(ETS, files);

let pass = 0, fail = 0, checked = 0;
const bad = [];

for (const f of files) {
  const src = readFileSync(f, 'utf8');
  const rel = relative(ETS, f).replace(/\\/g, '/');
  // 只盯 string 类型的 @State；ResourceStr 存的是引用，不受影响
  const declRe = /@State\s+([A-Za-z_$][\w$]*)\s*:\s*string\b/g;
  let d;
  while ((d = declRe.exec(src)) !== null) {
    const name = d[1];
    checked++;
    // 该字段有没有直接被 tr( / trArgs( 的结果赋值（含三元分支）
    // (?<![=!<>]) 排除 === / !== / <= / >=；[^;\n] 不跨语句，避免把下一行误当赋值
    const assignRe = new RegExp('this\\.' + name + '\\s*(?<![=!<>])=\\s*[^;\\n]*?\\b(?:tr|trArgs)\\s*\\(', 'g');
    if (assignRe.test(src)) {
      fail++;
      const ln = src.slice(0, d.index).split('\n').length;
      bad.push(`${rel}:${ln} @State ${name}: string 被 tr()/trArgs() 直接赋值`);
    } else {
      pass++;
    }
  }
}

for (const b of bad) console.log('FAIL  ' + b);
if (!bad.length) console.log('PASS  没有 @State string 直接存已翻译文案');
console.log(`\n${pass} PASS · ${fail} FAIL（检查 ${checked} 个 @State string 字段）`);
process.exit(fail ? 1 : 0);
