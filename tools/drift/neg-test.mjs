// 反证：守门自己必须能被抓坏。往临时副本里注入三种漂移，每一种都要 FAIL。
import { cpSync, mkdtempSync, rmSync, writeFileSync, unlinkSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, '..', '..');
const LIVE = join(SITE, '..', 'hvigor-project');
const CHECK = join(HERE, 'snapshot-check.mjs');

function run(snap) {
  const r = spawnSync(process.execPath, [CHECK], { encoding: 'utf8', env: { ...process.env, SNAP: snap, LIVE } });
  return { code: r.status, out: r.stdout };
}

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (extra ? '  ' + extra : '')); }
};

// 0) 基线：干净副本必须全绿，否则后面三条没意义
let tmp = mkdtempSync(join(tmpdir(), 'drift-'));
cpSync(join(SITE, 'project'), tmp, { recursive: true });
let r = run(tmp);
ok('干净副本通过', r.code === 0, r.out.split('\n').filter((x) => x.startsWith('FAIL')).join('; '));

// 1) 内容漂移：改一个字符
const victim = join(tmp, 'entry', 'src', 'main', 'ets', 'pages', 'LoginPage.ets');
const orig = require_read(victim);
writeFileSync(victim, orig.replace('登录', '登陆'));
r = run(tmp);
ok('内容漂移被抓', r.code === 1, '');
ok('漂移行点名到文件', r.out.includes('LoginPage.ets'), '');

// 2) 缺文件：删掉一个真源有的文件
const gone = join(tmp, 'libcommon', 'src', 'main', 'ets', 'logic', 'OfflineLogic.ets');
renameSync(gone, gone + '.bak');
r = run(tmp);
ok('缺失文件被抓', r.code === 1, '');
ok('缺失行点名到文件', r.out.includes('OfflineLogic.ets'), '');

// 3) 多余文件：快照里有、真源没有
writeFileSync(join(tmp, 'entry', 'src', 'main', 'ets', 'pages', 'GhostPage.ets'), '// ghost\n');
r = run(tmp);
ok('多余文件被抓', r.code === 1, '');
ok('多余行点名到文件', r.out.includes('GhostPage.ets'), '');

rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);

function require_read(f) {
  return spawnSync(process.execPath, ['-e', `process.stdout.write(require('fs').readFileSync(${JSON.stringify(f)},'utf8'))`], { encoding: 'utf8' }).stdout;
}
