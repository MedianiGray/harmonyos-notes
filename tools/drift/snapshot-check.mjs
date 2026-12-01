// 快照漂移守门：project/ 是守门工具（extract/lint/audit）读的"世界"，
// 它一旦落后于真源，所有 PASS 都只是在夸旧代码。这个脚本只干一件事：逐文件比 sha256。
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, '..', '..');
const SNAP = process.env.SNAP || join(SITE, 'project');
const LIVE = process.env.LIVE || join(SITE, '..', 'hvigor-project');

// 只比"源码与配置"，不比构建产物（产物另有清单与 artifact 目录管）
const ROOTS = ['entry/src', 'libcommon/src', 'libcommon/Index.ets', 'AppScope', 'entry/src/main/module.json5'];
const TOP_FILES = ['build-profile.json5', 'oh-package.json5', 'hvigorfile.ts', 'build.sh', 'libcommon/Index.ets'];
const SKIP = new Set(['build', 'oh_modules', 'node_modules', '.toolchain']);

const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');

function walk(rel, out) {
  const abs = join(LIVE, rel);
  if (!existsSync(abs)) return;
  const st = statSync(abs);
  if (st.isFile()) { out.push(rel); return; }
  if (st.isDirectory() && SKIP.has(abs.split('/').pop())) return;
  for (const name of readdirSync(abs)) {
    if (SKIP.has(name)) continue;
    walk(join(rel, name), out);
  }
}

const liveFiles = [];
for (const r of ROOTS) walk(r, liveFiles);
for (const f of TOP_FILES) if (existsSync(join(LIVE, f)) && !liveFiles.includes(f)) liveFiles.push(f);

let pass = 0, fail = 0;
const same = (name, cond, detail) => {
  if (cond) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (detail ? '  ' + detail : '')); }
};

const missing = [];
const differ = [];
for (const rel of liveFiles) {
  const sp = join(SNAP, rel);
  if (!existsSync(sp)) { missing.push(rel); continue; }
  if (sha(join(LIVE, rel)) !== sha(sp)) differ.push(rel);
}

// 反向：快照里有、真源没有的文件（真源删了但快照留着，会让守门查不存在的代码）
const snapOnly = [];
for (const rel of liveFiles) { /* 用真源清单做基准，反向单独扫 */ }
const snapExtra = [];
(function scanSnap(rel) {
  const abs = join(SNAP, rel);
  if (!existsSync(abs)) return;
  const st = statSync(abs);
  if (st.isFile()) { if (!existsSync(join(LIVE, rel))) snapExtra.push(rel); return; }
  for (const name of readdirSync(abs)) scanSnap(join(rel, name));
})('entry/src');

same('快照无缺失文件', missing.length === 0, missing.slice(0, 5).join(', '));
same('快照无内容漂移', differ.length === 0, differ.slice(0, 5).join(', '));
same('快照无多余文件', snapExtra.length === 0, snapExtra.slice(0, 5).join(', '));
same('比对规模非空', liveFiles.length > 20, 'live=' + liveFiles.length);

console.log(`\n${pass} PASS · ${fail} FAIL（比对 ${liveFiles.length} 个文件）`);
if (differ.length) console.log('漂移：' + differ.join('\n      '));
if (missing.length) console.log('缺失：' + missing.join(', '));
if (snapExtra.length) console.log('多余：' + snapExtra.join(', '));
process.exit(fail ? 1 : 0);
