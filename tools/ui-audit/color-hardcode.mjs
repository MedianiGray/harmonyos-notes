// 颜色守门：页面里不许再出现颜色字面量，且引用的色名两套主题都得有。
// 依据：颜色写死在一处，系统深色模式就永远切不过去——这不是"不好看"，是"夜里看不清"。
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..', 'hvigor-project');
const PAGES = process.env.PAGES || join(ROOT, 'entry', 'src', 'main', 'ets', 'pages');
const RES = process.env.RES || join(ROOT, 'entry', 'src', 'main', 'resources');

const readColors = (dir) => {
  const p = join(RES, dir, 'element', 'color.json');
  if (!existsSync(p)) return null;
  const raw = JSON.parse(readFileSync(p, 'utf8'));
  return new Set((raw.color || []).map((c) => c.name));
};

let pass = 0, fail = 0, warn = 0;
const line = (s) => console.log(s);

// 1) 两套主题的色名必须一一对应：缺一个，深色下那一处就回退成浅色值
const light = readColors('base');
const dark = readColors('dark');
if (!light) { fail++; line('FAIL  base/element/color.json 不存在'); }
else { pass++; line('PASS  base 色板 ' + light.size + ' 个'); }
if (!dark) { fail++; line('FAIL  dark/element/color.json 不存在——深色模式会整片沿用浅色值'); }
else { pass++; line('PASS  dark 色板 ' + dark.size + ' 个'); }
if (light && dark) {
  const onlyLight = [...light].filter((n) => !dark.has(n));
  const onlyDark = [...dark].filter((n) => !light.has(n));
  if (onlyLight.length || onlyDark.length) {
    fail++;
    line(`FAIL  两套色板不一致  仅浅色：${onlyLight.join(',') || '无'}  仅深色：${onlyDark.join(',') || '无'}`);
  } else {
    pass++; line('PASS  两套色板色名一致');
  }
}

// 2) 逐页扫：字面量 + 引用不到的色名
const files = readdirSync(PAGES).filter((f) => f.endsWith('.ets'));
for (const f of files) {
  const src = readFileSync(join(PAGES, f), 'utf8');

  const lits = [...src.matchAll(/'#(?:[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})'/g)];
  if (lits.length) {
    fail++;
    line(`FAIL  ${f}  仍有 ${lits.length} 处颜色字面量：${lits.map((m) => m[0]).slice(0, 3).join(', ')}`);
  } else {
    pass++;
  }

  const refs = [...src.matchAll(/\$r\('app\.color\.([a-zA-Z0-9_]+)'\)/g)].map((m) => m[1]);
  const missing = refs.filter((n) => !(light && light.has(n)));
  if (missing.length) {
    fail++;
    line(`FAIL  ${f}  引用了色板里不存在的色名：${[...new Set(missing)].join(', ')}`);
  } else if (refs.length) {
    pass++;
    line(`PASS  ${f}  ${new Set(refs).size} 个色名全部命中色板`);
  }
}

// 3) 全局残留：libcommon 里若有颜色也一并算上（组件层同样会被深色模式看到）
const lib = join(ROOT, 'libcommon', 'src', 'main', 'ets');
if (existsSync(lib)) {
  let hit = 0;
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.ets')) {
        const n = ([...readFileSync(p, 'utf8').matchAll(/'#[0-9A-Fa-f]{6}'/g)]).length;
        if (n) { hit += n; line(`WARN  ${p.replace(ROOT + '/', '')}  颜色字面量 ${n} 处`); }
      }
    }
  };
  walk(lib);
  if (hit) warn += 1; else pass += 1;
}

console.log(`\n${pass} PASS · ${warn} WARN · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
