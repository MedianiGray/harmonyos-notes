// 多语言资源一致性守门：key 集合、占位符签名、代码引用、死资源。
// 用法：node tools/i18n/lint.mjs [--root <工程根>]
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SNAP = join(HERE, '..', '..', 'project');
const ROOT = process.env.PROJECT_ROOT || (existsSync(join(SNAP, 'entry', 'src', 'main', 'module.json5')) ? SNAP : join(HERE, '..', '..', '..', 'hvigor-project'));
const RES = join(ROOT, 'entry', 'src', 'main', 'resources');
const ETS = join(ROOT, 'entry', 'src', 'main', 'ets');

let fail = 0, warn = 0;
const ok = (m) => console.log('PASS  ' + m);
const bad = (m, d = '') => { fail++; console.log('FAIL  ' + m + (d ? '  → ' + d : '')); };
const wor = (m, d = '') => { warn++; console.log('WARN  ' + m + (d ? '  → ' + d : '')); };

// 有哪些语言目录（base 是默认）
const locales = readdirSync(RES).filter((d) => existsSync(join(RES, d, 'element', 'string.json')));
const load = (l) => JSON.parse(readFileSync(join(RES, l, 'element', 'string.json'), 'utf8')).string;

const base = load('base');
const baseKeys = new Map(base.map((s) => [s.name, s.value]));
console.log(`语言目录 ${locales.length} 个：${locales.join(' / ')}，base 共 ${baseKeys.size} 条`);

// 1) base 内重名
const dup = base.map((s) => s.name).filter((n, i, a) => a.indexOf(n) !== i);
if (dup.length) bad('base 内 key 重名', dup.join(' / ')); else ok('base 内无重名 key');

// 2) 每语言 key 集合与 base 完全一致
const sig = (v) => (v.match(/%[sd]/g) || []).join(',');
let setBad = 0, sigBad = 0;
for (const l of locales) {
  if (l === 'base') continue;
  const items = load(l);
  const keys = new Set(items.map((s) => s.name));
  const missing = [...baseKeys.keys()].filter((k) => !keys.has(k));
  const extra = [...keys].filter((k) => !baseKeys.has(k));
  if (missing.length) { bad(`${l} 缺少 key`, missing.join(' / ')); setBad++; }
  if (extra.length) { bad(`${l} 多出 key`, extra.join(' / ')); setBad++; }
  for (const s of items) {
    if (!baseKeys.has(s.name)) continue;
    if (sig(s.value) !== sig(baseKeys.get(s.name))) {
      bad(`${l} 占位符不匹配：${s.name}`, `base "${sig(baseKeys.get(s.name))}" vs ${l} "${sig(s.value)}"`);
      sigBad++;
    }
  }
  if (!missing.length && !extra.length && !sigBad) ok(`${l} 与 base key/占位符全一致（${items.length} 条）`);
}
if (setBad) console.log(`  ↑ key 集合差异 ${setBad} 项`);

// 3) 代码里 $r('app.string.x') 的 key 必须存在
const etsFiles = (d) => {
  const out = [];
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) out.push(...etsFiles(p));
    else if (e.name.endsWith('.ets')) out.push(p);
  }
  return out;
};
const used = new Map();
for (const f of etsFiles(ETS)) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/\$r\s*\(\s*'app\.string\.([A-Za-z0-9_]+)'/g)) {
    const set = used.get(m[1]) || new Set();
    set.add(relative(ROOT, f).replace(/\\/g, '/'));
    used.set(m[1], set);
  }
}
let useBad = 0;
for (const [k, files] of used) {
  if (!baseKeys.has(k)) { bad('代码引用了不存在的 string key', `${k} @ ${[...files].join(',')}`); useBad++; }
}
if (!useBad) ok(`代码引用 ${used.size} 个 string key 全部存在`);

// 4) 清单引用 $string:x
const modSrc = readFileSync(join(ROOT, 'entry', 'src', 'main', 'module.json5'), 'utf8');
const formSrc = readFileSync(join(RES, 'base', 'profile', 'form_config.json'), 'utf8');
for (const m of (modSrc + formSrc).matchAll(/\$string:([A-Za-z0-9_]+)/g)) {
  used.set(m[1], new Set(['(manifest)']));
}

// 5) 死资源：base 里存在但代码与清单都不引用
const dead = [...baseKeys.keys()].filter((k) => !used.has(k));
if (dead.length) wor(`存在未被引用的 string（${dead.length} 条）`, dead.slice(0, 6).join(' / ') + (dead.length > 6 ? ' …' : ''));
else ok('无死资源');

// 6) 覆盖率指标
const total = baseKeys.size;
console.log(`INFO  string key ${total} 条，代码引用 ${[...used.keys()].filter((k) => ![...used.get(k)].includes('(manifest)')).length} 个，清单引用其余`);

console.log(`\n${fail} FAIL · ${warn} WARN`);
process.exit(fail ? 1 : 0);
