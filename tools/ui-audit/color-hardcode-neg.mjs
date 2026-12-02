// 反证：颜色守门必须能红。造三份坏样本，每条都要 FAIL；再造一份好的，必须绿。
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOL = join(HERE, 'color-hardcode.mjs');
const dir = mkdtempSync(join(tmpdir(), 'color-neg-'));
const PAGES = join(dir, 'pages');
const RES = join(dir, 'res');
mkdirSync(PAGES, { recursive: true });
mkdirSync(join(RES, 'base', 'element'), { recursive: true });
mkdirSync(join(RES, 'dark', 'element'), { recursive: true });

const writeColors = (light, dark) => {
  writeFileSync(join(RES, 'base', 'element', 'color.json'),
    JSON.stringify({ color: light.map((n) => ({ name: n, value: '#FFFFFF' })) }));
  writeFileSync(join(RES, 'dark', 'element', 'color.json'),
    JSON.stringify({ color: dark.map((n) => ({ name: n, value: '#000000' })) }));
};
const page = (body) => `@Component
export struct Fake {
  build() {
    Column() {
${body}
    }
  }
}
`;

let pass = 0, fail = 0;
const check = (n, c, d = '') => { if (c) { pass++; console.log('PASS  ' + n); } else { fail++; console.log('FAIL  ' + n + (d ? '  → ' + d : '')); } };
const run = () => spawnSync(process.execPath, [TOOL], {
  encoding: 'utf8', env: { ...process.env, PAGES, RES }
});

// 1) 干净的页面 + 两套色板齐全 → 必须绿
writeColors(['text_primary', 'card_bg'], ['text_primary', 'card_bg']);
writeFileSync(join(PAGES, 'Good.ets'), page(`      Text('hi').fontColor($r('app.color.text_primary'))`));
let r = run();
check('干净样本通过', r.status === 0 && /0 FAIL/.test(r.stdout), r.stdout.trim().split('\n').pop());

// 2) 页面里出现颜色字面量 → 必须红
writeFileSync(join(PAGES, 'Bad.ets'), page(`      Text('hi').fontColor('#6B7280')`));
r = run();
check('字面量判 FAIL', r.status !== 0 && /颜色字面量/.test(r.stdout), r.stdout.trim().split('\n').filter((l) => /FAIL/.test(l)).join(' | '));

// 3) 引用色板里没有的色名 → 必须红
writeFileSync(join(PAGES, 'Bad.ets'), page(`      Text('hi').fontColor($r('app.color.ghost_color'))`));
r = run();
check('引用不存在的色名判 FAIL', r.status !== 0 && /不存在的色名/.test(r.stdout), r.stdout.trim().split('\n').filter((l) => /FAIL/.test(l)).join(' | '));

// 4) 深色色板缺一个名字 → 必须红（否则那处在深色下静默回退）
writeFileSync(join(PAGES, 'Bad.ets'), page(`      Text('hi').fontColor($r('app.color.text_primary'))`));
writeColors(['text_primary', 'card_bg'], ['text_primary']);
r = run();
check('深色缺色名判 FAIL', r.status !== 0 && /两套色板不一致/.test(r.stdout), r.stdout.trim().split('\n').filter((l) => /FAIL/.test(l)).join(' | '));

// 5) 缺 dark/color.json → 必须红
writeColors(['text_primary'], ['text_primary']);
rmSync(join(RES, 'dark', 'element', 'color.json'));
r = run();
check('缺深色色板文件判 FAIL', r.status !== 0 && /深色模式会整片沿用浅色值/.test(r.stdout), r.stdout.trim().split('\n').filter((l) => /FAIL/.test(l)).join(' | '));

rmSync(dir, { recursive: true, force: true });
console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
