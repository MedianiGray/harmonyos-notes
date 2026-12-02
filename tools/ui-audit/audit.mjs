// 零设备界面守门：在构建之外，静态核对路由闭合、清单引用、页面结构快照。
// 用法：
//   node tools/ui-audit/audit.mjs                  跑检查（有 FAIL 退出 1）
//   node tools/ui-audit/audit.mjs --update-baseline 用当前结构重写基线
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
// 优先用仓库内自足的工程快照（克隆下来即可跑），其次回落到真实工程
const SNAP = join(HERE, '..', '..', 'project');
const ROOT = process.env.PROJECT_ROOT || (existsSync(join(SNAP, 'entry', 'src', 'main', 'module.json5')) ? SNAP : join(HERE, '..', '..', '..', 'hvigor-project'));
const MAIN = join(ROOT, 'entry', 'src', 'main');
const ETS = join(MAIN, 'ets');
const RES = join(MAIN, 'resources', 'base');
const BASELINE = join(HERE, 'ui-baseline.json');
const UPDATE = process.argv.includes('--update-baseline');

let fail = 0, warn = 0;
const ok = (m) => console.log('PASS  ' + m);
const bad = (m, d = '') => { fail++; console.log('FAIL  ' + m + (d ? '  → ' + d : '')); };
const wor = (m, d = '') => { warn++; console.log('WARN  ' + m + (d ? '  → ' + d : '')); };

const read = (p) => readFileSync(p, 'utf8');
const json = (p) => JSON.parse(read(p));
const rel = (p) => relative(ROOT, p);
const etsFiles = (dir) => {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...etsFiles(p));
    else if (e.name.endsWith('.ets')) out.push(p);
  }
  return out;
};

// ── A. 清单引用闭合 ────────────────────────────────────────────────
const strings = new Set(json(join(RES, 'element', 'string.json')).string.map((s) => s.name));
const colors = new Set(json(join(RES, 'element', 'color.json')).color.map((c) => c.name));
const medias = new Set(readdirSync(join(RES, 'media')).map((f) => f.replace(/\.[a-z]+$/, '')));
const profiles = new Set(readdirSync(join(RES, 'profile')).map((f) => f.replace(/\.json$/, '')));

const mod = json(join(MAIN, 'module.json5')).module;
const refs = [];
const scanRefs = (obj, where) => {
  if (typeof obj === 'string') {
    const m = /^\$([a-z]+):(.+)$/.exec(obj);
    if (m) refs.push({ kind: m[1], name: m[2], where });
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) scanRefs(v, where + '.' + k);
  }
};
scanRefs(mod, 'module');

const pool = { string: strings, color: colors, media: medias, profile: profiles };
let refBad = 0;
for (const r of refs) {
  if (!pool[r.kind]) { wor('清单引用类型未知 ' + r.where, '$' + r.kind); continue; }
  if (!pool[r.kind].has(r.name)) { bad('清单引用缺失 ' + r.where, '$' + r.kind + ':' + r.name); refBad++; }
}
if (!refBad) ok(`清单资源引用 ${refs.length} 处全部存在（string/color/media/profile）`);

// ── B. 入口文件存在 ────────────────────────────────────────────────
const entries = [];
for (const a of mod.abilities || []) entries.push(['ability ' + a.name, a.srcEntry]);
for (const a of mod.extensionAbilities || []) entries.push(['extension ' + a.name, a.srcEntry]);
for (const f of json(join(RES, 'profile', 'form_config.json')).forms || []) entries.push(['form ' + f.name, f.src]);
let entBad = 0;
for (const [who, src] of entries) {
  const p = join(MAIN, src);
  if (!existsSync(p)) { bad('入口文件不存在 ' + who, src); entBad++; }
}
if (!entBad) ok(`入口 srcEntry / 卡片 src 共 ${entries.length} 条路径全部命中`);

