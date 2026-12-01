// 界面文本纸面稿：把资源表里的中英双语按页面摊开，附宽度估算。
// 用途：不需要真机也能审"英文长不长、会不会挤"，并留一份可对照的终稿。
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, '..', '..');
const ROOT = process.env.PROJECT_ROOT || join(SITE, '..', 'hvigor-project');
const ETS = join(ROOT, 'entry', 'src', 'main', 'ets');
const RES = join(ROOT, 'entry', 'src', 'main', 'resources');

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const base = new Map(readJson(join(RES, 'base', 'element', 'string.json')).string.map((x) => [x.name, x.value]));
const en = new Map(readJson(join(RES, 'en_US', 'element', 'string.json')).string.map((x) => [x.name, x.value]));

// 宽度估算：CJK 记 1.0 em，ASCII 字母数字记 0.52 em，空格 0.26 em。
// 这不是排版引擎，只是"谁更宽、宽多少"的排序依据，别当像素用。
const width = (s) => {
  let w = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c >= 0x4e00 && c <= 0x9fff) w += 1.0;
    else if (ch === ' ') w += 0.26;
    else if (c < 0x80) w += 0.52;
    else w += 0.9;
  }
  return Math.round(w * 100) / 100;
};

function walk(p, out) {
  if (!existsSync(p)) return;
  const st = statSync(p);
  if (st.isFile()) { if (p.endsWith('.ets')) out.push(p); return; }
  for (const f of readdirSync(p)) walk(join(p, f), out);
}
const files = [];
walk(ETS, files);

