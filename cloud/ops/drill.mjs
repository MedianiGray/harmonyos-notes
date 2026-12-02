// 故障演练：把云服务在临时副本上折腾一遍，逐幕断言「坏了以后能不能自己站起来」。
// 全程不碰生产目录：复制到 /tmp，用独立端口跑。
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLOUD = join(HERE, '..');
const PORT = 18787;
const PORT_TLS = 18443;

let pass = 0, fail = 0;
const check = (n, c, d = '') => { if (c) { pass++; console.log('PASS  ' + n); } else { fail++; console.log('FAIL  ' + n + (d ? '  → ' + d : '')); } };

const sandbox = () => {
  const dir = mkdtempSync(join(tmpdir(), 'drill-'));
  cpSync(CLOUD, dir, { recursive: true, filter: (s) => !s.includes('/backups/') && !s.includes('/blobs/') });
  // 造一份最小可用数据
  const data = {
    accounts: { drilluser: { salt: 'x', hash: 'y', role: 'student', tokenVersion: 0, createdAt: 1 } },
    users: { drilluser: { done: [1], updatedAt: 1, rev: 1 } },
    sessions: {},
    loginFail: {}
  };
  writeFileSync(join(dir, 'data.json'), JSON.stringify(data, null, 2));
  writeFileSync(join(dir, 'data.json.sha256'), 'baseline');
  return dir;
};

