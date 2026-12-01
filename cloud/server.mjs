// 极简“云”：云函数 + 云数据库 + 云存储，零第三方依赖，JSON 文件做持久化
// 只为验证端到端链路，不做生产设计（无并发控制、无备份、无 HTTPS）
import { createServer } from 'node:http'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const PORT = Number(process.env.PORT || 8787)
const AUTH_SECRET = process.env.AUTH_SECRET || 'demo-secret-change-me'
const TOKEN_TTL = 2 * 60 * 60 * 1000   // 2 小时
const ROOT = new URL('.', import.meta.url).pathname
const DB_FILE = join(ROOT, 'data.json')
const BLOB_DIR = join(ROOT, 'blobs')
mkdirSync(BLOB_DIR, { recursive: true })

const load = () => existsSync(DB_FILE) ? JSON.parse(readFileSync(DB_FILE, 'utf8')) : { users: {} }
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
const issue = (uid) => {
  const body = b64(JSON.stringify({ sub: uid, exp: Date.now() + TOKEN_TTL }))
  return { token: `${body}.${sign(body)}`, expiresAt: Date.now() + TOKEN_TTL, user: uid }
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
  return typeof claims.sub === 'string' ? claims.sub : null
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

  // —— 换 token：这是"身份源"的位置。演示版只认用户名，接真身份时换这里（短信/校园统一认证/OAuth）
  if (path === '/auth/token' && req.method === 'POST') {
    const body = await readJson(req)
    const uid = String(body.user || '').trim()
    if (!/^[a-z0-9_-]{3,24}$/i.test(uid)) return send(res, 400, { error: 'bad_user' })
    return send(res, 200, issue(uid))
  }

  // —— 鉴权：Bearer token，uid 从 token 推出来，不信 query 里的 user
  const auth = req.headers['authorization'] || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
  const uid = verify(token)
  if (!uid) return send(res, 401, { error: 'unauthorized', hint: '先 POST /auth/token 取 token' })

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
