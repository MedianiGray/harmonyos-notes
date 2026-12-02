// CloudClient 运行级测试：用 mock http 把成功、401 续签、被吊销、网络错、错密、锁定六条链路跑成闭环。
// 编译的是真实 CloudClient.ets，只替换 @kit.NetworkKit 一个模块，业务代码零改动。
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CHAT = join(HERE, '..', '..', '..');
const CLIENT = join(CHAT, 'hvigor-project', 'libcommon', 'src', 'main', 'ets', 'common', 'CloudClient.ets');
const SDK = process.env.SDK || join(CHAT, 'hvigor-project', '.toolchain', 'sdk', '26.0.0', 'ets');
const TSC = join(SDK, 'build-tools', 'ets-loader', 'node_modules', 'typescript', 'bin', 'tsc');

const out = mkdtempSync(join(tmpdir(), 'mock-unit-'));
const tsconfig = join(out, 'tsconfig.json');
writeFileSync(tsconfig, JSON.stringify({
  compilerOptions: {
    target: 'ES2021',
    module: 'commonjs',
    moduleResolution: 'node',
    strict: true,
    skipLibCheck: true,
    esModuleInterop: true,
    outDir: out,
    baseUrl: out,
    paths: {
      '@kit.NetworkKit': [join(HERE, 'mock-http.ts')],
      '@kit.BasicServicesKit': [join(HERE, 'mock-basicservices.ts')]
    }
  },
  include: [CLIENT, join(HERE, 'mock-http.ts'), join(HERE, 'mock-basicservices.ts')]
}));

const built = spawnSync(process.execPath, [TSC, '-p', tsconfig], { encoding: 'utf8' });
if (built.status !== 0) {
  console.error(built.stdout, built.stderr);
  process.exit(4);
}

// tsc 不重写 path-mapped 的裸模块名，用 node_modules 把 @kit.NetworkKit 接到编译出的 mock 上
const nm = join(out, 'node_modules', '@kit.NetworkKit');
mkdirSync(join(out, 'node_modules', '@kit.BasicServicesKit'), { recursive: true });
writeFileSync(join(out, 'node_modules', '@kit.BasicServicesKit', 'package.json'), JSON.stringify({
  name: '@kit.BasicServicesKit',
  main: join(out, 'verify-src', 'tools', 'mock', 'mock-basicservices.js')
}));
mkdirSync(nm, { recursive: true });
writeFileSync(join(nm, 'package.json'), JSON.stringify({
  name: '@kit.NetworkKit',
  main: join(out, 'verify-src', 'tools', 'mock', 'mock-http.js')
}));

const mock = await import(pathToFileURL(join(out, 'verify-src', 'tools', 'mock', 'mock-http.js')).href);
const client = await import(pathToFileURL(join(out, 'hvigor-project', 'libcommon', 'src', 'main', 'ets', 'common', 'CloudClient.js')).href);

let pass = 0;
let fail = 0;
const check = (name, cond, detail = '') => {
  if (cond) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + ' ' + detail); }
};

const pair = (tag) => JSON.stringify({
  accessToken: 'access-' + tag,
  refreshToken: 'refresh-' + tag,
  expiresAt: Date.now() + 900000,
  user: 'qzy',
  role: 'student',
  sid: 'sid-' + tag
});

const resp = (code, body) => Promise.resolve({ responseCode: code, result: body });

// 1) 错密码
mock.setHandler(() => resp(401, '{}'));
let threw = false;
try { await client.login('qzy', 'bad-pw'); } catch (e) { threw = true; check('bad_credentials_message', (e.message || '').includes('账号或密码不对')); }
check('bad_credentials_rejected', threw);

// 2) 锁定 429
mock.setHandler(() => resp(429, '{}'));
threw = false;
try { await client.login('qzy', 'harmony2026'); } catch (e) { threw = true; check('lock_message', (e.message || '').includes('频繁')); }
check('lock_rejected', threw);

// 3) 登录成功 + toggle
mock.setHandler((p) => {
  if (p.includes('/auth/token')) { return resp(200, pair('a')); }
  if (p.includes('/fn/toggle')) { return resp(200, JSON.stringify({ requestId: 'r1', done: [1], updatedAt: 1 })); }
  return resp(500, '{}');
});
await client.login('qzy', 'harmony2026');
check('login_success', client.isLoggedIn() && client.loggedUser() === 'qzy');
const toggled = await client.cloudToggle(1);
check('toggle_success', JSON.stringify(toggled.done) === '[1]');

// 4) 401 自动续签，只重试一次
let n = 0;
mock.setHandler((p) => {
  n += 1;
  if (p.includes('/auth/refresh')) { return resp(200, pair('b')); }
  if (p.includes('/fn/toggle')) {
    return n === 1 ? resp(401, '{}') : resp(200, JSON.stringify({ requestId: 'r2', done: [1, 2], updatedAt: 2 }));
  }
  return resp(500, '{}');
});
const retried = await client.cloudToggle(2);
check('retry_after_401', JSON.stringify(retried.done) === '[1,2]', 'calls=' + n);
check('retry_exactly_once', n === 3, 'calls=' + n);

// 5) 网络错误
mock.setHandler(() => Promise.reject(new Error('ECONNRESET')));
threw = false;
try {
  await client.cloudToggle(3);
} catch (e) {
  threw = true;
  // 归一之后不再把底层原文抛给用户，改成分类文案；原始错误仍可通过 code 追溯
  check('network_error_message', (e.message || '').includes('网络'));
  check('network_error_kind', e.kind === 'unknown' && e.retryable === true, 'kind=' + e.kind + ' retry=' + e.retryable);
}
check('network_error_propagates', threw);

// 6) 被吊销：401 后 refresh 也 401，不自动重登
mock.setHandler((p) => {
  if (p.includes('/auth/refresh')) { return resp(401, '{}'); }
  return resp(401, '{}');
});
threw = false;
try { await client.cloudToggle(4); } catch (e) { threw = true; check('revoked_message', (e.message || '').includes('吊销')); }
check('revoked_throws', threw);
check('revoked_state', client.isRevoked() && !client.isLoggedIn());

console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