// ── C. 入口页面 ↔ 实际文件 ────────────────────────────────────────
const pagesCfg = json(join(RES, 'profile', 'main_pages.json')).src;
let pgBad = 0;
for (const s of pagesCfg) {
  const p = join(ETS, s + '.ets');
  if (!existsSync(p)) { bad('入口页文件不存在 ' + s, s + '.ets'); pgBad++; }
}
if (!pgBad) ok(`main_pages 声明的 ${pagesCfg.length} 个入口页全部存在`);

const pageFiles = readdirSync(join(ETS, 'pages')).filter((f) => f.endsWith('.ets'));
const pageNames = pageFiles.map((f) => f.replace(/\.ets$/, ''));

// ── D. PageMap 注册 ↔ pushPath 目标双向闭合 ───────────────────────
const indexSrc = read(join(ETS, 'pages', 'Index.ets'));
const mapBlock = /@Builder\s+PageMap\s*\([^)]*\)\s*\{(?<body>[\s\S]*?)\n\s{0,8}\}\s*\n\s*\n?/.exec(indexSrc);
const registered = [];
const builtClasses = [];
if (mapBlock) {
  for (const m of mapBlock.groups.body.matchAll(/name\s*===\s*'([^']+)'/g)) registered.push(m[1]);
  for (const m of mapBlock.groups.body.matchAll(/([A-Z][A-Za-z0-9_]*)\s*\(\s*\{/g)) builtClasses.push(m[1]);
}
if (!registered.length) bad('PageMap 未解析到注册分支', '找不到 @Builder PageMap');
else ok(`PageMap 注册 ${registered.length} 条：${registered.join(' / ')}`);

const pushed = [];
for (const f of etsFiles(ETS)) {
  const src = read(f);
  for (const m of src.matchAll(/pushPath\s*\(\s*\{\s*name:\s*'([^']+)'/g)) pushed.push({ name: m[1], file: rel(f) });
}
const dupReg = registered.filter((n, i) => registered.indexOf(n) !== i);
if (dupReg.length) bad('PageMap 重复注册', dupReg.join(' / '));
let routeBad = 0;
for (const p of pushed) {
  if (!registered.includes(p.name)) { bad('pushPath 目标未注册（运行时会落空）', `${p.name} @ ${p.file}`); routeBad++; }
}
for (const n of registered) {
  if (!pushed.some((p) => p.name === n)) wor('注册了但没有入口 pushPath（可能是死分支）', n);
}
if (!routeBad) ok(`pushPath ${pushed.length} 处目标全部命中注册表`);

// 页面文件孤儿检查：非入口页必须被 PageMap 构造
let orphan = 0;
for (const n of pageNames) {
  if (pagesCfg.some((s) => s.endsWith('/' + n))) continue;
  if (!builtClasses.includes(n)) { bad('页面文件既非入口页也未被 PageMap 构造（孤儿）', n + '.ets'); orphan++; }
}
if (!orphan) ok(`非入口页 ${pageNames.length - pagesCfg.length} 个全部被 PageMap 引用`);
let clsBad = 0;
for (const c of builtClasses) {
  if (!read(join(ETS, 'pages', 'Index.ets')).includes(`from './${c}'`)) { bad('PageMap 构造的类未导入', c); clsBad++; }
}
if (!clsBad) ok(`PageMap 构造的 ${builtClasses.length} 个页面类均已 import`);

// ── E. 页面结构快照 ───────────────────────────────────────────────
// 特征 = 组件调用序列（保留缩进层级）+ 交互点计数 + 导航出入口计数
const COMPONENT = /^(\s*)([A-Z][A-Za-z0-9_]*)\s*(?:\(|\{)/;
const SKIP = new Set(['If', 'Else', 'ForEach', 'LazyForEach', 'Builder', 'Component', 'Entry', 'State', 'Prop', 'Link', 'Provide', 'Consume', 'Observed', 'ObjectLink', 'Watch', 'Extend', 'Styles', 'Reusable', 'CustomDialog', 'LocalStorageProp', 'LocalStorageLink', 'StorageProp', 'StorageLink', 'Track']);
const snapshot = {};
for (const n of pageNames) {
  const src = read(join(ETS, 'pages', n + '.ets'));
  const comps = [];
  for (const line of src.split('\n')) {
    const m = COMPONENT.exec(line);
    if (!m || SKIP.has(m[2])) continue;
    if (/^\s*(import|const|let|var|return|export|interface|class|type|enum|function)/.test(line)) continue;
    comps.push(m[1].length + ':' + m[2]);
  }
  const count = (re) => (src.match(re) || []).length;
  snapshot[n] = {
    components: comps,
    componentsCount: comps.length,
    onClick: count(/\.onClick\s*\(/g),
    onChange: count(/\.onChange\s*\(/g),
    onSubmit: count(/\.onSubmit\s*\(/g),
    onAppear: count(/\.onAppear\s*\(/g),
    pushPath: count(/pushPath\s*\(/g),
    pop: count(/\.pop\s*\(|popTo|onPop/g),
    lines: src.split('\n').length
  };
}

// ── F. 文案与资源使用面 ──────────────────────────────────────────
let hardCoded = 0, rUsed = 0;
for (const f of etsFiles(ETS)) {
  const src = read(f);
  // 排除换行：不加 \n 的话跨行贪婪匹配，会把注释里的中文也当成硬编码文案（之前就多算了 20 多处）
  hardCoded += (src.match(/'[^'\n]*[\u4e00-\u9fa5][^'\n]*'/g) || []).length;
  rUsed += (src.match(/\$r\s*\(\s*'app\./g) || []).length;
}
console.log(`INFO  页面硬编码中文串 ${hardCoded} 处，$r 资源引用 ${rUsed} 处，string.json 共 ${strings.size} 条`);
if (rUsed === 0) wor('全工程零 $r 资源引用，文案与界面语言不可替换', 'string.json 仅被清单使用，未接入页面');

// ── 基线比对 ──────────────────────────────────────────────────────
if (UPDATE || !existsSync(BASELINE)) {
  mkdirSync(dirname(BASELINE), { recursive: true });
  writeFileSync(BASELINE, JSON.stringify({ generatedAt: new Date().toISOString(), pages: snapshot }, null, 2) + '\n');
  ok('已写入结构基线 ' + rel(BASELINE) + `（${Object.keys(snapshot).length} 页）`);
} else {
  const base = json(BASELINE).pages;
  let driftBad = 0, driftWarn = 0;
  for (const n of Object.keys(snapshot)) {
    const b = base[n], c = snapshot[n];
    if (!b) { wor('基线里没有这个页面（新增页需更新基线）', n); driftWarn++; continue; }
    for (const key of ['onClick', 'onChange', 'onSubmit', 'onAppear', 'pushPath']) {
      if (c[key] < b[key]) { bad(`${n} 交互点减少：${key} ${b[key]} → ${c[key]}`, '可能静默删了交互'); driftBad++; }
      else if (c[key] > b[key]) { wor(`${n} 交互点增加：${key} ${b[key]} → ${c[key]}`, '确认是有意新增'); driftWarn++; }
    }
    if (c.componentsCount < b.componentsCount * 0.8) {
      bad(`${n} 组件数明显减少：${b.componentsCount} → ${c.componentsCount}`, '可能误删结构块'); driftBad++;
    }
    const bSet = b.components.join(','), cSet = c.components.join(',');
    if (bSet !== cSet) { wor(`${n} 组件序列变动`, '结构指纹不一致，用 --update-baseline 确认'); driftWarn++; }
  }
  for (const n of Object.keys(base)) if (!snapshot[n]) { bad('基线页面已消失', n + '.ets'); driftBad++; }
  if (!driftBad) ok(`结构快照比对通过（${Object.keys(snapshot).length} 页，${driftWarn} 处需确认的变动）`);
}

console.log(`\n${fail} FAIL · ${warn} WARN`);
process.exit(fail ? 1 : 0);