// .title 是导航栏标题，宽度就是整屏，不参与"会不会挤"的判定
const SINGLE_LINE = /Button\(|placeholder:|ModeChip\(|Search\(/;
const NAV_TITLE = /\.title\(/;
const rows = [];
let warn = 0;

for (const f of files) {
  const lines = readFileSync(f, 'utf8').split('\n');
  const rel = relative(ETS, f).replace(/\\/g, '/');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = /\$r\('app\.string\.([A-Za-z0-9_]+)'/.exec(line);
    if (!m) continue;
    const key = m[1];
    if (!base.has(key)) continue;
    // 控件类型：本行有特征就是单行控件；本行只是 tr(...) 取串的，按普通 Text 处理
    const ctxLine = line.trim();
    const single = SINGLE_LINE.test(ctxLine) || SINGLE_LINE.test(lines[i - 1] || '');
    const navTitle = NAV_TITLE.test(ctxLine);
    const zh = base.get(key) || '';
    const eg = en.get(key) || '';
    const wz = width(zh);
    const we = width(eg);
    const ratio = wz > 0 ? Math.round((we / wz) * 100) / 100 : 0;
    // 字号：就近取 .fontSize(N)，取不到按 14
    let fs = 14;
    for (let k = i; k < Math.min(lines.length, i + 4); k++) {
      const fm = /\.fontSize\((\d+)\)/.exec(lines[k]);
      if (fm) { fs = Number(fm[1]); break; }
    }
    // Button 文本 px ≈ 英文宽 × 字号；左右内边距按 16 + 16 估
    const px = Math.round(we * fs + 32);
    const risky = single && !navTitle && px > 300;
    if (risky) warn++;
    rows.push({ rel, line: i + 1, key, zh, eg, wz, we, ratio, single, navTitle, fs, px, risky });
  }
}

const out = [];
out.push('# 界面文本纸面稿（中英对照 + 宽度估算）\n');
out.push(`资源 ${base.size} 条；被界面引用的 ${rows.length} 处；单行控件按估算 px 超 300 的 ${warn} 处。\n`);
out.push('宽度单位是 em（CJK 一字记 1.0，ASCII 字母记 0.52），只用于排序与预警，不是像素。\n');

const byPage = new Map();
for (const r of rows) {
  if (!byPage.has(r.rel)) byPage.set(r.rel, []);
  byPage.get(r.rel).push(r);
}
for (const [page, list] of byPage) {
  out.push(`\n## ${page}\n`);
  out.push('| key | 中文 | English | 宽(中/英) | 比 | 单行 | 估算px |');
  out.push('| --- | --- | --- | --- | --- | --- | --- |');
  const seen = new Map();
  for (const r of list) {
    if (seen.has(r.key)) { seen.get(r.key).n++; continue; }
    seen.set(r.key, { n: 1 });
    const flag = r.risky ? ' ⚠️' : '';
    const kind = r.navTitle ? '导航栏' : (r.single ? '是' + flag : '否');
    out.push(`| ${r.key} | ${r.zh.replace(/\|/g, '｜')} | ${r.eg.replace(/\|/g, '｜')} | ${r.wz} / ${r.we} | ${r.ratio} | ${kind} | ${r.px} |`);
  }
  for (const [k, v] of seen) if (v.n > 1) out.push(`\n（${k} 在本页被引用 ${v.n} 次）`);
}

out.push('\n## 最宽的英文（前 10）\n');
const top = rows.slice().sort((a, b) => b.we - a.we).slice(0, 10);
for (const r of top) {
  out.push(`- ${r.we} em · ${r.key} · ${r.eg}`);
}

// 占位符样句：用等价格式化把模板渲染成"用户会看到的那句话"。
// 这不是系统的 resourceManager，只是同语义的替身——用来审语序、抓残留占位符。
const fmt = (v, args) => {
  let i = 0;
  return v.replace(/%(?:\d+\$)?[ds]/g, (m) => {
    const a = args[i++];
    if (m.endsWith('d')) return String(Math.floor(Number(a)));
    return String(a);
  });
};
const placeholders = [];
for (const [key, zh] of base) {
  if (!/%[ds]/.test(zh)) continue;
  const n = (zh.match(/%(?:\d+\$)?[ds]/g) || []).length;
  const args = Array.from({ length: n }, (_, k) => (zh.match(/%(?:\d+\$)?[ds]/g)[k].endsWith('d') ? k + 1 : 'abc'));
  const rz = fmt(zh, args);
  const re = fmt(en.get(key) || '', args);
  const left = /%[ds]/.test(rz) || /%[ds]/.test(re);
  placeholders.push({ key, rz, re, left });
}
out.push('\n## 占位符样句（用替身格式化，看真实句子的语序）\n');
out.push('| key | 样参 | 中文渲染 | English 渲染 |');
out.push('| --- | --- | --- | --- |');
for (const r of placeholders) {
  const args = (base.get(r.key).match(/%(?:\d+\$)?[ds]/g) || []).map((m, k) => (m.endsWith('d') ? k + 1 : 'abc')).join(', ');
  out.push(`| ${r.key} | ${args} | ${r.rz.replace(/\|/g, '｜')} | ${r.re.replace(/\|/g, '｜')} |`);
}
const leftover = placeholders.filter((x) => x.left);
if (leftover.length) {
  out.push('\n## 残留占位符（渲染后还有 %d/%s，说明模板与实参不匹配）\n');
  for (const r of leftover) out.push(`- ⚠️ ${r.key}｜${r.rz}｜${r.re}`);
}

if (warn) {
  out.push('\n## 单行控件宽度预警\n');
  for (const r of rows.filter((x) => x.risky)) {
    out.push(`- ⚠️ ${r.rel}:${r.line} ${r.key} 中文 ${r.wz} em → 英文 ${r.we} em（×${r.ratio}）`);
  }
}

const md = out.join('\n') + '\n';
const dest = process.env.OUT || join(HERE, 'ui-text.md');
writeFileSync(dest, md, 'utf8');
console.log(md);
console.log(`\n已写入 ${dest}`);
if (leftover.length) {
  console.log(`\n${leftover.length} 处模板渲染后仍残留占位符`);
  process.exit(1);
}
process.exit(0);
