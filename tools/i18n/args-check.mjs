// 占位符对账：资源里有几个 %s/%d，调用点就必须传几个参数。
// 漏传 → 用户看到 "通知权限：%s"；多传 → 静默丢弃。两种都不报错，只能在静态期抓。
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, '..', '..');
const SNAP = process.env.SNAP || join(SITE, 'project');
const ROOT = process.env.PROJECT_ROOT || (readdirSync(SNAP).includes('entry') ? SNAP : join(SITE, '..', 'hvigor-project'));
const ETS = join(ROOT, 'entry', 'src', 'main', 'ets');
const RES = join(ROOT, 'entry', 'src', 'main', 'resources');

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const base = readJson(join(RES, 'base', 'element', 'string.json')).string;
const en = readJson(join(RES, 'en_US', 'element', 'string.json')).string;

// 占位符计数：%d / %s / %1$s 都算一个位置；%% 是转义不算
export function countSlots(v) {
  let n = 0;
  const re = /%(?:(\d+)\$)?[ds]/g;
  let m;
  while ((m = re.exec(v)) !== null) n++;
  return n;
}

// 收集所有 ets 文件
function walk(p, out) {
  if (!existsSync(p)) return;
  const st = statSync(p);
  if (st.isFile()) { if (p.endsWith('.ets')) out.push(p); return; }
  for (const f of readdirSync(p)) walk(join(p, f), out);
}
const files = [];
walk(ETS, files);

// 从 '$r(' 起做括号配对，按顶层逗号切参数
function parseRCall(src, start) {
  let i = start + 3; // 跳过 $r(
  let depth = 0;
  let inStr = false;
  let q = '';
  let args = '';
  for (; i < src.length; i++) {
    const c = src[i];
    if (inStr) {
      if (c === '\\') { args += c; i++; args += src[i] ?? ''; continue; }
      if (c === q) inStr = false;
      args += c;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') { inStr = true; q = c; args += c; continue; }
    if (c === '(' || c === '[' || c === '{') { depth++; args += c; continue; }
    if (c === ')' && depth === 0) break;
    if (c === ')' || c === ']' || c === '}') { depth--; args += c; continue; }
    args += c;
  }
  return { args, end: i + 1 };  // 停在右括号之后，调用方才能看到紧跟的 , [...
}

function splitTop(s) {
  const out = [];
  let depth = 0, inStr = false, q = '', cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) { cur += c; if (c === '\\') { i++; cur += s[i] ?? ''; continue; } if (c === q) inStr = false; continue; }
    if (c === "'" || c === '"' || c === '`') { inStr = true; q = c; cur += c; continue; }
    if ('([{'.includes(c)) depth++;
    if (')]}'.includes(c)) depth--;
    if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// trArgs 里第三个参数的数组元素个数
function countArrayElems(expr) {
  const m = /\[([\s\S]*)\]/.exec(expr);
  if (!m) return { n: 0, bad: true };
  const inner = m[1].trim();
  if (!inner) return { n: 0, bad: false };
  return { n: splitTop(inner).length, bad: false };
}

const slots = new Map();
for (const it of base) slots.set(it.name, countSlots(it.value));

let pass = 0, fail = 0, checked = 0;
const bad = [];
const unknown = [];

for (const f of files) {
  const src = readFileSync(f, 'utf8');
  const rel = relative(ROOT, f).replace(/\\/g, '/');
  let idx = 0;
  while ((idx = src.indexOf('$r(', idx)) !== -1) {
    const { args, end } = parseRCall(src, idx);
    const parts = splitTop(args);
    const keyExpr = parts[0] ?? '';
    const km = /'app\.string\.([A-Za-z0-9_]+)'/.exec(keyExpr);
    idx = end;
    if (!km) continue;
    const key = km[1];
    if (!slots.has(key)) { unknown.push(rel + ' → ' + key); continue; }

    // 判断这个 $r 是被谁包的：往前找最近的 tr( / trArgs(，数它到 $r 之间的顶层逗号
    const before = src.slice(Math.max(0, idx - 200), idx);
    const back = before.indexOf('\u0000');
    const pArgs = before.lastIndexOf('trArgs(');
    const pTr = before.lastIndexOf('tr(');
    const callPos = Math.max(pArgs, pTr);
    let declared;
    const mTrArgs = pArgs !== -1 && callPos === pArgs;
    const mTr = pTr !== -1 && callPos === pTr;
    // 从调用括号起算到 $r 之间的顶层逗号数：0 表示 $r 就是第一个参数
    let commas = 0;
    if (callPos !== -1) {
      let depth = 0, inStr = false, q = '';
      for (let k = callPos + (mTrArgs ? 7 : 3); k < before.length; k++) {
        const c = before[k];
        if (inStr) { if (c === '\\') { k++; continue; } if (c === q) inStr = false; continue; }
        if (c === "'" || c === '"' || c === '`') { inStr = true; q = c; continue; }
        if ('([{'.includes(c)) depth++;
        if (')]}'.includes(c)) depth--;
        if (c === ',' && depth === 0) commas++;
      }
    }
    if (mTrArgs && commas !== 1) { /* 不是第二个参数位，按普通 $r 处理 */ }
    if (mTrArgs && commas === 1) {
      // trArgs(ctx, $r(...), [..]) —— 数组在 $r 的右括号之后
      const tail = src.slice(end);
      const arr = /^\s*,\s*\[/.test(tail) ? /^\s*,\s*\[([\s\S]*?)\]\s*\)/.exec(tail) : null;
      if (!arr) { fail++; bad.push({ rel, key, why: 'trArgs 后没找到参数数组', have: null, want: slots.get(key) }); continue; }
      declared = splitTop(arr[1]).length;
    } else if (mTr && commas === 1) {
      declared = 0;
    } else {
      declared = Math.max(0, parts.length - 1);
    }
    const want = slots.get(key);
    checked++;
    if (declared === want) pass++;
    else { fail++; bad.push({ rel, key, why: '参数数不匹配', have: declared, want }); }
  }
}

for (const b of bad) {
  console.log('FAIL  ' + b.rel + ' → ' + b.key + '  ' + b.why + '  have=' + b.have + ' want=' + b.want);
}
for (const u of unknown) console.log('FAIL  资源不存在  ' + u);
if (bad.length === 0 && unknown.length === 0) console.log('PASS  所有调用点参数数与占位符数一致');
console.log(`\n${pass} PASS · ${fail + unknown.length} FAIL（对账 ${checked} 个调用点 · 资源 ${slots.size} 条）`);
if (bad.length || unknown.length) process.exit(1);
