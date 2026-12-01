// 纸面稿工具的反证：改一个按钮英文到超长必须报警，改导航栏标题不该误报。
import { cpSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const LIVE = join(HERE, '..', '..', '..', 'hvigor-project');

function sandbox() {
  const tmp = mkdtempSync(join(tmpdir(), 'uitext-'));
  cpSync(join(LIVE, 'entry', 'src'), join(tmp, 'entry', 'src'), { recursive: true });
  return tmp;
}
function run(tmp) {
  const r = spawnSync(process.execPath, [join(HERE, 'render.mjs')], {
    encoding: 'utf8',
    env: { ...process.env, PROJECT_ROOT: tmp, OUT: join(tmp, 'out.md') },
  });
  const m = /超 300 的 (\d+) 处/.exec(r.stdout);
  return { code: r.status, warn: m ? Number(m[1]) : -1, out: r.stdout, md: r.stdout };
}
function setEn(tmp, key, value) {
  const p = join(tmp, 'entry', 'src', 'main', 'resources', 'en_US', 'element', 'string.json');
  const j = JSON.parse(readFileSync(p, 'utf8'));
  const it = j.string.find((x) => x.name === key);
  if (it) it.value = value;
  writeFileSync(p, JSON.stringify(j, null, 2));
}

let pass = 0, fail = 0;
const ok = (n, c, e) => { if (c) { pass++; console.log('PASS  ' + n); } else { fail++; console.log('FAIL  ' + n + (e ? '  ' + e : '')); } };

// 1) 基线：不该有任何预警
let tmp = sandbox();
let r = run(tmp);
ok('基线与真源一致且零预警', r.code === 0 && r.warn === 0, 'warn=' + r.warn);

// 2) 把按钮英文拉长到 40 字符：必须报，且点名该控件
setEn(tmp, 'sess_btn_delete', 'Delete this account permanently and irreversibly now');
r = run(tmp);
ok('超长按钮被预警', r.warn >= 1, 'warn=' + r.warn);
ok('预警点名到控件', r.md.includes('sess_btn_delete') && r.md.includes('⚠️'), '');

// 3) 导航栏标题拉长：不该误报（标题宽度是整屏）
setEn(tmp, 'login_title', 'Account management console for the whole team');
r = run(tmp);
ok('导航栏长标题不误报', r.warn === 1, 'warn=' + r.warn);

// 4) 删掉一个资源：跳过而不是崩
const p = join(tmp, 'entry', 'src', 'main', 'resources', 'base', 'element', 'string.json');
const j = JSON.parse(readFileSync(p, 'utf8'));
j.string = j.string.filter((x) => x.name !== 'sess_btn_delete');
writeFileSync(p, JSON.stringify(j, null, 2));
r = run(tmp);
ok('缺资源时只跳过不崩', r.code === 0, 'code=' + r.code);

rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
