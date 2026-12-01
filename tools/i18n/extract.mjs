// 文案抽取器：把 ets 里的中文字面量捞出来，分类成「纯静态可直接 $r」与「含变量需格式化」。
// 只产候选清单，不动源码；改代码由人（或下一课的替换器）决定。
// 用法：node tools/i18n/extract.mjs [--json out.json]
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const HERE = dirname(fileURLToPath(import.meta.url));
const SNAP = join(HERE, '..', '..', 'project');
const ROOT = process.env.PROJECT_ROOT || (readdirSync(SNAP).includes('entry') ? SNAP : join(HERE, '..', '..', '..', 'hvigor-project'));
const ETS = join(ROOT, 'entry', 'src', 'main', 'ets');

const CJK = /[\u4e00-\u9fa5]/;

const files = [];
const walk = (d) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.ets')) files.push(p);
  }
};
walk(ETS);

const STR = /'([^'\\]*(?:\\.[^'\\]*)*)'/g;
const items = [];
const seen = new Map();

// 稳定 key：取页面名 + 文本哈希前 6 位，便于同一文本复用同一 key
const keyOf = (page, text) => {
  const h = createHash('sha1').update(text).digest('hex').slice(0, 6);
  return `${page}_${h}`;
};

for (const f of files) {
  const src = readFileSync(f, 'utf8');
  const page = f.split(/[\\/]/).slice(-1)[0].replace(/\.ets$/, '').toLowerCase();
  const lines = src.split('\n');
  lines.forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return; // 注释行跳过
    for (const m of line.matchAll(STR)) {
      const text = m[1];
      if (!CJK.test(text)) continue;
      const start = m.index;
      const left = line.slice(Math.max(0, start - 40), start);
      // 判断这条字面量是否处在拼接表达式里：左右有 + 或紧跟变量
      const concat = /\+\s*$/.test(left) || /^\s*\+|^'\s*\+/.test(line.slice(start + m[0].length, start + m[0].length + 12));
      const inTemplate = /String\(|Number\(|\.join\(/.test(left);
      const placeholders = (text.match(/%[sd]/g) || []).length;
      const key = keyOf(page, text);
      const rec = {
        file: relative(ROOT, f).replace(/\\/g, '/'),
        line: i + 1,
        page,
        text,
        key,
        kind: placeholders ? 'format' : concat ? 'concat' : inTemplate ? 'dynamic' : 'static'
      };
      if (seen.has(text)) {
        rec.duplicateOf = seen.get(text).file + ':' + seen.get(text).line;
        seen.get(text).refs = (seen.get(text).refs || 0) + 1;
      } else {
        rec.refs = 1;
        seen.set(text, rec);
      }
      items.push(rec);
    }
  });
}

const uniq = [...seen.values()];
const byKind = {};
for (const it of items) byKind[it.kind] = (byKind[it.kind] || 0) + 1;

const out = {
  generatedAt: new Date().toISOString(),
  totals: { occurrences: items.length, unique: uniq.length, files: files.length, byKind },
  items
};

const argIdx = process.argv.indexOf('--json');
if (argIdx > 0 && process.argv[argIdx + 1]) {
  mkdirSync(dirname(process.argv[argIdx + 1]), { recursive: true });
  writeFileSync(process.argv[argIdx + 1], JSON.stringify(out, null, 2) + '\n');
  console.log('written ' + process.argv[argIdx + 1]);
}

console.log(`文件 ${files.length} 个 · 中文出现 ${items.length} 次 · 去重 ${uniq.length} 条`);
console.log(`分类：static ${byKind.static || 0} · concat ${byKind.concat || 0} · dynamic ${byKind.dynamic || 0} · format ${byKind.format || 0}`);
console.log('\n各页出现次数：');
const perPage = {};
for (const it of items) perPage[it.page] = (perPage[it.page] || 0) + 1;
for (const [p, n] of Object.entries(perPage).sort((a, b) => b[1] - a[1])) console.log(`  ${p.padEnd(12)} ${n}`);

console.log('\n复用最多的 8 条：');
for (const it of uniq.sort((a, b) => (b.refs || 1) - (a.refs || 1)).slice(0, 8)) {
  console.log(`  ${String(it.refs).padStart(2)}× ${it.kind.padEnd(8)} ${it.text.slice(0, 40)}`);
}
