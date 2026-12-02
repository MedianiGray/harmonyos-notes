// 反证：可点区守门必须能红。塞一个 30 px 的假页面进去，它要是还绿，这条守门就是装饰。
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOL = join(HERE, 'target-size.mjs');
const dir = mkdtempSync(join(tmpdir(), 'target-neg-'));

let pass = 0, fail = 0;
const check = (n, c, d = '') => {
  if (c) { pass++; console.log('PASS  ' + n); } else { fail++; console.log('FAIL  ' + n + (d ? '  → ' + d : '')); }
};

const page = (h) => `@Component
export struct FakePage {
  build() {
    Column() {
      Button($r('app.string.common_retry'))
        .height(${h})
        .width('100%')
    }
  }
}
`;

const run = (dirPath, extraEnv = {}) => spawnSync(process.execPath, [TOOL], {
  encoding: 'utf8',
  env: { ...process.env, PAGES: dirPath, ...extraEnv }
});

// 1) 30 px：必须 FAIL 且退出码非零
writeFileSync(join(dir, 'Fake.ets'), page(30));
const r30 = run(dir);
check('30px 被判 FAIL', (r30.stdout.match(/^FAIL  /gm) || []).length === 1 && r30.status !== 0, `status=${r30.status}`);

// 2) 43 px（差 1 px）：仍要 FAIL，不能"差不多就算了"
writeFileSync(join(dir, 'Fake.ets'), page(43));
const r43 = run(dir);
check('43px 仍 FAIL', r43.status !== 0, `status=${r43.status}`);

// 3) 44 px：恰好达标，必须通过
writeFileSync(join(dir, 'Fake.ets'), page(44));
const r44 = run(dir);
check('44px 通过', r44.status === 0 && (r44.stdout.match(/^FAIL  /gm) || []).length === 0, `status=${r44.status}`);

// 4) 没写高度：不判死，但要留 WARN 让人看一眼
mkdirSync(join(dir, 'sub'), { recursive: true });
writeFileSync(join(dir, 'Fake.ets'), `@Component
export struct FakePage {
  build() {
    Column() {
      Button($r('app.string.common_retry'))
    }
  }
}
`);
const rn = run(dir);
check('未指定高度报 WARN', /WARN/.test(rn.stdout) && rn.status === 0, `status=${rn.status}`);

// 5) 一行里多个按钮：都要各自被检查到
writeFileSync(join(dir, 'Fake.ets'), `@Component
export struct FakePage {
  build() {
    Row() {
      Button($r('app.string.common_retry'))
        .height(30)
      Button($r('app.string.common_retry'))
        .height(30)
      Button($r('app.string.common_retry'))
        .height(44)
    }
  }
}
`);
const r3 = run(dir);
const fails = (r3.stdout.match(/^FAIL  /gm) || []).length;
check('同行三按钮抓到两个过小的', fails === 2, `fails=${fails}`);

rmSync(dir, { recursive: true, force: true });
console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
