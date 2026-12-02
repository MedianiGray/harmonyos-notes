// 多设备进度合并的运行级测试：正常、409 冲突再合并、等价不重推、401 续签、baseRev 不撒谎。
// 编译真实 CloudClient.ets + ProgressMerge.ets，只替换 @kit.NetworkKit。
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CHAT = join(HERE, '..', '..', '..');
const CLIENT = join(CHAT, 'hvigor-project', 'libcommon', 'src', 'main', 'ets', 'common', 'CloudClient.ets');
const MERGE = join(CHAT, 'hvigor-project', 'libcommon', 'src', 'main', 'ets', 'logic', 'ProgressMerge.ets');
const SDK = process.env.SDK || join(CHAT, 'hvigor-project', '.toolchain', 'sdk', '26.0.0', 'ets');
const TSC = join(SDK, 'build-tools', 'ets-loader', 'node_modules', 'typescript', 'bin', 'tsc');

const out = mkdtempSync(join(tmpdir(), 'merge-unit-'));
writeFileSync(join(out, 'tsconfig.json'), JSON.stringify({
  compilerOptions: {
    target: 'ES2021', module: 'commonjs', moduleResolution: 'node', strict: true,
    skipLibCheck: true, esModuleInterop: true, outDir: out,
    paths: {
      '@kit.NetworkKit': [join(HERE, 'mock-http.ts')],
      '@kit.BasicServicesKit': [join(HERE, 'mock-basicservices.ts')]
    }
  },
  include: [CLIENT, MERGE, join(HERE, 'mock-http.ts'), join(HERE, 'mock-basicservices.ts')]
}));

const built = spawnSync(process.execPath, [TSC, '-p', join(out, 'tsconfig.json')], { encoding: 'utf8' });
if (built.status !== 0) { console.error(built.stdout, built.stderr); process.exit(4); }

const nm = join(out, 'node_modules', '@kit.NetworkKit');
mkdirSync(nm, { recursive: true });
mkdirSync(join(out, 'node_modules', '@kit.BasicServicesKit'), { recursive: true });
writeFileSync(join(out, 'node_modules', '@kit.BasicServicesKit', 'package.json'), JSON.stringify({
  name: '@kit.BasicServicesKit',
  main: join(out, 'verify-src', 'tools', 'mock', 'mock-basicservices.js')
}));
writeFileSync(join(nm, 'package.json'), JSON.stringify({ name: '@kit.NetworkKit', main: join(out, 'verify-src', 'tools', 'mock', 'mock-http.js') }));

const mock = await import(pathToFileURL(join(out, 'verify-src', 'tools', 'mock', 'mock-http.js')).href);
const client = await import(pathToFileURL(join(out, 'hvigor-project', 'libcommon', 'src', 'main', 'ets', 'common', 'CloudClient.js')).href);
const merge = await import(pathToFileURL(join(out, 'hvigor-project', 'libcommon', 'src', 'main', 'ets', 'logic', 'ProgressMerge.js')).href);

