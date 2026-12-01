// 卡片链路运行级测试：用 ArkData / FormKit 替身把「首次加载、节流、坏数据、除零、刷新失败、去重」跑成闭环。
// EntryFormAbility 是真源码，只把三个 Kit 换成替身，行为必须与真机一致。
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CHAT = join(HERE, '..', '..', '..');
const SRC = join(CHAT, 'hvigor-project');
const ABILITY = join(SRC, 'entry', 'src', 'main', 'ets', 'entryformability', 'EntryFormAbility.ets');
const LOGIC = join(SRC, 'libcommon', 'src', 'main', 'ets', 'logic', 'WidgetLogic.ets');
const STORE_SRC = join(SRC, 'libcommon', 'src', 'main', 'ets', 'common', 'Store.ets');
const SDK = process.env.SDK || join(SRC, '.toolchain', 'sdk', '26.0.0', 'ets');
const TSC = join(SDK, 'build-tools', 'ets-loader', 'node_modules', 'typescript', 'bin', 'tsc');

const out = mkdtempSync(join(tmpdir(), 'widget-mock-'));
writeFileSync(join(out, 'tsconfig.json'), JSON.stringify({
  compilerOptions: {
    target: 'ES2021', module: 'commonjs', moduleResolution: 'node', strict: true,
    skipLibCheck: true, esModuleInterop: true, outDir: out,
    paths: {
      '@kit.ArkData': [join(HERE, 'mock-arkdata.ts')],
      '@kit.AbilityKit': [join(HERE, 'mock-ability.ts')],
      '@kit.FormKit': [join(HERE, 'mock-formkit.ts')],
      'libcommon': [LOGIC]
    }
  },
  include: [ABILITY, LOGIC, STORE_SRC, join(HERE, 'mock-arkdata.ts'), join(HERE, 'mock-ability.ts'), join(HERE, 'mock-formkit.ts')]
}));

const built = spawnSync(process.execPath, [TSC, '-p', join(out, 'tsconfig.json')], { encoding: 'utf8' });
if (built.status !== 0) {
  console.error(built.stdout, built.stderr);
  process.exit(4);
}

const all = [];
const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) all.push(p); } };
walk(out);

// 裸模块名桥接：把 'libcommon' 指向编译出的 WidgetLogic.js
const find = (n) => all.find((p) => p.endsWith('/' + n));
for (const [name, target] of [['libcommon', find('WidgetLogic.js')], ['@kit.FormKit', find('mock-formkit.js')], ['@kit.ArkData', find('mock-arkdata.js')]]) {
  const dir = join(out, 'node_modules', name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, main: target }));
}

const ark = await import(pathToFileURL(find('mock-arkdata.js')).href);
const form = await import(pathToFileURL(find('mock-formkit.js')).href);
const AbsMod = await import(pathToFileURL(find('EntryFormAbility.js')).href);
// tsc 输出 exports.default，Node ESM 互操作会把整个 exports 挂在 default 上，两跳都可能
let Ability = AbsMod.default ?? AbsMod;
if (Ability && Ability.default) Ability = Ability.default;
const logic = await import(pathToFileURL(find('WidgetLogic.js')).href);
const StoreMod = await import(pathToFileURL(find('Store.js')).href);
const Store = StoreMod.Store ?? StoreMod.default?.Store;

let pass = 0, fail = 0;
const check = (n, c, d = '') => { if (c) { pass++; console.log('PASS  ' + n); } else { fail++; console.log('FAIL  ' + n + (d ? '  → ' + d : '')); } };
const eq = (n, got, want) => check(n, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

const newAbility = () => new Ability();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 1) 纯逻辑：节流判断边界
eq('shouldRefresh 从未刷新', logic.shouldRefresh(0, 1000, 60000), true);
eq('shouldRefresh 间隔不足', logic.shouldRefresh(1000, 2000, 60000), false);
eq('shouldRefresh 恰好到点', logic.shouldRefresh(1000, 61000, 60000), true);
eq('shouldRefresh 不限频', logic.shouldRefresh(1000, 1001, 0), true);
eq('shouldRefresh 时钟回拨', logic.shouldRefresh(61000, 1000, 60000), true);

