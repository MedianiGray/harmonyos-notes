// 多副本实验：把两个 server 指向同一份库，先证明"双写会静默丢数据"，再证明锁能把它变成"起不来"。
// 这不是纸面推演——两个进程真跑，数据真丢。
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLOUD = join(HERE, '..');
const SERVER = join(CLOUD, 'server.mjs');

let pass = 0, fail = 0;
const check = (n, c, d = '') => { if (c) { pass++; console.log('PASS  ' + n); } else { fail++; console.log('FAIL  ' + n + (d ? '  → ' + d : '')); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const root = mkdtempSync(join(tmpdir(), 'replica-'));
const DB = join(root, 'data.json');
const STORE = join(root, 'store');
mkdirSync(STORE, { recursive: true });

const kids = [];
function start(port, extraEnv = {}) {
  const p = spawn(process.execPath, [SERVER], {
    // TLS 端口也必须分开：共用 8443 会撞 EADDRINUSE，测出来的是端口冲突不是存储问题
    env: { ...process.env, PORT: String(port), TLS_PORT: String(port + 100), DB_FILE: DB, STORE_DIR: STORE, INVITE_CODE: 'harmony-2026', ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const st = { proc: p, out: '', err: '', port };
  p.stdout.on('data', (d) => { st.out += d; });
  p.stderr.on('data', (d) => { st.err += d; });
  kids.push(st);
  return st;
}
async function waitUp(st) {
  for (let i = 0; i < 60; i++) {
    if (/listening/.test(st.out)) return true;
    if (st.proc.exitCode !== null) return false;
    await sleep(100);
  }
  return false;
}
const api = async (port, path, opt = {}) => {
  const r = await fetch(`http://127.0.0.1:${port}${path}`, opt);
  const text = await r.text();
  let j = null; try { j = JSON.parse(text); } catch (e) { j = text; }
  return { code: r.status, body: j };
};
const reg = (port, user) => api(port, '/auth/register', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ user, password: 'pass-1234', invite: 'harmony-2026' })
});
const putProg = (port, token, done) => api(port, '/db/progress', {
  method: 'PUT',
  headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
  body: JSON.stringify({ done })
});
const shardOf = (uid) => crypto.createHash('sha256').update(String(uid)).digest('hex').slice(0, 2);

// 先找同分片的一对用户名：双写冲突最直接的证据就是它们只能活下来一个
let pair = null;
for (let i = 0; i < 4000 && !pair; i++) {
  const a = 'a' + i, b = 'b' + i;
  if (shardOf(a) === shardOf(b)) pair = [a, b];
}

try {
  // —— 场景 A：无锁双实例（实验开关），证明丢数据
  const A = start(8791, { REPLICA_LOCK: '0' });
  const B = start(8792, { REPLICA_LOCK: '0' });
  check('两个实例都能起来（无锁）', (await waitUp(A)) && (await waitUp(B)));

  // 1) 账号在 A 注册，B 看不到：账号表是各自内存里的副本，core 文件互相覆盖
  const rA = await reg(8791, pair[0]);
  const rB = await reg(8792, pair[1]);
  check('两侧各自注册成功', rA.code === 201 && rB.code === 201, `A=${rA.code} B=${rB.code}`);
  const loginOnA = await api(8791, '/auth/token', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ user: pair[0], password: 'pass-1234' })
  });
  const loginOnB = await api(8792, '/auth/token', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ user: pair[0], password: 'pass-1234' })
  });
  check('A 注册的账号在 B 上登不进去（跨实例不可见）',
    (loginOnA.code === 200 || loginOnA.code === 201) && loginOnB.code >= 400,
    `A=${loginOnA.code} B=${loginOnB.code}`);

  // 2) 同分片两个用户，各写各的进度，然后都 flush —— 后写的会把自己内存里的整片覆盖上去
  const tokA = loginOnA.body && (loginOnA.body.access || loginOnA.body.accessToken);
  check('拿到 A 的 access token', !!tokA);
  const loginBobOnB = await api(8792, '/auth/token', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ user: pair[1], password: 'pass-1234' })
  });
  const tokB = loginBobOnB.body && (loginBobOnB.body.access || loginBobOnB.body.accessToken);
  check('B 侧拿到自己账号的 token', !!tokB, String(loginBobOnB.code));

  const p1 = await putProg(8791, tokA, [1, 2, 3]);
  const p2 = await putProg(8792, tokB, [4, 5]);
  check('两侧各写各的进度都成功', p1.code === 200 && p2.code === 200, `A=${p1.code} B=${p2.code}`);
  // 两边都 flush：各自把自己内存里的整片写出去，后写的人把先写的覆盖掉
  await api(8791, '/flush', { method: 'POST' });
  await sleep(120);
  await api(8792, '/flush', { method: 'POST' });
  await sleep(150);

  const shardFile = join(STORE, `users-${shardOf(pair[0])}.json`);
  const disk = existsSync(shardFile) ? JSON.parse(readFileSync(shardFile, 'utf8')) : {};
  const kept = Object.keys(disk);
  check('双写同分片：磁盘上只剩一个用户的进度（另一个被整片覆盖）',
    kept.length === 1, `分片内 ${kept.length} 个 uid: ${kept.join(',')}（应为 1）`);
  check('被覆盖的那一份在磁盘上彻底没了',
    kept.length === 1 && !(kept[0] === pair[0] && kept[0] === pair[1]), `剩 ${kept[0]}`);

  A.proc.kill('SIGTERM'); B.proc.kill('SIGTERM');
  await sleep(300);

  // —— 场景 B：默认带锁，第二个实例必须起不来
  const C = start(8793, {});
  const upC = await waitUp(C);
  check('带锁实例 C 正常启动', upC);
  const D = start(8794, {});
  let dExit = null;
  for (let i = 0; i < 40; i++) {
    if (D.proc.exitCode !== null) { dExit = D.proc.exitCode; break; }
    await sleep(150);
  }
  check('第二个实例被锁拒绝（退出码 2）', dExit === 2, `exitCode=${dExit} stderr=${D.err.slice(0, 120)}`);
  check('拒绝信息说清原因', /另一个实例|单写者/.test(D.err), D.err.slice(0, 80));

  // —— 场景 C：僵尸锁接管（上个进程被强杀，锁文件里是死 pid）
  C.proc.kill('SIGKILL');
  await sleep(300);
  writeFileSync(join(root, 'server.lock'), '999999');
  const E = start(8795, {});
  const upE = await waitUp(E);
  check('僵尸锁被接管，新实例能起', upE);
  E.proc.kill('SIGTERM');
  await sleep(200);
} finally {
  for (const k of kids) { try { k.proc.kill('SIGKILL'); } catch (e) { /* 已退出 */ } }
  await sleep(300);
  rmSync(root, { recursive: true, force: true });
}

console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
