// i18n lint 自测：注入四种真实漏翻事故，确认每条都被拦。
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SNAP = join(HERE, '..', '..', 'project');
const LINT = join(HERE, 'lint.mjs');

let pass = 0, fail = 0;
const check = (n, c, d = '') => {
  if (c) { pass++; console.log('PASS  ' + n); } else { fail++; console.log('FAIL  ' + n + (d ? '  → ' + d : '')); }
};

const prep = () => {
  const dir = mkdtempSync(join(tmpdir(), 'i18n-'));
  cpSync(SNAP, dir, { recursive: true });
  const R = join(dir, 'entry', 'src', 'main', 'resources');
  return {
    dir, R,
    json: (l) => JSON.parse(readFileSync(join(R, l, 'element', 'string.json'), 'utf8')),
    save: (l, d) => writeFileSync(join(R, l, 'element', 'string.json'), JSON.stringify(d, null, 2)),
    run: () => {
      const r = spawnSync(process.execPath, [LINT], { encoding: 'utf8', env: { ...process.env, PROJECT_ROOT: dir } });
      return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
    },
    clean: () => rmSync(dir, { recursive: true, force: true })
  };
};

{ const t = prep(); const r = t.run(); check('干净副本 0 FAIL', r.code === 0, '退出码 ' + r.code); t.clean(); }

// 1) en_US 少一条
{ const t = prep(); const d = t.json('en_US'); d.string = d.string.filter((s) => s.name !== 'common_back'); t.save('en_US', d);
  const r = t.run(); check('漏翻被抓', r.code === 1 && /en_US 缺少 key/.test(r.out), r.out.split('\n').filter((l) => l.startsWith('FAIL')).join(' | ')); t.clean(); }

// 2) 占位符个数对不上
{ const t = prep(); const d = t.json('en_US'); d.string.find((s) => s.name === 'stats_done').value = '%d lessons done'; t.save('en_US', d);
  const r = t.run(); check('占位符不匹配被抓', r.code === 1 && /占位符不匹配/.test(r.out), r.out.split('\n').filter((l) => l.startsWith('FAIL')).join(' | ')); t.clean(); }

// 3) 代码引用不存在的 key
{ const t = prep(); const p = join(t.dir, 'entry', 'src', 'main', 'ets', 'pages', 'StatsPage.ets');
  writeFileSync(p, readFileSync(p, 'utf8').replace("$r('app.string.stats_section')", "$r('app.string.stats_sections')"));
  const r = t.run(); check('代码引用不存在 key 被抓', r.code === 1 && /引用了不存在的 string key/.test(r.out), r.out.split('\n').filter((l) => l.startsWith('FAIL')).join(' | ')); t.clean(); }

// 4) base 重名
{ const t = prep(); const d = t.json('base'); d.string.push({ name: 'common_back', value: '返回2' }); t.save('base', d);
  const r = t.run(); check('base 重名被抓', r.code === 1 && /重名/.test(r.out), r.out.split('\n').filter((l) => l.startsWith('FAIL')).join(' | ')); t.clean(); }

console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