// 2) 坏数据：四种脏输入都降级为空数组
eq('坏 JSON', logic.parseDoneIds('{oops'), []);
eq('非数组', logic.parseDoneIds('{"a":1}'), []);
eq('空串', logic.parseDoneIds(''), []);
eq('混入非数字', logic.parseDoneIds('[1,"x",2,null,3]'), [1, 2, 3]);

// 3) 除零：total=0 不产生 NaN
eq('total=0 快照', logic.formSnapshot(3, 0), { doneText: '0 / 0', percent: 0 });
eq('超额完成截断', logic.formSnapshot(9, 4), { doneText: '4 / 4', percent: 100 });

// 4) 首次加载：从设备盘读进度
ark.resetDisk();
form.resetForm();
let a = newAbility();
const p = await ark.preferences.getPreferences({}, { name: 'studyStore' });
await p.put('doneIds', JSON.stringify([1, 3]));
const first = a.buildData();
eq('onAddForm 数据', first.data, { doneText: '2 / 4', percent: 50 });

// 5) 节流：60 秒窗口内连点 5 次只发 1 次
a.onFormEvent('form-1', 'message:refresh');
await sleep(10);
const after1 = form.updateTimes();
const t0 = a.readLastRefresh();
a.onFormEvent('form-1', 'message:refresh');
a.onFormEvent('form-1', 'message:refresh');
a.onFormEvent('form-1', 'message:refresh');
a.onFormEvent('form-1', 'message:refresh');
await sleep(20);
check('节流：首次放行', after1 === 1, 'updateTimes=' + after1);
check('节流：后续 4 次被拦', form.updateTimes() === 1, 'updateTimes=' + form.updateTimes());
check('节流命中不更新时间戳（窗口不被续命）', a.readLastRefresh() === t0, `${t0} vs ${a.readLastRefresh()}`);

// 6) 无关消息不触发刷新
form.resetForm();
a.onFormEvent('form-1', 'message:open');
await sleep(10);
check('无关消息不刷新', form.updateTimes() === 0, 'updateTimes=' + form.updateTimes());

// 7) 刷新失败：updateForm 拒绝不抛崩，且不重复写时间戳
ark.resetDisk();
form.resetForm();
a = newAbility();
form.setUpdateFail(new Error('form not found'));
a.onFormEvent('form-1', 'message:refresh');
await sleep(20);
eq('失败时无成功计数', form.updateTimes(), 0);
check('失败后仍记录时间戳（防抖继续生效）', a.readLastRefresh() > 0);

// 8) 重开 ability：节流状态持久化在设备盘
ark.resetDisk();
form.resetForm();
const b = newAbility();
const c = newAbility();
b.onFormEvent('form-2', 'message:refresh');
await sleep(10);
c.onFormEvent('form-2', 'message:refresh');
await sleep(10);
check('跨实例节流共享（存在盘上）', form.updateTimes() === 1, 'updateTimes=' + form.updateTimes());

// 9) 总数可配置：主应用写入 10 后，卡片分母跟着变
ark.resetDisk();
form.resetForm();
const q = await ark.preferences.getPreferences({}, { name: 'studyStore' });
await q.put('doneIds', JSON.stringify([1, 2, 3, 4, 5, 6, 7]));
await q.put('totalLessons', '10');
const d = newAbility().buildData();
eq('可配置总数', d.data, { doneText: '7 / 10', percent: 70 });

// 10) 跨类契约：Store.saveTotal 写的 key 必须正是卡片读的那个
ark.resetDisk();
const st = new Store();
await st.init({});
await st.saveDoneIds([1, 2]);
await st.saveTotal(12);
const e = newAbility().buildData();
eq('Store→卡片 分母契约', e.data, { doneText: '2 / 12', percent: 17 });

console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
