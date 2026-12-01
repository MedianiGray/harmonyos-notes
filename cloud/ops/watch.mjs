// 自带的自愈与告警：健康探测、磁盘水位、证书到期、日志轮转，零第三方依赖
// 用法：
//   常驻守护：node ops/watch.mjs --url https://127.0.0.1:8443/health --ca tls/ca.pem
//   单次体检：node ops/watch.mjs --once [--disk-limit 80 --cert-days 30 --cert tls/server.pem]
import { spawn } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync, renameSync, statfsSync, statSync, writeFileSync } from 'node:fs'
import { request as httpsRequest } from 'node:https'
import { request as httpRequest } from 'node:http'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..')
const args = process.argv.slice(2)
const opt = (name, def) => {
  const i = args.indexOf('--' + name)
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : def
}
const flag = (name) => args.includes('--' + name)
const ONCE = flag('once')

const URL = opt('url', 'https://127.0.0.1:8443/health')
const CA = opt('ca', join(ROOT, 'tls', 'ca.pem'))
const CERT = opt('cert', join(ROOT, 'tls', 'server.pem'))
const DISK_PATH = opt('disk-path', '/')
const DISK_LIMIT = Number(opt('disk-limit', '85'))
const CERT_DAYS = Number(opt('cert-days', '30'))
const INTERVAL = Number(opt('interval', '15'))
const FAILS = Number(opt('fails', '3'))
const LOG_MAX = Number(opt('log-max', String(5 * 1024 * 1024)))
const EVENT_LOG = join(HERE, 'watch.log')
const ALERT_LOG = join(HERE, 'alerts.log')
const WEBHOOK = process.env.ALERT_WEBHOOK || ''

const now = () => new Date().toISOString()
const event = (level, msg, extra = {}) => {
  const line = JSON.stringify({ ts: now(), level, msg, ...extra })
  appendFileSync(EVENT_LOG, line + '\n')
  if (level === 'alert') appendFileSync(ALERT_LOG, line + '\n')
  if (!ONCE) console.log(line)
  if (level === 'alert' && WEBHOOK) {
    // 有 webhook 就推一条；失败不影响主流程
    fetch(WEBHOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: line })
      .catch(() => event('warn', 'webhook 推送失败'))
  }
}

// 探活：https 走固定 CA 校验证书，http 直接连
const probe = (url, caPath) => new Promise((resolve) => {
  const isHttps = url.startsWith('https:')
  const req = (isHttps ? httpsRequest : httpRequest)(
    url,
    isHttps ? { ca: readFileSync(caPath), timeout: 5000 } : { timeout: 5000 },
    (res) => {
      let body = ''
      res.on('data', (c) => body += c)
      res.on('end', () => resolve({ ok: res.statusCode === 200, code: res.statusCode, body }))
    }
  )
  req.on('timeout', () => { req.destroy(); resolve({ ok: false, code: 0, body: 'timeout' }) })
  req.on('error', (e) => resolve({ ok: false, code: 0, body: e.message }))
  req.end()
})

// 磁盘水位：statfs 直接算，不调 df
const diskUsedPct = (path) => {
  const stat = statfsSync(path)
  return ((stat.blocks - stat.bfree) / stat.blocks) * 100
}

// 证书剩余天数：直接读 X509 的 validTo，不依赖 openssl 命令
const certDaysLeft = (pemPath) => {
  const x = new crypto.X509Certificate(readFileSync(pemPath, 'utf8'))
  return Math.floor((Date.parse(x.validTo) - Date.now()) / 86400000)
}

// 日志超限就切分，保留一份 .bak
const rotateLog = () => {
  if (!existsSync(EVENT_LOG)) return false
  const size = statSync(EVENT_LOG).size
  if (size < LOG_MAX) return false
  const bak = `${EVENT_LOG}.${new Date().toISOString().replace(/[:.]/g, '-')}.bak`
  renameSync(EVENT_LOG, bak)
  writeFileSync(EVENT_LOG, '')
  event('info', '日志已轮转', { from: size, to: bak })
  return true
}

const checks = () => {
  const out = { health: null, disk: null, cert: null }
  const used = diskUsedPct(DISK_PATH)
  out.disk = { usedPct: Number(used.toFixed(1)), limit: DISK_LIMIT, alert: used >= DISK_LIMIT }
  const days = certDaysLeft(CERT)
  out.cert = { daysLeft: days, limit: CERT_DAYS, alert: days < CERT_DAYS, notAfter: new crypto.X509Certificate(readFileSync(CERT, 'utf8')).validTo }
  return out
}

// —— 单次体检
if (ONCE) {
  const c = checks()
  const h = await probe(URL, CA)
  c.health = { ok: h.ok, code: h.code }
  rotateLog()
  for (const [k, v] of Object.entries(c)) if (v.alert) event('alert', `${k} 超阈值`, v)
  if (c.disk.alert) event('alert', '磁盘水位过高', c.disk)
  if (c.cert.alert) event('alert', '证书即将到期', c.cert)
  if (!h.ok) event('alert', '健康检查失败', c.health)
  const bad = !h.ok || c.disk.alert || c.cert.alert
  console.log(JSON.stringify({ ok: !bad, ...c }))
  process.exit(bad ? 1 : 0)
}

// —— 常驻守护：自己拉子进程，崩了/卡了就拉起
let child = null
let fails = 0
let restarts = 0
let resetting = false   // 复位进行中，避免 SIGTERM 被卡死进程忽略时重复触发
const started = Date.now()

const startChild = () => {
  child = spawn(process.execPath || 'node', ['server.mjs'], {
    cwd: ROOT,
    env: process.env,
    stdio: ['ignore', 'inherit', 'inherit']
  })
  event('info', '子进程启动', { pid: child.pid })
  child.on('exit', (code, signal) => {
    resetting = false
    event('warn', '子进程退出', { code, signal, restarts })
    if (!shuttingDown) {
      restarts += 1
      // 连续崩就退避，避免疯狂重启
      const delay = Math.min(1000 * restarts, 10000)
      setTimeout(startChild, delay)
    }
  })
}

const killChild = async (why) => {
  if (!child || child.exitCode !== null || resetting) return
  resetting = true
  event('alert', '重置子进程', { why, pid: child.pid })
  child.kill('SIGTERM')
  const pid = child.pid
  setTimeout(() => {
    try { process.kill(pid, 'SIGKILL') } catch { /* 已退出 */ }
  }, 5000)
}

let shuttingDown = false
process.on('SIGTERM', () => { shuttingDown = true; child?.kill('SIGTERM'); process.exit(0) })
process.on('SIGINT', () => { shuttingDown = true; child?.kill('SIGTERM'); process.exit(0) })

startChild()
event('info', '守护启动', { url: URL, interval: INTERVAL, fails: FAILS })

setInterval(async () => {
  const h = await probe(URL, CA)
  if (h.ok) {
    if (fails > 0) event('info', '健康恢复', { fails })
    fails = 0
  } else {
    fails += 1
    event('warn', '健康检查失败', { fails, code: h.code, body: String(h.body).slice(0, 80) })
    if (fails >= FAILS) {
      fails = 0
      await killChild('连续健康检查失败')
    }
  }
  const c = checks()
  if (c.disk.alert) event('alert', '磁盘水位过高', c.disk)
  if (c.cert.alert) event('alert', '证书即将到期', c.cert)
  rotateLog()
}, INTERVAL * 1000)

setInterval(() => event('info', '守护心跳', { restarts, uptimeSec: Math.floor((Date.now() - started) / 1000) }), 60000)
