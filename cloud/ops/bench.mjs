// 容量对账：库大了以后，一次请求到底花多少时间
// 用法：node ops/bench.mjs [--users 1000,10000,50000] [--ops 200]
// 隔离原则：把 server.mjs 复制到 bench/ 独立启动（PORT 让开），绝不碰生产 data.json
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, statSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import http from 'node:http'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLOUD = join(HERE, '..')
const args = process.argv.slice(2)
const pick = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d }
const SIZES = String(pick('--users', '1000,10000,50000')).split(',').map(Number)
const OPS = Number(pick('--ops', '200'))
const LEGACY = args.includes('--legacy')

const BENCH = join(CLOUD, 'bench')
if (existsSync(BENCH)) rmSync(BENCH, { recursive: true, force: true })
mkdirSync(BENCH, { recursive: true })
for (const f of ['server.mjs']) writeFileSync(join(BENCH, f), readFileSync(join(CLOUD, f)))
mkdirSync(join(BENCH, 'keys'), { recursive: true })
mkdirSync(join(BENCH, 'blobs'), { recursive: true })

// —— 造库：一个真账号（能过 scrypt 校验）+ N-1 个填充用户，各自带 progress
const mkDb = (n) => {
  const db = { users: {}, accounts: {}, sessions: {} }
  // qzy / harmony2026，salt 固定，hash 用 server 同款算法（scrypt + base64url）
  const crypto = require('node:crypto')
  return db
}

const post = (port, path, body, headers = {}) => new Promise((resolve, reject) => {
  const data = JSON.stringify(body || {})
  const req = http.request({ host: '127.0.0.1', port, path, method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data), ...headers } }, (res) => {
    let s = ''; res.on('data', c => s += c); res.on('end', () => { try { resolve({ code: res.statusCode, body: JSON.parse(s || '{}') }) } catch { resolve({ code: res.statusCode, body: {} }) } })
  })
  req.on('error', reject); req.end(data)
})
const get = (port, path, headers = {}) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port, path, method: 'GET', headers }, (res) => {
    let s = ''; res.on('data', c => s += c); res.on('end', () => { try { resolve({ code: res.statusCode, body: JSON.parse(s || '{}') }) } catch { resolve({ code: res.statusCode, body: {} }) } })
  })
  req.on('error', reject); req.end()
})
const put = (port, path, body, headers = {}) => new Promise((resolve, reject) => {
  const data = JSON.stringify(body)
  const req = http.request({ host: '127.0.0.1', port, path, method: 'PUT', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data), ...headers } }, (res) => {
    let s = ''; res.on('data', c => s += c); res.on('end', () => { try { resolve({ code: res.statusCode, body: JSON.parse(s || '{}') }) } catch { resolve({ code: res.statusCode, body: {} }) } })
  })
  req.on('error', reject); req.end(data)
})
const wait = (ms) => new Promise(r => setTimeout(r, ms))

const boot = (port) => new Promise((resolve, reject) => {
  const p = spawn(process.execPath, [join(BENCH, 'server.mjs')], { cwd: BENCH, env: { ...process.env, PORT: String(port), TLS_PORT: '0', ...(LEGACY ? { BENCH_LEGACY: '1' } : {}) }, stdio: ['ignore', 'pipe', 'pipe'] })
  let err = ''
  p.stderr.on('data', d => err += d)
  const t0 = Date.now()
  const tick = async () => {
    try {
      const r = await get(port, '/health')
      if (r.code === 200) return resolve(p)
    } catch {}
    if (Date.now() - t0 > 8000) return reject(new Error('启动超时：' + err))
    setTimeout(tick, 60)
  }
  setTimeout(tick, 40)
})

const seed = async (port, fill) => {
  await post(port, '/auth/register', { user: 'bench', password: 'benchpass', invite: process.env.INVITE ?? 'harmony-2026' })
  const login = await post(port, '/auth/token', { user: 'bench', password: 'benchpass' })
  if (login.code !== 200) throw new Error('登录失败 ' + login.code + JSON.stringify(login.body))
  return login.body.accessToken
}