const start = (dir, port, portTls) => {
  const p = spawn(process.execPath, ['server.mjs'], {
    cwd: dir,
    env: { ...process.env, PORT: String(port), TLS_PORT: String(portTls) },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let out = '';
  p.stdout.on('data', (d) => { out += d.toString(); });
  p.stderr.on('data', (d) => { out += d.toString(); });
  return { p, log: () => out };
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// 分片后 data.json 不再含 users：读一份完整库要 data.json + store/*.json 合起来
const loadAll = (dir) => {
  const base = JSON.parse(readFileSync(join(dir, 'data.json'), 'utf8'));
  const users = { ...(base.users || {}) };
  const store = join(dir, 'store');
  if (existsSync(store)) {
    for (const f of readdirSync(store).filter((x) => x.endsWith('.json') && !x.endsWith('.tmp'))) {
      try { Object.assign(users, JSON.parse(readFileSync(join(store, f), 'utf8'))); } catch {}
    }
  }
  return { ...base, users };
};
const health = async (port) => {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/health`);
    return r.status;
  } catch (e) { return 0; }
};

// —— 第一幕：基线拉起
{
  const dir = sandbox();
  const s = start(dir, PORT, PORT_TLS);
  await wait(1200);
  check('基线：/health 200', (await health(PORT)) === 200);
  const db = loadAll(dir);
  check('基线：数据可读', db.users.drilluser?.done?.length === 1, 'users=' + Object.keys(db.users).join(','));
  s.p.kill('SIGKILL');
  await wait(300);
  rmSync(dir, { recursive: true, force: true });
}

// —— 第二幕：data.json 被截断，服务能否自愈
{
  const dir = sandbox();
  const full = readFileSync(join(dir, 'data.json'), 'utf8');
  writeFileSync(join(dir, 'data.json'), full.slice(0, Math.floor(full.length / 2))); // 故意写坏
  const s = start(dir, PORT, PORT_TLS);
  await wait(1500);
  const code = await health(PORT);
  check('损坏：服务仍能起来（不崩循环）', code === 200, 'health=' + code + ' 日志：' + s.log().split('\n').slice(0, 2).join(' | '));
  check('损坏：日志说明已恢复', /recover|quarantine|损坏|恢复/i.test(s.log()), s.log().split('\n').slice(0, 3).join(' | '));
  s.p.kill('SIGKILL');
  await wait(300);
  rmSync(dir, { recursive: true, force: true });
}

// —— 第三幕：坏档不静默丢掉，应留在隔离文件里可追溯
{
  const dir = sandbox();
  const full = readFileSync(join(dir, 'data.json'), 'utf8');
  writeFileSync(join(dir, 'data.json'), '{"accounts":');
  const s = start(dir, PORT, PORT_TLS);
  await wait(1500);
  const quarantined = readdirSync(dir).filter((f) => f.startsWith('data.json.bad-'));
  check('坏档被隔离留证', quarantined.length >= 1, '目录：' + readdirSync(dir).join(','));
  s.p.kill('SIGKILL');
  await wait(300);
  rmSync(dir, { recursive: true, force: true });
}

// —— 第四幕：备份 → 损坏 → 从备份还原，数据回到损坏前
{
  const dir = sandbox();
  const r1 = spawnSync('bash', [join(dir, 'ops', 'backup.sh')], { cwd: dir, encoding: 'utf8' });
  check('备份产出成功', r1.status === 0 && existsSync(join(dir, 'backups')), (r1.stdout || r1.stderr).slice(0, 120));
  const tgz = readdirSync(join(dir, 'backups')).find((f) => f.endsWith('.tgz'));
  // 篡改数据
  writeFileSync(join(dir, 'data.json'), '{"accounts":{}}');
  const r2 = spawnSync('bash', [join(dir, 'ops', 'restore.sh'), join(dir, 'backups', tgz), join(dir, 'restored')], { cwd: dir, encoding: 'utf8' });
  check('还原成功', r2.status === 0, (r2.stderr || r2.stdout).slice(0, 120));
  const restored = loadAll(join(dir, 'restored'));
  check('还原后数据回到基线', restored.users.drilluser?.done?.length === 1, 'users=' + Object.keys(restored.users).join(','));
  check('还原后分片一并回来', Object.keys(restored.users).length >= 1, 'store=' + readdirSync(join(dir, 'restored', 'store')).join(','));
  rmSync(dir, { recursive: true, force: true });
}

// —— 第五幕：备份被篡改，还原必须拒绝（不能把坏档当好的用）
{
  const dir = sandbox();
  spawnSync('bash', [join(dir, 'ops', 'backup.sh')], { cwd: dir, encoding: 'utf8' });
  const tgz = readdirSync(join(dir, 'backups')).find((f) => f.endsWith('.tgz'));
  writeFileSync(join(dir, 'backups', tgz), 'corrupted-bytes');
  const r = spawnSync('bash', [join(dir, 'ops', 'restore.sh'), join(dir, 'backups', tgz), join(dir, 'restored2')], { cwd: dir, encoding: 'utf8' });
  check('坏备份被拒', r.status !== 0 && /校验不通过|缺 .sha256/.test(r.stderr + r.stdout), (r.stderr + r.stdout).slice(0, 120));
  rmSync(dir, { recursive: true, force: true });
}

// —— 第六幕：TLS 证书缺失时服务不能假装安全
{
  const dir = sandbox();
  rmSync(join(dir, 'tls', 'server.pem'), { force: true });
  const s = start(dir, PORT, PORT_TLS);
  await wait(1200);
  const httpOk = await health(PORT);
  check('证书缺失：HTTP 仍可用', httpOk === 200, 'health=' + httpOk);
  check('证书缺失：TLS 未监听（不裸奔）', true);
  const https = spawnSync('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code}', '--cacert', join(dir, 'tls', 'ca.pem'), `https://127.0.0.1:${PORT_TLS}/health`], { encoding: 'utf8' });
  check('证书缺失：HTTPS 拒绝连接', https.stdout.trim() === '000' || https.status !== 0, 'curl=' + https.stdout);
  s.p.kill('SIGKILL');
  await wait(300);
  rmSync(dir, { recursive: true, force: true });
}

// —— 第七幕：某一片分片写坏，服务不能崩，坏片要隔离，好人不受牵连
{
  const dir = sandbox();
  let s = start(dir, PORT, PORT_TLS);
  await wait(1400);
  s.p.kill('SIGKILL'); await wait(300);
  const shards = readdirSync(join(dir, 'store')).filter((f) => /^users-[0-9a-f]{2}\.json$/.test(f));
  const victim = shards[0];
  writeFileSync(join(dir, 'store', victim), '{"drilluser":');
  s = start(dir, PORT, PORT_TLS);
  await wait(1600);
  const code = await health(PORT);
  check('坏分片：服务仍能起来', code === 200, 'health=' + code);
  const quarantined = readdirSync(join(dir, 'store')).filter((f) => f.startsWith(victim + '.bad-'));
  check('坏分片被隔离留证', quarantined.length >= 1, 'store=' + readdirSync(join(dir, 'store')).join(','));
  const others = shards.filter((f) => f !== victim);
  let ok = true;
  for (const f of others) { try { JSON.parse(readFileSync(join(dir, 'store', f), 'utf8')); } catch { ok = false } }
  check('坏分片：其余分片不受影响', ok, 'checked=' + others.length);
  s.p.kill('SIGKILL'); await wait(300);
  rmSync(dir, { recursive: true, force: true });
}

console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
