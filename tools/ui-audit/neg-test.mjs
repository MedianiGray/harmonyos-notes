// 守门器自测：往工程副本里注入五种真实事故，逐条验证 audit 能报 FAIL。
// 全部跑在临时副本上，绝不改真实工程。
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SNAP = join(HERE, '..', '..', 'project');
const AUDIT = join(HERE, 'audit.mjs');

let pass = 0, fail = 0;
const check = (name, cond, detail = '') => {
  if (cond) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (detail ? '  → ' + detail : '')); }
};

const prep = () => {
  const dir = mkdtempSync(join(tmpdir(), 'ui-audit-'));
  cpSync(SNAP, dir, { recursive: true });
  const P = join(dir, 'entry', 'src', 'main');
  return {
    dir,
    P,
    edit: (rel, fn) => {
      const p = join(P, rel);
      writeFileSync(p, fn(readFileSync(p, 'utf8')));
    },
    run: () => {
      const r = spawnSync(process.execPath, [AUDIT], {
        encoding: 'utf8',
        env: { ...process.env, PROJECT_ROOT: dir }
      });
      return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
    },
    clean: () => rmSync(dir, { recursive: true, force: true })
  };
};

// 0) 干净副本：必须 0 FAIL
{
  const t = prep();
  const r = t.run();
  check('干净副本 0 FAIL', r.code === 0, '退出码 ' + r.code);
  t.clean();
}

// 1) pushPath 目标拼错：运行时白屏
{
  const t = prep();
  t.edit('ets/pages/Index.ets', (s) => s.replace("name: 'reminder'", "name: 'reminders'"));
  const r = t.run();
  check('拼错 pushPath 目标被抓', r.code === 1 && /pushPath 目标未注册/.test(r.out), r.out.split('\n').filter((l) => l.startsWith('FAIL')).join(' | '));
  t.clean();
}

// 2) PageMap 少一个分支：页面成孤儿
{
  const t = prep();
  t.edit('ets/pages/Index.ets', (s) => s.replace(/else if \(name === 'sessions'\)[\s\S]*?\}\n\s{2}\}/, '}'));
  const r = t.run();
  check('删注册分支→孤儿页面被抓', r.code === 1 && /孤儿/.test(r.out), r.out.split('\n').filter((l) => l.startsWith('FAIL')).join(' | '));
  t.clean();
}

// 3) 删掉一个 onClick：交互静默消失
{
  const t = prep();
  t.edit('ets/pages/SessionsPage.ets', (s) => s.replace('.onClick(', '.onFoo('));
  const r = t.run();
  check('交互点减少被抓', r.code === 1 && /交互点减少/.test(r.out), r.out.split('\n').filter((l) => l.startsWith('FAIL')).join(' | '));
  t.clean();
}

// 4) 清单引用不存在的字符串
{
  const t = prep();
  t.edit('module.json5', (s) => s.replace('$string:EntryAbility_label', '$string:EntryAbility_label_v2'));
  const r = t.run();
  check('清单引用缺失被抓', r.code === 1 && /清单引用缺失/.test(r.out), r.out.split('\n').filter((l) => l.startsWith('FAIL')).join(' | '));
  t.clean();
}

// 5) 入口 srcEntry 路径写错
{
  const t = prep();
  t.edit('module.json5', (s) => s.replace('./ets/entryability/EntryAbility.ets', './ets/EntryAbility.ets'));
  const r = t.run();
  check('入口路径错被抓', r.code === 1 && /入口文件不存在/.test(r.out), r.out.split('\n').filter((l) => l.startsWith('FAIL')).join(' | '));
  t.clean();
}

console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
