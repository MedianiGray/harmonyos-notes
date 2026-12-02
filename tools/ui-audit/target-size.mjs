// 可点区守门：按钮高度小于 44 px 就判 FAIL。
// 依据：手指点击区的通行下限是 44 px（WCAG 2.5.5 与 Apple HIG 都指向这个量级）；
// 低于它的按钮在单手握持、走路或戴手套场景下点不中，属于"能不能用"而不是"好不好看"。
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGES = process.env.PAGES || join(HERE, '..', '..', '..', 'hvigor-project', 'entry', 'src', 'main', 'ets', 'pages');
const MIN = Number(process.env.MIN_TARGET || 44);

const files = readdirSync(PAGES).filter((f) => f.endsWith('.ets'));
let pass = 0, fail = 0, warn = 0;
const line = (s) => console.log(s);

for (const f of files) {
  const src = readFileSync(join(PAGES, f), 'utf8').split('\n');
  const found = [];
  for (let i = 0; i < src.length; i++) {
    if (!/Button\s*\(/.test(src[i])) continue;
    // 往后看最多 12 行，遇到下一个 Button 就停：一个按钮的修饰链不会更长
    let h = null, w = null, label = '', end = Math.min(src.length, i + 13);
    for (let j = i; j < end; j++) {
      if (j > i && /Button\s*\(/.test(src[j])) { end = j; break; }
      if (label === '') {
        const m = src[j].match(/Button\((.*)/);
        if (m) label = m[1].replace(/\s+/g, ' ').slice(0, 26);
      }
      const hh = src[j].match(/\.height\(\s*(\d+)\s*\)/);
      if (hh && h === null) h = Number(hh[1]);
      const ww = src[j].match(/\.width\(\s*'?([\w%]+)'?\s*\)/);
      if (ww && w === null) w = ww[1];
    }
    found.push({ line: i + 1, h, w, label });
  }
  for (const b of found) {
    const tag = `${f}:${b.line}  ${b.label || '(无文案)'}`;
    if (b.h === null) {
      // 没写高度：按钮会按内容撑开，通常 ~40，判 WARN 让人去看一眼
      warn++;
      line(`WARN  ${tag}  → 未显式指定高度`);
      continue;
    }
    if (b.h < MIN) {
      fail++;
      line(`FAIL  ${tag}  → height=${b.h} < ${MIN}`);
    } else {
      pass++;
    }
  }
}

console.log(`\n${pass} PASS · ${warn} WARN · ${fail} FAIL（扫描 ${files.length} 个页面，下限 ${MIN} px）`);
process.exit(fail ? 1 : 0);
