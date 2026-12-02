// 宽度预算守门：一行里塞的控件加起来会不会超出可用宽度。
// 纸面账，不代替真机——但它能抓住"六个按钮挤在 360 宽屏"这类结构性问题，
// 而结构指纹只看组件序列，看不见宽度。
// 估算口径：CJK 按 1 em、ASCII 按 0.52 em，em 取控件 fontSize；按钮左右内边距各 16 vp。
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.ROOT || join(HERE, '..', '..', '..', 'hvigor-project');
const PAGES = join(ROOT, 'entry', 'src', 'main', 'ets', 'pages');
const STR_BASE = join(ROOT, 'entry', 'src', 'main', 'resources', 'base', 'element', 'string.json');
const VIEWPORT = Number(process.env.VIEWPORT_W || 360);   // 常见窄屏逻辑宽
const PAGE_PAD = Number(process.env.PAGE_PAD || 32);      // 页面左右内边距合计
const USABLE = VIEWPORT - PAGE_PAD;
const BTN_PAD = 32;                                       // 按钮左右内边距合计
const NEAR = 0.9;                                         // 达到可用宽 90% 即提醒

const strings = new Map();
if (existsSync(STR_BASE)) {
  for (const it of JSON.parse(readFileSync(STR_BASE, 'utf8')).string) strings.set(it.name, it.value);
}

const emWidth = (s, fs) => {
  let w = 0;
  for (const ch of s) w += /[\u2e80-\u9fff\uff00-\uffef\u3000-\u303f]/.test(ch) ? 1 : 0.52;
  return w * fs;
};

// 从 Button(...) 的实参里取文案：$r 去查资源；三元取最长那支；tr(...) 也取资源
const labelOf = (arg) => {
  const parts = arg.split('?').map((x) => x.split(':').pop());
  let longest = '';
  for (const p of parts) {
    const m = p.match(/\$r\s*\(\s*'app\.string\.([\w.]+)'/);
    if (m) {
      const v = strings.get(m[1]) || m[1];
      if (v.length > longest.length) longest = v;
    }
  }
  if (longest === '' && /loggedUser\(\)/.test(arg)) longest = 'qzy-notes'; // 用户名按 9 个 ASCII 估
  if (longest === '' && /LoadingProgress/.test(arg)) longest = '';
  return longest;
};

const files = readdirSync(PAGES).filter((f) => f.endsWith('.ets'));
let pass = 0, warn = 0, fail = 0;

for (const f of files) {
  const src = readFileSync(join(PAGES, f), 'utf8').split('\n');
  for (let i = 0; i < src.length; i++) {
    const withSpace = src[i].match(/Row\s*\(\s*\{\s*space:\s*(\d+)\s*\}\s*\)/);
    const plainRow = /^\s*Row\s*\(\s*\)\s*\{/.test(src[i]);
    if (!withSpace && !plainRow) continue;
    const space = withSpace ? Number(withSpace[1]) : 0;
    // 往上找 3 行，判断这行 Row 是否在 Scroll 内（可横滑就不算溢出）
    const inScroll = src.slice(Math.max(0, i - 4), i).some((l) => /Scroll\s*\(\s*\)/.test(l));
    // 往下找块结束：按缩进回退判断
    const baseIndent = src[i].match(/^\s*/)[0].length;
    let depth = 0, end = i;
    for (let j = i; j < src.length && j < i + 400; j++) {
      const opens = (src[j].match(/\{/g) || []).length;
      const closes = (src[j].match(/\}/g) || []).length;
      depth += opens - closes;
      if (j > i && depth <= 0) { end = j; break; }
    }
    const body = src.slice(i, end + 1);

    let sum = 0, count = 0;
    const items = [];
    for (let k = 0; k < body.length; k++) {
      const line = body[k];
      // 只看块内的控件声明，不看修饰链
      if (/^\s*(Button|Text|LoadingProgress)\s*\(/.test(line) && !/^\s*\}/.test(line)) {
        let arg = line.replace(/^\s*(Button|Text|LoadingProgress)\s*\(/, '').trim();
        // 多行实参：往后拼到括号闭合
        let j2 = k, bal = (arg.match(/\(/g) || []).length - (arg.match(/\)/g) || []).length;
        while (bal > 0 && k + 1 < body.length) {
          k += 1;
          arg += ' ' + body[k].trim();
          bal += (body[k].match(/\(/g) || []).length - (body[k].match(/\)/g) || []).length;
        }
        let fs = 16, w = null;
        for (let m = k + 1; m < Math.min(body.length, k + 12); m++) {
          if (/^\s*(Button|Text|LoadingProgress)\s*\(/.test(body[m])) break;
          const fm = body[m].match(/\.fontSize\(\s*(\d+)\s*\)/);
          if (fm && fs === 16) fs = Number(fm[1]);
          const wm = body[m].match(/\.width\(\s*(\d+)\s*\)/);
          if (wm && w === null) w = Number(wm[1]);
        }
        if (/LoadingProgress/.test(line)) {
          items.push({ label: 'LoadingProgress', w: w || 24 });
          sum += w || 24;
        } else if (/Button/.test(line)) {
          const label = labelOf(arg);
          const iw = emWidth(label, fs) + BTN_PAD;
          items.push({ label: label || '(空)', w: iw });
          sum += iw;
        } else {
          // Text 一般用 width('100%') 自适应，不参与横向求和
          items.push({ label: (arg || '').slice(0, 8), w: 0, flexible: true });
        }
        count += 1;
      }
    }
    // 只有并排的按钮/加载圈才做宽度账；Text 走自适应，混进来会让数字失真
    const hard = items.filter((x) => !x.flexible).length;
    if (hard < 2) continue;
    const total = sum + space * Math.max(0, items.filter((x) => !x.flexible).length - 1);
    const tag = `${f}:${i + 1}  ${count} 个控件 / space ${space}`;
    if (inScroll) {
      pass++;
      console.log(`SKIP  ${tag}  → 可横滑（估宽 ${total.toFixed(0)} > ${USABLE}，靠滑动兜住）`);
    } else if (total > USABLE) {
      fail++;
      console.log(`FAIL  ${tag}  → 估宽 ${total.toFixed(0)} > 可用 ${USABLE}（${items.map((x) => x.label + ':' + x.w.toFixed(0)).join(' + ')}）`);
    } else if (total >= USABLE * NEAR) {
      warn++;
      console.log(`WARN  ${tag}  → 估宽 ${total.toFixed(0)} 已到可用 ${USABLE} 的 ${((total / USABLE) * 100).toFixed(0)}%`);
    } else {
      pass++;
    }
  }
}

console.log(`\n${pass} PASS · ${warn} WARN · ${fail} FAIL（视口 ${VIEWPORT} 宽，可用 ${USABLE}，扫描 ${files.length} 个页面）`);
process.exit(fail ? 1 : 0);
