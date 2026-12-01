// 极简“云”：云函数 + 云数据库 + 云存储，零第三方依赖，JSON 文件做持久化
// 只为验证端到端链路，不做生产设计（无并发控制、无备份、无 HTTPS）
import { createServer } from 'node:http'
import { createHmac, timingSafeEqual, scryptSync, randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const PORT = Number(process.env.PORT || 8787)
const AUTH_SECRET = process.env.AUTH_SECRET || 'demo-secret-change-me'
const INVITE_CODE = process.env.INVITE_CODE || 'harmony-2026'  // 注册门槛：没有邀请码就不发账号
const TOKEN_TTL = 2 * 60 * 60 * 1000   // 2 小时
const ROOT = new URL('.', import.meta.url).pathname
const DB_FILE = join(ROOT, 'data.json')
const BLOB_DIR = join(ROOT, 'blobs')
mkdirSync(BLOB_DIR, { recursive: true })

const load = () => {
  const db = existsSync(DB_FILE) ? JSON.parse(readFileSync(DB_FILE, 'utf8')) : {}
  if (!db.users) db.users = {}
  if (!db.accounts) db.accounts = {}
  return db
}
const save = (db) => writeFileSync(DB_FILE, JSON.stringify(db, null, 2))
const user = (db, u) => db.users[u] ?? (db.users[u] = { done: [], updatedAt: 0 })

const LESSONS = [
  { id: 1, title: '环境与第一个页面', minutes: 40, chapter: '基础' },
  { id: 2, title: 'Navigation 多页', minutes: 45, chapter: '基础' },
  { id: 3, title: '打卡落盘与云端同步', minutes: 50, chapter: '能力' },
  { id: 4, title: '服务卡片与打包', minutes: 60, chapter: '能力' },
  { id: 5, title: '搜索与学习统计', minutes: 40, chapter: '能力' },
  { id: 6, title: '让代码被真正校验', minutes: 30, chapter: '工程' },
]

// —— 鉴权：服务端签发 token，客户端只持有 token，不再共享一把 key
const b64 = (buf) => Buffer.from(buf).toString('base64url')
const sign = (payload) => createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url')
const issue = (uid, role) => {
  const exp = Date.now() + TOKEN_TTL
  const body = b64(JSON.stringify({ sub: uid, role, exp }))
  return { token: `${body}.${sign(body)}`, expiresAt: exp, user: uid, role }
}

// —— 口令存储：scrypt + 每账号随机盐，库里不存明文，也不存可逆密文
const hashPw = (pw, salt) => scryptSync(pw, salt, 32).toString('base64url')
const equalPw = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

// —— 登录限流：同一账号连续失败 5 次锁 60 秒，防暴力猜
const fails = new Map()
const lockedUntil = (uid) => {
  const r = fails.get(uid)
  return r && r.until > Date.now() ? r.until : 0
}
const noteFail = (uid) => {
  const r = fails.get(uid) || { count: 0, until: 0 }
  r.count += 1
  if (r.count >= 5) { r.until = Date.now() + 60 * 1000; r.count = 0 }
  fails.set(uid, r)
}
// 验签 + 过期，返回 uid；任一不过返回 null
const verify = (token) => {
  if (typeof token !== 'string' || token.indexOf('.') < 0) return null
  const i = token.lastIndexOf('.')
  const body = token.slice(0, i)
  const sig = token.slice(i + 1)
  const want = sign(body)
  if (sig.length !== want.length) return null
  if (!timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null
  let claims
  try { claims = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) } catch { return null }
  if (!claims || typeof claims.exp !== 'number' || claims.exp < Date.now()) return null
  return typeof claims.sub === 'string' ? { uid: claims.sub, role: claims.role || 'student' } : null
}

const send = (res, code, body) => {
  const data = typeof body === 'string' ? body : JSON.stringify(body)
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' })
  res.end(data)
}
const readJson = (req) => new Promise((resolve) => {
  let raw = ''
  req.on('data', c => raw += c)
  req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}) } catch { resolve({}) } })
})

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const path = url.pathname
  if (req.method === 'OPTIONS') return send(res, 204, '')
  if (path === '/health') return send(res, 200, { ok: true, ts: Date.now() })

  // —— 注册：要邀请码，密码走 scrypt 哈希，账号存库
  if (path === '/auth/register' && req.method === 'POST') {
    const body = await readJson(req)
    const uid = String(body.user || '').trim()
    const pw = String(body.password || '')
    if (String(body.invite || '') !== INVITE_CODE) return send(res, 403, { error: 'bad_invite' })
    if (!/^[a-z0-9_-]{3,24}$/i.test(uid)) return send(res, 400, { error: 'bad_user' })
    if (pw.length < 8) return send(res, 400, { error: 'weak_password', hint: '至少 8 位' })
    const db = load()
    if (db.accounts[uid]) return send(res, 409, { error: 'user_exists' })
    const salt = randomBytes(16).toString('base64url')
    db.accounts[uid] = { salt, hash: hashPw(pw, salt), role: 'student', createdAt: Date.now() }
    save(db)
    return send(res, 201, { user: uid, role: 'student' })
  }

  // —— 登录：账号 + 密码换 token。这是"身份源"的位置，接校园统一认证时换这一段
  if (path === '/auth/token' && req.method === 'POST') {
    const body = await readJson(req)
    const uid = String(body.user || '').trim()
    const pw = String(body.password || '')
    if (lockedUntil(uid) > Date.now()) {
      return send(res, 429, { error: 'locked', retryAfterMs: lockedUntil(uid) - Date.now() })
    }
    const db = load()
    const acc = db.accounts[uid]
    // 账号不存在与密码错误返回同一句，不泄漏"这个账号存不存在"
    if (!acc || !equalPw(acc.hash, hashPw(pw, acc.salt))) {
      noteFail(uid)
      return send(res, 401, { error: 'bad_credentials' })
    }
    fails.delete(uid)
    return send(res, 200, issue(uid, acc.role))
  }

  // —— 鉴权：Bearer token，uid 从 token 推出来，不信 query 里的 user
  const auth = req.headers['authorization'] || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
  const who = verify(token)
  if (!who) return send(res, 401, { error: 'unauthorized', hint: '先 POST /auth/token 取 token' })
  const uid = who.uid

  const db = load()

  // —— 云函数：课程清单 + 完成态
  if (path === '/fn/lessons' && req.method === 'POST') {
    const u = user(db, uid)
    const list = LESSONS.map(l => ({ ...l, done: u.done.includes(l.id) }))
    return send(res, 200, { requestId: `fn-${Date.now()}`, list })
  }

  // —— 云函数：切换打卡（写库 + 返回全量，保证幂等）
  if (path === '/fn/toggle' && req.method === 'POST') {
    const body = await readJson(req)
    const id = Number(body.lessonId)
    if (!Number.isInteger(id) || id < 1 || id > LESSONS.length) return send(res, 400, { error: 'bad lessonId' })
    const u = user(db, uid)
    const has = u.done.includes(id)
    u.done = has ? u.done.filter(x => x !== id) : [...u.done, id]
    u.updatedAt = Date.now()
    save(db)
    return send(res, 200, { requestId: `fn-${Date.now()}`, done: u.done, updatedAt: u.updatedAt })
  }

  // —— 云数据库：直接读一条记录
  if (path === '/db/progress' && req.method === 'GET') {
    const u = user(db, uid)
    return send(res, 200, { user: uid, done: u.done, updatedAt: u.updatedAt, total: LESSONS.length })
  }

  // —— 云存储：PUT 写对象 / GET 取对象
  if (path.startsWith('/blob/')) {
    const key = path.slice('/blob/'.length).replace(/[^a-zA-Z0-9._-]/g, '_')
    const file = join(BLOB_DIR, key)
    if (req.method === 'PUT') {
      const body = await readJson(req)
      writeFileSync(file, JSON.stringify(body, null, 2))
      return send(res, 200, { key, bytes: Buffer.byteLength(JSON.stringify(body)) })
    }
    if (req.method === 'GET') {
      if (!existsSync(file)) return send(res, 404, { error: 'not found' })
      return send(res, 200, readFileSync(file, 'utf8'))
    }
  }

  send(res, 404, { error: 'no route', path })
})

server.listen(PORT, () => console.log(`cloud listening on :${PORT}`))
