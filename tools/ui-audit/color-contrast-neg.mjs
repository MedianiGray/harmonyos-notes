// 反证：守门必须能抓到“颜色改回去”。5 个变体，每个都应 exit 1。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../project');
const GATE = path.resolve(path.dirname(new URL(import.meta.url).pathname), 'color-contrast.mjs');
const REL = 'entry/src/main/resources';

function run(mutate) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-'));
  fs.cpSync(ROOT, tmp, { recursive: true });
  const read = f => JSON.parse(fs.readFileSync(path.join(tmp, REL, f, 'element/color.json')));
  const write = (f, d) => fs.writeFileSync(path.join(tmp, REL, f, 'element/color.json'), JSON.stringify(d));
  const set = (f, name, value, d = read(f)) => {
    const c = d.color.find(x => x.name === name); if (!c) throw new Error('no role ' + name);
    c.value = value; write(f, d); return d;
  };
  mutate({ read, write, set, tmp });
  const r = spawnSync(process.execPath, [GATE], { env: { ...process.env, COLOR_PROJECT: tmp }, encoding: 'utf8' });
  fs.rmSync(tmp, { recursive: true, force: true });
  return r;
}

const cases = [
  ['浅色 faint 退回 #9CA3AF', c => c.set('base', 'text_faint', '#9CA3AF')],
  ['深色 brand 退回 #2A6399（图形 3:1）', c => c.set('dark', 'brand', '#2A6399')],
  ['深色删掉一个角色', c => { const d = c.read('dark'); d.color = d.color.filter(x => x.name !== 'brand_text'); c.write('dark', d); }],
  ['按钮白字改成灰', c => c.set('base', 'text_on_brand', '#8A8A8A')],
  ['分隔线淡到看不见', c => c.set('base', 'divider', '#F8F8F4')],
];

let pass = 0;
for (const [name, fn] of cases) {
  const r = run(fn);
  const ok = r.status === 1 && /FAIL/.test(r.stdout);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  exit=${r.status}`);
  if (ok) pass++; else console.log(r.stdout.trim().split('\n').slice(0, 4).join('\n'));
}
console.log(`color-contrast-neg: ${pass}/${cases.length} PASS`);
process.exit(pass === cases.length ? 0 : 1);