let pass = 0, fail = 0;
const check = (n, c, d = '') => { if (c) { pass++; console.log('PASS  ' + n); } else { fail++; console.log('FAIL  ' + n + (d ? '  → ' + d : '')); } };
const eq = (n, got, want) => check(n, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

const pair = (tag) => JSON.stringify({ accessToken: 'a-' + tag, refreshToken: 'r-' + tag, expiresAt: Date.now() + 900000, user: 'qzy', role: 'student', sid: 'sid-' + tag });
const resp = (code, body) => Promise.resolve({ responseCode: code, result: body });
const bodies = [];

const login = async () => {
  mock.setHandler((p) => p.includes('/auth/token') ? resp(200, pair('t')) : resp(500, '{}'));
  await client.login('qzy', 'harmony2026');
};

// 1) 正常：GET 拿 rev → 并集 → PUT 带同一个 rev
{
  await login();
  bodies.length = 0;
  let seq = 0;
  mock.setHandler((p, o) => {
    seq += 1;
    if (p.includes('/db/progress') && o.method === 'GET') {
      return resp(200, JSON.stringify({ user: 'qzy', done: [1, 2], rev: 2, updatedAt: 1, total: 4 }));
    }
    if (p.includes('/db/progress')) {
      bodies.push(o.extraData);
      return resp(200, JSON.stringify({ done: [1, 2, 3], rev: 3, updatedAt: 2 }));
    }
    return resp(500, '{}');
  });
  const done = await client.pushProgressMerged([3]);
  eq('正常合并结果', done, [1, 2, 3]);
  check('正常：恰好两次调用', seq === 2, 'seq=' + seq);
  check('body 带 baseRev=2', bodies[0].includes('"baseRev":2'), bodies[0]);
}

// 2) 409 冲突：用服务端快照再合并，只重推一次
{
  bodies.length = 0;
  let seq = 0;
  let putTimes = 0;
  mock.setHandler((p, o) => {
    seq += 1;
    if (p.includes('/db/progress') && o.method === 'GET') {
      return resp(200, JSON.stringify({ user: 'qzy', done: [1, 2], rev: 2, updatedAt: 1, total: 4 }));
    }
    if (p.includes('/db/progress')) {
      putTimes += 1;
      if (putTimes === 1) {
        return resp(409, JSON.stringify({ error: 'conflict', done: [2, 3], rev: 3, updatedAt: 2 }));
      }
      bodies.push('PUT2');
      return resp(200, JSON.stringify({ done: [1, 2, 3], rev: 4, updatedAt: 3 }));
    }
    return resp(500, '{}');
  });
  const done = await client.pushProgressMerged([1]);
  eq('冲突后并集', done, [1, 2, 3]);
  check('冲突：只重推一次', putTimes === 2, 'putTimes=' + putTimes);
}

// 3) 冲突但合并已等价：不写回，直接采纳服务端
{
  let putTimes = 0, seq = 0;
  mock.setHandler((p, o) => {
    seq += 1;
    if (p.includes('/db/progress') && o.method === 'GET') {
      return resp(200, JSON.stringify({ user: 'qzy', done: [1, 2, 3], rev: 2, updatedAt: 1, total: 4 }));
    }
    if (p.includes('/db/progress')) {
      putTimes += 1;
      if (putTimes === 1) return resp(409, JSON.stringify({ error: 'conflict', done: [1, 2, 3], rev: 3, updatedAt: 2 }));
      return resp(200, '{}');
    }
    return resp(500, '{}');
  });
  const done = await client.pushProgressMerged([1]);
  eq('等价时采纳服务端', done, [1, 2, 3]);
  check('等价时不再写回', putTimes === 1, 'putTimes=' + putTimes);
}

// 4) PUT 遇 401：续签一次后成功，不无限递归
{
  let putTimes = 0, getTimes = 0;
  mock.setHandler((p, o) => {
    if (p.includes('/auth/refresh')) return resp(200, pair('b'));
    if (p.includes('/db/progress') && o.method === 'GET') {
      getTimes += 1;
      return resp(200, JSON.stringify({ user: 'qzy', done: [], rev: 8, updatedAt: 4, total: 4 }));
    }
    if (p.includes('/db/progress')) {
      putTimes += 1;
      if (putTimes === 1) return resp(401, '{}');
      return resp(200, JSON.stringify({ done: [5], rev: 9, updatedAt: 4 }));
    }
    return resp(500, '{}');
  });
  const done = await client.pushProgressMerged([5]);
  eq('401 后仍成功', done, [5]);
  check('401：PUT 共两次、GET 一次', putTimes === 2 && getTimes === 1, `put=${putTimes} get=${getTimes}`);
}

// 5) 纯逻辑对照：并集与等价判定
{
  const r = merge.mergeDoneIds([1, 2], [2, 3]);
  eq('并集', r.done, [1, 2, 3]);
  eq('新增来自远端', r.addedFromRemote, 1);
  eq('本地独占', r.keptLocalOnly, 1);
  eq('非法值过滤', merge.mergeDoneIds([1, -1, 1.5, NaN], [2]).done, [1, 2]);
  check('等价判定 true', merge.needsResend([1, 2], [2, 1]) === false);
  check('等价判定 false', merge.needsResend([1, 3], [1, 2]) === true);
}

console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
