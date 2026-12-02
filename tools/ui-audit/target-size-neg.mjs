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

// 6) 挂 onClick 的 Text 只有 24 高 → 必须红。可点元素不止 Button 一类。
writeFileSync(join(dir, 'Fake.ets'), `@Component
export struct FakePage {
  @State m: string = 'a'
  build() {
    Row({ space: 8 }) {
      Text('登录')
        .fontSize(12)
        .padding({ left: 12, right: 12, top: 6, bottom: 6 })
        .onClick(() => { this.m = 'a' })
    }
  }
}
`);
const r6 = run(dir);
check('可点 Text 不到 44 判 FAIL', (r6.stdout.match(/^FAIL  /gm) || []).length === 1 && r6.status !== 0, `status=${r6.status}`);

// 7) 同样一个 chip，拉到 44 → 通过
writeFileSync(join(dir, 'Fake.ets'), `@Component
export struct FakePage {
  @State m: string = 'a'
  build() {
    Row({ space: 8 }) {
      Text('登录')
        .fontSize(12)
        .height(44)
        .textAlign(TextAlign.Center)
        .padding({ left: 12, right: 12 })
        .onClick(() => { this.m = 'a' })
    }
  }
}
`);
const r7 = run(dir);
check('可点 Text 拉到 44 通过', r7.status === 0 && (r7.stdout.match(/^FAIL  /gm) || []).length === 0, `status=${r7.status}`);

// 8) 列表项结构：onClick 在外层 Row 上，内层小字 Text 不能被误判成"可点元素"
writeFileSync(join(dir, 'Fake.ets'), `@Component
export struct FakePage {
  build() {
    Column() {
      Row() {
        Text('标题').fontSize(16).layoutWeight(1)
        Text('›').fontSize(22)
      }
      .width('100%')
      .padding(14)
      .onClick(() => {})
    }
  }
}
`);
const r8 = run(dir);
check('外层 onClick 不误判内层 Text', r8.status === 0, r8.stdout.split('\n').filter((l) => /FAIL/.test(l)).join(' | '));

rmSync(dir, { recursive: true, force: true });
console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
