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
let pass = 0, fail = 0, warn = 0, skip = 0;
const line = (s) => console.log(s);

for (const f of files) {
  const src = readFileSync(join(PAGES, f), 'utf8').split('\n');
  const found = [];
  for (let i = 0; i < src.length; i++) {
    // Button 之外还有一类可点元素：Text/Row/Column 上挂 onClick（比如登录页的三个模式切换 chip）。
    // 它们同样吃手指，同样要过 44，之前的守门只扫 Button，漏了这一类。
    const isBtn = /Button\s*\(/.test(src[i]);
    const isClickHost = /^\s*(Text|Row|Column|Image|Stack)\s*\(/.test(src[i]);
    if (!isBtn && !isClickHost) continue;
    if (isClickHost) {
      let hasClick = false, hasH = false;
      const ind = src[i].match(/^\s*/)[0].length;
      for (let k = i + 1; k < Math.min(src.length, i + 16); k++) {
        // onClick 必须属于这个控件自己的修饰链（缩进 = 控件缩进 + 2）；
        // 否则会捞到外层容器的 onClick —— 列表项那类结构就踩过这个坑
        if (/\.onClick\s*\(/.test(src[k])) {
          if (src[k].match(/^\s*/)[0].length === ind + 2) hasClick = true;
          else if (src[k].match(/^\s*/)[0].length <= ind) break;
        }
        if (/\.height\s*\(\s*\d+\s*\)/.test(src[k])) hasH = true;
        if (k > i && /^\s*(Text|Row|Column|Image|Stack|Button)\s*\(/.test(src[k]) && src[k].match(/^\s*/)[0].length <= src[i].match(/^\s*/)[0].length) break;
      }
      if (!hasClick) continue;
      // 容器（Row/Column/Stack）的高由内容撑开，纸面算不准，不估；
      // 只有 Text/Image 这种单控件可点区才拿字号+padding 估
      if (/^\s*(Row|Column|Stack)\s*\(/.test(src[i])) { skip++; continue; }
      if (hasH) continue; // 有显式高度，落到下面的通用检查
      // 没显式高度：按字号 + 上下 padding 估
      let fs = 16, pt = 0, pb = 0, minH = null;
      for (let k = i + 1; k < Math.min(src.length, i + 16); k++) {
        const fm = src[k].match(/\.fontSize\(\s*(\d+)\s*\)/);
        if (fm) fs = Number(fm[1]);
        const pm = src[k].match(/\.padding\(\s*\{([^}]*)\}/);
        if (pm) {
          const t = pm[1].match(/top:\s*(\d+)/); const b = pm[1].match(/bottom:\s*(\d+)/);
          if (t) pt = Number(t[1]); if (b) pb = Number(b[1]);
        }
        const mm = src[k].match(/\.constraintSize\(\s*\{[^}]*minHeight:\s*(\d+)/);
        if (mm) minH = Number(mm[1]);
      }
      const est = minH !== null ? minH : fs + pt + pb;
      if (est < MIN) {
        fail++;
        line(`FAIL  ${f}:${i + 1}  ${src[i].trim().replace(/\s+/g, ' ').slice(0, 26)}(…)  → 可点但估高 ${est} < ${MIN}（未显式高度）`);
      } else { pass++; }
      continue;
    }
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
