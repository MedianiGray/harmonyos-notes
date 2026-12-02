// 反证：宽度账守门必须能红。造几个假页面，超宽的必须 FAIL，可横滑的必须跳过。
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOL = join(HERE, 'width-budget.mjs');

const root = mkdtempSync(join(tmpdir(), 'width-neg-'));
const pages = join(root, 'entry', 'src', 'main', 'ets', 'pages');
mkdirSync(pages, { recursive: true });
const resDir = join(root, 'entry', 'src', 'main', 'resources', 'base', 'element');
mkdirSync(resDir, { recursive: true });
writeFileSync(join(resDir, 'string.json'), JSON.stringify({
  string: [
    { name: 'btn_account', value: '账号' },
    { name: 'btn_reminder', value: '提醒' },
    { name: 'btn_devices', value: '设备' },
    { name: 'btn_cloud', value: '云' },
    { name: 'btn_stats', value: '统计' },
    { name: 'btn_sync', value: '同步' }
  ]
}));

let pass = 0, fail = 0;
const check = (n, c, d = '') => { if (c) { pass++; console.log('PASS  ' + n) } else { fail++; console.log('FAIL  ' + n + (d ? '  → ' + d : '')) } };

const page = (inner) => `@Component
export struct FakePage {
  build() {
    Column() {
${inner}
    }
  }
}
`;

const run = () => spawnSync(process.execPath, [TOOL], { encoding: 'utf8', env: { ...process.env, ROOT: root } });
const countFail = (o) => (o.match(/^FAIL  /gm) || []).length;

// 1) 六个两字按钮并排（space 8）→ 必须 FAIL：328 可用宽放不下
writeFileSync(join(pages, 'Fake.ets'), page(`      Row({ space: 8 }) {
        Button($r('app.string.btn_account')).height(44)
        Button($r('app.string.btn_reminder')).height(44)
        Button($r('app.string.btn_devices')).height(44)
        Button($r('app.string.btn_cloud')).height(44)
        Button($r('app.string.btn_stats')).height(44)
        Button($r('app.string.btn_sync')).height(44)
      }`));
const r1 = run();
check('六按钮并排判 FAIL', countFail(r1.stdout) === 1 && r1.status !== 0, `fails=${countFail(r1.stdout)} status=${r1.status}`);

// 2) 同样的排布塞进 Scroll → 允许，但要标 SKIP
writeFileSync(join(pages, 'Fake.ets'), page(`      Scroll() {
        Row({ space: 8 }) {
          Button($r('app.string.btn_account')).height(44)
          Button($r('app.string.btn_reminder')).height(44)
          Button($r('app.string.btn_devices')).height(44)
          Button($r('app.string.btn_cloud')).height(44)
          Button($r('app.string.btn_stats')).height(44)
          Button($r('app.string.btn_sync')).height(44)
        }
      }`));
const r2 = run();
check('可横滑则不计 FAIL', countFail(r2.stdout) === 0 && /SKIP/.test(r2.stdout) && r2.status === 0, `status=${r2.status}`);

// 3) 两个短按钮 → 通过
writeFileSync(join(pages, 'Fake.ets'), page(`      Row({ space: 8 }) {
        Button($r('app.string.btn_cloud')).height(44)
        Button($r('app.string.btn_sync')).height(44)
      }`));
const r3 = run();
check('两个短按钮通过', countFail(r3.stdout) === 0 && r3.status === 0);

// 4) 字号变大 → 估宽跟着变大（14 号字放得下，18 号放不下）
writeFileSync(join(pages, 'Fake.ets'), page(`      Row({ space: 8 }) {
        Button($r('app.string.btn_account')).height(44).fontSize(18)
        Button($r('app.string.btn_reminder')).height(44).fontSize(18)
        Button($r('app.string.btn_devices')).height(44).fontSize(18)
        Button($r('app.string.btn_cloud')).height(44).fontSize(18)
        Button($r('app.string.btn_stats')).height(44).fontSize(18)
        Button($r('app.string.btn_sync')).height(44).fontSize(18)
      }`));
const r4 = run();
check('大字号并排判 FAIL', countFail(r4.stdout) === 1, `fails=${countFail(r4.stdout)}`);

rmSync(root, { recursive: true, force: true });
console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