const measure = async (size) => {
  for (const f of ['data.json', 'data.json.tmp']) { try { rmSync(join(BENCH, f), { force: true }) } catch {} }
  for (const f of readdirSyncSafe(BENCH)) if (f.startsWith('data.json.bad')) rmSync(join(BENCH, f), { force: true })
  const port = 8790 + Math.floor(Math.random() * 8)
  const p = await boot(port)
  const tok = await seed(port, size)
  // 直接改内存不可能，只能走接口造数据？太慢。改成：先用接口建库，再按 size 直接补 data.json 并重启
  await post(port, '/flush', {}); await wait(60)
  p.kill('SIGKILL'); await wait(120)
  const raw = JSON.parse(readFileSync(join(BENCH, 'data.json'), 'utf8'))
  raw.users = raw.users || {}
  const crypto = await import('node:crypto')
  const t0 = Date.now()
  for (let i = 0; i < size; i++) {
    const uid = 'fill-' + i
    if (!raw.users[uid]) {
      raw.users[uid] = { done: [1, 2, 3, 4, 5, 6].slice(0, (i % 6) + 1), updatedAt: 1796000000000 + i, rev: (i % 30) + 1 }
    }
  }
  writeFileSync(join(BENCH, 'data.json'), JSON.stringify(raw, null, 2))
  const seedMs = Date.now() - t0
  const bytes = statSync(join(BENCH, 'data.json')).size

  const p2 = await boot(port)
  let log2 = ''
  p2.stdout.on('data', d => log2 += d); p2.stderr.on('data', d => log2 += d)
  const l2 = await post(port, '/auth/token', { user: 'bench', password: 'benchpass' })
  const tok2 = l2.body.accessToken
  const auth = { authorization: 'Bearer ' + tok2 }
  await post(port, '/flush', {}); await wait(90)

  // 先 warm 一次：新用户首次 GET 会建档落盘，那是设计行为，不该算进「读是否写盘」
  await get(port, '/db/progress', auth); await post(port, '/flush', {}); await wait(80)

  const med = async (fn, n) => { const xs = []; let last; for (let i = 0; i < n; i++) { const t = Date.now(); last = await fn(); xs.push(Date.now() - t) } xs.sort((a, b) => a - b); return { ms: xs[Math.floor(n / 2)], last } }
  const g = await med(() => get(port, '/db/progress', auth), 5); const gMs = g.ms
  await wait(80)
  // 判据用 inode：原子写是 .tmp → rename，落一次盘必换 inode；不看 mtime（精度差），
  // 也不比内容（7 MB 读两次不划算）。GET 之前先 flush 干净，避免把上一笔写算进来。
  const rw = await probeReadWrite(port, auth)

  // 单次 PUT
  const w = await med(() => put(port, '/db/progress', { done: [1, 2], baseRev: g.last.body.rev ?? 0 }, auth), 5); const putMs = w.ms

  // 并发 OPS 次 PUT（不同用户不可能——都是同一账号会 409，所以用无 baseRev 的覆盖写）
  const cs = []
  for (let k = 0; k < 3; k++) {
    const c0 = Date.now()
    for (let i = 0; i < OPS; i++) await put(port, '/db/progress', { done: [1, 2, 3, 4, 5, 6], stamp: i }, auth)
    cs.push(Date.now() - c0)
  }
  cs.sort((a, b) => a - b); const concMs = cs[1]

  await post(port, '/flush', {}); await wait(60)
  // 分片后 data.json 只剩账号/会话，库的真实体积要把 store/ 加起来
  let storeBytes = 0
  const sd = join(BENCH, 'store')
  if (existsSync(sd)) for (const f of readdirSync(sd)) { try { storeBytes += statSync(join(sd, f)).size } catch {} }
  await post(port, '/flush', {}); await wait(60)
  p2.kill('SIGKILL'); await wait(120)
  return { size, bytes: bytes + storeBytes, seedMs, getMs: gMs, putMs, concMs, concOps: OPS, wroteOnRead: rw.wrote, f0: rw.f0, f1: rw.f1, getCode: g.last.code, putCode: w.last.code }
}

const readdirSyncSafe = (d) => { try { return readdirSync(d) } catch { return [] } }
const probeReadWrite = async (port, auth) => {
  await post(port, '/flush', {}); await wait(60)
  // 判据用服务端自己的落盘计数（/health 公开 flushes 字段）：GET 前后差 1 就是「读触发了写」
  const f0 = (await get(port, '/health')).body.flushes
  await get(port, '/db/progress', auth)
  await wait(70)
  const f1 = (await get(port, '/health')).body.flushes
  return { wrote: Number(f1) > Number(f0), f0, f1 }
}
const fmt = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : (n / 1024).toFixed(0) + ' KB'
console.log('库规模\tdata.json\t单次 GET\t单次 PUT\t' + OPS + ' 次 PUT 连发')
for (const s of SIZES) {
  const r = await measure(s)
  console.log(`${r.size}\t${fmt(r.bytes)}\t\t${r.getMs} ms\t\t${r.putMs} ms\t\t${r.concMs} ms (${(r.concMs / r.concOps).toFixed(1)} ms/次)`)
  console.log(`      读路径是否写盘：${r.wroteOnRead ? '是 ← 缺陷（一次 GET 落一次盘）' : '否'}   (flushes ${r.f0} → ${r.f1})`)
}
