// 反证：往副本里注入各类坏数据，巡检必须抓得住（抓不住就是摆设）
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync, readdirSync, utimesSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLOUD = join(HERE, '..')
let pass = 0, fail = 0
const check = (n, c, d = '') => { if (c) { pass++; console.log('PASS  ' + n) } else { fail++; console.log('FAIL  ' + n + (d ? '  → ' + d : '')) } }

const sandbox = () => {
  const dir = mkdtempSync(join(tmpdir(), 'hc-'))
  cpSync(CLOUD, dir, {
    recursive: true,
    filter: (s) => !s.includes('/blobs/') && !s.includes('/backups/') && !s.includes('bench') && !s.includes('burst')
  })
  const base = { accounts: { real: { salt: 'x', hash: 'y', role: 'student', tokenVersion: 0 } }, sessions: {} }
  writeFileSync(join(dir, 'data.json'), JSON.stringify(base, null, 2))
  mkdirSync(join(dir, 'blobs'), { recursive: true })
  mkdirSync(join(dir, 'store'), { recursive: true })
  // 把生产分片清掉，否则「进度指向不存在的账号」会把基线判成 FAIL
  for (const f of readdirSync(join(dir, 'store'))) rmSync(join(dir, 'store', f), { force: true })
  // 基线要有一条能自愈的备份，否则「没有任何备份」会把基线判成 FAIL
  spawnSync('bash', [join(dir, 'ops', 'backup.sh')], { cwd: dir, encoding: 'utf8' })
  return dir
}

const run = (dir) => {
  const r = spawnSync(process.execPath, [join(dir, 'ops', 'healthcheck.mjs'), '--dir', dir], { encoding: 'utf8' })
  return (r.stdout || '') + (r.stderr || '')
}

// —— 1 基线不误报
{
  const dir = sandbox()
  const out = run(dir)
  check('基线：零 FAIL', /0 FAIL/.test(out), out.split('\n').slice(-2).join(' | '))
  rmSync(dir, { recursive: true, force: true })
}

// —— 2 孤儿会话
{
  const dir = sandbox()
  const db = JSON.parse(readFileSync(join(dir, 'data.json'), 'utf8'))
  db.sessions = { s1: { user: 'ghost', jti: 'j', expireAt: Date.now() + 86400000 } }
  writeFileSync(join(dir, 'data.json'), JSON.stringify(db, null, 2))
  const out = run(dir)
  check('孤儿会话被抓', /会话指向已删账号/.test(out) && /1 条/.test(out), out.slice(-120))
  rmSync(dir, { recursive: true, force: true })
}

// —— 3 孤儿进度（片里塞不存在的账号）
{
  const dir = sandbox()
  const key = 'users-00.json'
  writeFileSync(join(dir, 'store', key), JSON.stringify({ ghostuid: { done: [1], rev: 1, updatedAt: 1 } }, null, 2))
  const out = run(dir)
  check('孤儿进度被抓', /进度指向不存在的账号/.test(out), out.slice(-120))
  rmSync(dir, { recursive: true, force: true })
}

// —— 4 分片损坏
{
  const dir = sandbox()
  writeFileSync(join(dir, 'store', 'users-11.json'), '{"broken":')
  const out = run(dir)
  check('坏分片被抓', /分片文件损坏/.test(out), out.slice(-120))
  rmSync(dir, { recursive: true, force: true })
}

// —— 5 孤儿对象
{
  const dir = sandbox()
  cpSync(join(CLOUD, 'blobs'), join(dir, 'blobs'), { recursive: true })
  writeFileSync(join(dir, 'blobs', 'nosuchuser-avatar'), 'x')
  const out = run(dir)
  check('孤儿对象被抓', /孤儿对象/.test(out), out.slice(-120))
  rmSync(dir, { recursive: true, force: true })
}

// —— 6 备份过期
{
  const dir = sandbox()
  cpSync(join(CLOUD, 'backups'), join(dir, 'backups'), { recursive: true })
  const tgs = readdirSync(join(dir, 'backups')).filter((f) => f.endsWith('.tgz'))
  const old = new Date(Date.now() - 48 * 3600 * 1000)
  for (const f of tgs) utimesSync(join(dir, 'backups', f), old, old)
  const out = run(dir)
  check('备份过期被抓', /备份过期/.test(out), out.slice(-120))
  rmSync(dir, { recursive: true, force: true })
}

// —— 7 备份内容被篡改
{
  const dir = sandbox()
  cpSync(join(CLOUD, 'backups'), join(dir, 'backups'), { recursive: true })
  const tgs = readdirSync(join(dir, 'backups')).filter((f) => f.endsWith('.tgz')).sort().pop()
  writeFileSync(join(dir, 'backups', tgs), 'tampered')
  const out = run(dir)
  check('备份指纹不符被抓', /指纹不符/.test(out), out.slice(-120))
  rmSync(dir, { recursive: true, force: true })
}

// —— 8 证书临期（现场签一张 20 天的）
{
  const dir = sandbox()
  const r = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-days', '20', '-nodes',
    '-keyout', join(dir, 'tls', 'server.key'), '-out', join(dir, 'tls', 'server.pem'),
    '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1'], { encoding: 'utf8' })
  if (r.status !== 0) { check('证书临期被抓', false, (r.stderr || '').slice(0, 80)) }
  else {
    const out = run(dir)
    check('证书临期被抓', /证书临期/.test(out), out.slice(-120))
  }
  rmSync(dir, { recursive: true, force: true })
}

// —— 9 分片偏斜（同一片塞 60 个用户）
{
  const dir = sandbox()
  const users = {}
  for (let i = 0; i < 6000; i++) users['bulk' + i] = { done: [1], rev: 1, updatedAt: 1 }
  const db = JSON.parse(readFileSync(join(dir, 'data.json'), 'utf8'))
  for (const u of Object.keys(users)) db.accounts[u] = { salt: 'x', hash: 'y', role: 'student', tokenVersion: 0 }
  writeFileSync(join(dir, 'data.json'), JSON.stringify(db, null, 2))
  writeFileSync(join(dir, 'store', 'users-a1.json'), JSON.stringify(users, null, 2))
  const out = run(dir)
  check('单片过大会被抓', /单片过大/.test(out), out.slice(-120))
  rmSync(dir, { recursive: true, force: true })
}

console.log(`\n${pass} PASS · ${fail} FAIL`)
process.exit(fail ? 1 : 0)
