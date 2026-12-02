// 突发写对照：200 个 PUT 同时到达，合并写到底省下多少
// 用法：node ops/burst.mjs [--n 200] [--fill 50000] [--legacy]
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import http from 'node:http'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLOUD = join(HERE, '..')
const BENCH = join(CLOUD, 'burst')
const args = process.argv.slice(2)
const pick = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d }
const N = Number(pick('--n', '200'))
const FILL = Number(pick('--fill', '20000'))
const LEGACY = args.includes('--legacy')

if (existsSync(BENCH)) rmSync(BENCH, { recursive: true, force: true })
mkdirSync(join(BENCH, 'keys'), { recursive: true }); mkdirSync(join(BENCH, 'blobs'), { recursive: true })
writeFileSync(join(BENCH, 'server.mjs'), readFileSync(join(CLOUD, 'server.mjs')))

const PORT = Number(pick('--port', String(8800 + Math.floor(Math.random() * 40))))
const req = (method, path, body, headers = {}) => new Promise((resolve, reject) => {
  const data = body === undefined ? null : JSON.stringify(body)
  if (process.env.BURST_DEBUG && headers.Authorization) console.error('[dbg] send header=', JSON.stringify(headers))
  const r = http.request({ host: '127.0.0.1', port: PORT, path, method, headers: { ...(data ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {}), ...headers } }, (res) => {
    let s = ''; res.on('data', c => s += c); res.on('end', () => { try { resolve({ code: res.statusCode, body: JSON.parse(s || '{}') }) } catch { resolve({ code: res.statusCode, body: {} }) } })
  })
  r.on('error', reject); if (data) r.write(data); r.end()
})
const wait = (ms) => new Promise(r => setTimeout(r, ms))

const boot = () => new Promise(async (resolve, reject) => {
  const p = spawn(process.execPath, [join(BENCH, 'server.mjs')], { cwd: BENCH, env: { ...process.env, PORT: String(PORT), TLS_PORT: '0', ...(LEGACY ? { BENCH_LEGACY: '1' } : {}) }, stdio: ['ignore', 'pipe', 'pipe'] })
  let err = ''; p.stderr.on('data', d => err += d)
  const t0 = Date.now()
  const tick = async () => {
    try { const r = await req('GET', '/health'); if (r.code === 200) return resolve(p) } catch {}
    if (Date.now() - t0 > 8000) return reject(new Error('启动超时 ' + err))
    setTimeout(tick, 60)
  }
  setTimeout(tick, 50)
})

const main = async () => {
  let p = null
  try {
  // 先造一个大库：起一次服务、注册一个账号、停、直接补 users、再起
  p = await boot()
  const reg = await req('POST', '/auth/register', { user: 'qzy', password: 'harmony2026', invite: 'harmony-2026' })
  if (reg.code !== 201) throw new Error('注册失败 ' + reg.code + JSON.stringify(reg.body))
  const t1 = await req('POST', '/auth/token', { user: 'qzy', password: 'harmony2026' })
  if (t1.code !== 200) throw new Error('登录失败 ' + t1.code + JSON.stringify(t1.body))
  await req('POST', '/flush', {})
  await wait(60); p.kill('SIGKILL'); await wait(150)
  const raw = JSON.parse(readFileSync(join(BENCH, 'data.json'), 'utf8'))
  for (let i = 0; i < FILL; i++) raw.users['u' + i] = { done: [1, 2, 3], updatedAt: 1796000000000, rev: 1 }
  writeFileSync(join(BENCH, 'data.json'), JSON.stringify(raw, null, 2))
  const bytes = readFileSync(join(BENCH, 'data.json')).length

  p = await boot()
  const l = await req('POST', '/auth/token', { user: 'qzy', password: 'harmony2026' })
  const auth = { Authorization: 'Bearer ' + l.body.accessToken }
  const pr = await req('GET', '/db/progress', undefined, auth)
  if (pr.code !== 200) { console.error('鉴权不通：progress=' + pr.code + ' ' + JSON.stringify(pr.body) + ' | login=' + l.code); process.exit(1) }
  await req('POST', '/flush', {})
  await wait(80)
  const st0 = (await req('GET', '/health')).body

  const t0 = Date.now()
  const rs = await Promise.all(Array.from({ length: N }, (_, i) => req('PUT', '/db/progress', { done: [1, 2, 3], stamp: i }, auth)))
  const ms = Date.now() - t0
  const okN = rs.filter(r => r.code === 200).length
  await wait(150)
  const st1 = (await req('GET', '/health')).body
  p.kill('SIGKILL'); await wait(120)

  console.log(`${LEGACY ? '旧行为' : '合并写'}：${N} 个 PUT 同时到达 → 总耗时 ${ms} ms（${(ms / N).toFixed(2)} ms/次），落盘 ${st1.flushes - st0.flushes} 次，200 返回 ${okN}/${N}，库 ${(bytes / 1e6).toFixed(1)} MB`)
  } finally { try { p && p.kill('SIGKILL') } catch {} }
}
main().catch(e => { console.error(e.message); process.exit(1) })
