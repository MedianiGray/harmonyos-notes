// 极简“云”：云函数 + 云数据库 + 云存储 + 身份层，零第三方依赖
// 身份层刻意与 AGC 同构：非对称签名的 access/refresh 双 token、会话表、版本号吊销
// 仍不做生产设计（单进程、JSON 文件、无并发控制、无 HTTPS）
import { createServer } from 'node:http'
import { createServer as createTlsServer } from 'node:https'
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, readdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import crypto from 'node:crypto'

const PORT = Number(process.env.PORT || 8787)
const INVITE_CODE = process.env.INVITE_CODE || 'harmony-2026'
const ACCESS_TTL = Number(process.env.ACCESS_TTL || 15 * 60 * 1000)          // 15 分钟
const REFRESH_TTL = Number(process.env.REFRESH_TTL || 7 * 24 * 3600 * 1000)  // 7 天
const ROOT = new URL('.', import.meta.url).pathname
const DB_FILE = join(ROOT, 'data.json')
const BLOB_DIR = join(ROOT, 'blobs')
const KEY_DIR = join(ROOT, 'keys')
mkdirSync(BLOB_DIR, { recursive: true })
mkdirSync(KEY_DIR, { recursive: true })

// —— 签名密钥：首启自生成 Ed25519 并落盘，kid 取公钥指纹前 8 位（为日后轮换留位）
const loadKeys = () => {
  const privFile = join(KEY_DIR, 'ed25519.pem')
  const pubFile = join(KEY_DIR, 'ed25519.pub.pem')
  if (existsSync(privFile) && existsSync(pubFile)) {
    return { privateKey: readFileSync(privFile, 'utf8'), publicKey: readFileSync(pubFile, 'utf8') }
  }
  const pair = crypto.generateKeyPairSync('ed25519')
  const privPem = pair.privateKey.export({ type: 'pkcs8', format: 'pem' })
  const pubPem = pair.publicKey.export({ type: 'spki', format: 'pem' })
  writeFileSync(privFile, privPem, { mode: 0o600 })
  writeFileSync(pubFile, pubPem)
  return { privateKey: privPem, publicKey: pubPem }
}
const KEYS = loadKeys()
const KID = crypto.createHash('sha256').update(KEYS.publicKey).digest('hex').slice(0, 8)
const PRIV = crypto.createPrivateKey(KEYS.privateKey)

const b64 = (buf) => Buffer.from(buf).toString('base64url')
// 签的只是 claims 本身：验签方拿公钥即可独立验证，不需要共享任何秘密
const seal = (claims) => {
  const body = b64(JSON.stringify(claims))
  const sig = crypto.sign(null, Buffer.from(body), PRIV).toString('base64url')
  return `${body}.${sig}`
}
const openToken = (token) => {
  if (typeof token !== 'string' || token.indexOf('.') < 0) return null
  const i = token.lastIndexOf('.')
  const body = token.slice(0, i)
  const sig = token.slice(i + 1)
  try {
    const ok = crypto.verify(null, Buffer.from(body), crypto.createPublicKey(KEYS.publicKey), Buffer.from(sig, 'base64url'))
    if (!ok) return null
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
  } catch { return null }
}

const load = () => {
  const db = existsSync(DB_FILE) ? JSON.parse(readFileSync(DB_FILE, 'utf8')) : {}
  if (!db.users) db.users = {}
  if (!db.accounts) db.accounts = {}
  if (!db.sessions) db.sessions = {}
  // 兼容旧库：老账号没有 tokenVersion，补 0，否则版本号 +1 会变 NaN
  for (const acc of Object.values(db.accounts)) if (typeof acc.tokenVersion !== 'number') acc.tokenVersion = 0
  // 会话过期清理：refresh 过期后会话没有保留价值，否则列表会无限变长
  const t = Date.now()
  for (const [sid, sess] of Object.entries(db.sessions)) {
    if (typeof sess.expireAt !== 'number' || sess.expireAt < t) delete db.sessions[sid]
  }
  return db
}
// 原子写：先写 .tmp 再 rename，进程被杀也不会留下半个 JSON
const save = (db) => {
  const tmp = `${DB_FILE}.tmp`
  writeFileSync(tmp, JSON.stringify(db, null, 2))
  renameSync(tmp, DB_FILE)
}
// 单份内存库：请求之间不再各自 load() 一份快照，否则并发会互相覆盖（丢更新）
let DB = load()
const user = (db, u) => db.users[u] ?? (db.users[u] = { done: [], updatedAt: 0 })

const LESSONS = [
  { id: 1, title: '环境与第一个页面', minutes: 40, chapter: '基础' },
  { id: 2, title: 'Navigation 多页', minutes: 45, chapter: '基础' },
  { id: 3, title: '打卡落盘与云端同步', minutes: 50, chapter: '能力' },
  { id: 4, title: '服务卡片与打包', minutes: 60, chapter: '能力' },
  { id: 5, title: '搜索与学习统计', minutes: 40, chapter: '能力' },
  { id: 6, title: '让代码被真正校验', minutes: 30, chapter: '工程' },
]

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

// —— 口令：scrypt + 每账号随机盐
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('base64url')
const equalPw = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))

// —— 登录限流：同账号连错 5 次锁 60 秒
const fails = new Map()
const lockedUntil = (uid) => { const r = fails.get(uid); return r && r.until > Date.now() ? r.until : 0 }
const noteFail = (uid) => {
  const r = fails.get(uid) || { count: 0, until: 0 }
  r.count += 1
  if (r.count >= 5) { r.until = Date.now() + 60 * 1000; r.count = 0 }
  fails.set(uid, r)
}

const newId = (n = 12) => crypto.randomBytes(n).toString('base64url')
const issuePair = (db, uid, role, sid, device, ip) => {
  const acc = db.accounts[uid]
  const sidNow = sid || newId()
  const jti = newId()
  db.sessions[sidNow] = {
    user: uid, jti, device: String(device || 'unknown').slice(0, 32),
    ip: String(ip || '').slice(0, 45),
    createdAt: db.sessions[sidNow] ? db.sessions[sidNow].createdAt : Date.now(), lastSeen: Date.now(),
    expireAt: Date.now() + REFRESH_TTL
  }
  const exp = Date.now() + ACCESS_TTL
  const accessToken = seal({ sub: uid, role, ver: acc.tokenVersion, sid: sidNow, typ: 'access', kid: KID, iat: Date.now(), exp })
  const refreshToken = seal({ sub: uid, ver: acc.tokenVersion, sid: sidNow, jti, typ: 'refresh', kid: KID, iat: Date.now(), exp: Date.now() + REFRESH_TTL })
  return { accessToken, refreshToken, expiresAt: exp, user: uid, role, sid: sidNow }
}

// access 校验：签名 → 类型 → 过期 → 账号在 → 版本未吊销 → 会话在（登出即失效）
const checkAccess = (db, token) => {
  const c = openToken(token)
  if (!c || c.typ !== 'access' || c.exp < Date.now() || c.kid !== KID) return null
  const acc = db.accounts[c.sub]
  if (!acc || acc.tokenVersion !== c.ver) return null
  const s = db.sessions[c.sid]
  if (!s) return null
  s.lastSeen = Date.now()
  return { uid: c.sub, role: c.role, sid: c.sid }
}
const bearer = (req) => (req.headers['authorization'] || '').replace(/^Bearer /, '')

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const path = url.pathname
  if (req.method === 'OPTIONS') return send(res, 204, '')
  if (path === '/health') return send(res, 200, { ok: true, ts: Date.now(), kid: KID })

  // —— 公钥：任何人可下载并独立验签，这是“可验证凭据”，不是共享秘密
  if (path === '/auth/pubkey') {
    return send(res, 200, { kid: KID, alg: 'Ed25519', publicKey: KEYS.publicKey })
  }

  // —— 注册：邀请码 + 口令哈希
  if (path === '/auth/register' && req.method === 'POST') {
    const body = await readJson(req)
    const uid = String(body.user || '').trim()
    const pw = String(body.password || '')
    if (String(body.invite || '') !== INVITE_CODE) return send(res, 403, { error: 'bad_invite' })
    if (!/^[a-z0-9_-]{3,24}$/i.test(uid)) return send(res, 400, { error: 'bad_user' })
    if (pw.length < 8) return send(res, 400, { error: 'weak_password' })
    const db = DB
    if (db.accounts[uid]) return send(res, 409, { error: 'user_exists' })
    const salt = crypto.randomBytes(16).toString('base64url')
    db.accounts[uid] = { salt, hash: hashPw(pw, salt), role: 'student', tokenVersion: 0, createdAt: Date.now() }
    save(db)
    return send(res, 201, { user: uid, role: 'student' })
  }

  // —— 登录：账号 + 密码 → 双 token
  if (path === '/auth/token' && req.method === 'POST') {
    const body = await readJson(req)
    const uid = String(body.user || '').trim()
    const pw = String(body.password || '')
    if (lockedUntil(uid) > Date.now()) return send(res, 429, { error: 'locked', retryAfterMs: lockedUntil(uid) - Date.now() })
    const db = DB
    const acc = db.accounts[uid]
    if (!acc || !equalPw(acc.hash, hashPw(pw, acc.salt))) {
      noteFail(uid)
      return send(res, 401, { error: 'bad_credentials' })
    }
    fails.delete(uid)
    const pair = issuePair(db, uid, acc.role, null, body.device, req.socket.remoteAddress)
    save(db)
    return send(res, 200, pair)
  }

  // —— 刷新：旧 refresh 用过即作废（jti 轮换），截获后无法重复使用
  if (path === '/auth/refresh' && req.method === 'POST') {
    const c = openToken(String((await readJson(req)).refresh || ''))
    if (!c || c.typ !== 'refresh' || c.exp < Date.now()) return send(res, 401, { error: 'bad_refresh' })
    const db = DB
    const acc = db.accounts[c.sub]
    const s = db.sessions[c.sid]
    if (!acc || acc.tokenVersion !== c.ver || !s || s.jti !== c.jti) return send(res, 401, { error: 'refresh_revoked' })
    const pair = issuePair(db, c.sub, acc.role, c.sid, s.device, req.socket.remoteAddress)
    save(db)
    return send(res, 200, pair)
  }

  // —— 登出：删会话，该设备 refresh 立即失效
  if (path === '/auth/logout' && req.method === 'POST') {
    const c = openToken(String((await readJson(req)).refresh || ''))
    if (c && c.sid) { delete DB.sessions[c.sid]; save(DB) }
    return send(res, 200, { ok: true })
  }

  // —— 全设备下线：版本号 +1，已发 token 一夜作废（换密码/丢设备时用）
  if (path === '/auth/revoke-all' && req.method === 'POST') {
    const db = DB
    const who = checkAccess(db, String((await readJson(req)).access || ''))
    if (!who) return send(res, 401, { error: 'unauthorized' })
    db.accounts[who.uid].tokenVersion += 1
    for (const [sid, s] of Object.entries(db.sessions)) if (s.user === who.uid) delete db.sessions[sid]
    save(db)
    return send(res, 200, { ok: true, user: who.uid, tokenVersion: db.accounts[who.uid].tokenVersion })
  }

  // —— 改密：验旧密 → 换盐重哈希 → 版本号 +1 且删全部会话（所有设备强制重登）
  if (path === '/auth/password' && req.method === 'POST') {
    const db = DB
    const who = checkAccess(db, bearer(req))
    if (!who) return send(res, 401, { error: 'unauthorized' })
    const body = await readJson(req)
    const acc = db.accounts[who.uid]
    if (!equalPw(acc.hash, hashPw(String(body.oldPassword || ''), acc.salt))) {
      return send(res, 401, { error: 'bad_credentials' })
    }
    const next = String(body.newPassword || '')
    if (next.length < 8) return send(res, 400, { error: 'weak_password' })
    const salt = crypto.randomBytes(16).toString('base64url')
    acc.salt = salt
    acc.hash = hashPw(next, salt)
    acc.tokenVersion += 1
    let cleared = 0
    for (const [sid, sess] of Object.entries(db.sessions)) {
      if (sess.user === who.uid) { delete db.sessions[sid]; cleared += 1 }
    }
    save(db)
    return send(res, 200, { ok: true, tokenVersion: acc.tokenVersion, sessionsCleared: cleared })
  }

  // —— 踢指定设备：只能踢自己的会话，踢当前会话等于登出自己
  if (path === '/auth/sessions/revoke' && req.method === 'POST') {
    const db = DB
    const who = checkAccess(db, bearer(req))
    if (!who) return send(res, 401, { error: 'unauthorized' })
    const sid = String((await readJson(req)).sid || '')
    const s = db.sessions[sid]
    if (!s || s.user !== who.uid) return send(res, 404, { error: 'no_such_session' })
    delete db.sessions[sid]
    save(db)
    return send(res, 200, { ok: true, sid, self: sid === who.sid })
  }

  // —— 会话列表：哪些设备还连着
  if (path === '/auth/sessions' && req.method === 'GET') {
    const db = DB
    const who = checkAccess(db, bearer(req))
    if (!who) return send(res, 401, { error: 'unauthorized' })
    save(db)
    const list = Object.entries(db.sessions)
      .filter(([, s]) => s.user === who.uid)
      .map(([sid, s]) => ({ sid, device: s.device, ip: s.ip, createdAt: s.createdAt, lastSeen: s.lastSeen, current: sid === who.sid }))
    return send(res, 200, { user: who.uid, count: list.length, list })
  }

  // —— 注销账号：验口令 + 显式确认 → 账号、会话、进度、对象存储一次清干净
  // 注销是不可逆操作，所以不做"凭 access 直接删"：access 可能是被劫持的
  if (path === '/account/delete' && req.method === 'POST') {
    const db = DB
    const who = checkAccess(db, bearer(req))
    if (!who) return send(res, 401, { error: 'unauthorized' })
    const body = await readJson(req)
    const acc = db.accounts[who.uid]
    if (!equalPw(acc.hash, hashPw(String(body.password || ''), acc.salt))) {
      return send(res, 401, { error: 'bad_credentials' })
    }
    if (body.confirm !== true) return send(res, 400, { error: 'confirm_required' })

    let sessionsCleared = 0
    for (const [sid, sess] of Object.entries(db.sessions)) {
      if (sess.user === who.uid) { delete db.sessions[sid]; sessionsCleared += 1 }
    }
    const hadProgress = Boolean(db.users[who.uid])
    delete db.users[who.uid]
    delete db.accounts[who.uid]
    fails.delete(who.uid)

    let blobsCleared = 0
    const prefix = `${who.uid}-`
    for (const f of readdirSync(BLOB_DIR)) {
      if (f.startsWith(prefix)) { unlinkSync(join(BLOB_DIR, f)); blobsCleared += 1 }
    }
    save(db)
    return send(res, 200, {
      ok: true, deleted: {
        account: who.uid, sessions: sessionsCleared,
        progress: hadProgress, blobs: blobsCleared
      }
    })
  }

  // —— 以下业务接口统一 Bearer
  const db = DB
  const who = checkAccess(db, bearer(req))
  if (!who) return send(res, 401, { error: 'unauthorized', hint: 'Bearer <accessToken>' })
  save(db)
  const uid = who.uid

  if (path === '/fn/lessons' && req.method === 'POST') {
    const u = user(db, uid)
    const list = LESSONS.map(l => ({ ...l, done: u.done.includes(l.id) }))
    return send(res, 200, { requestId: `fn-${Date.now()}`, list })
  }

  if (path === '/fn/toggle' && req.method === 'POST') {
    const body = await readJson(req)
    const id = Number(body.lessonId)
    const u = user(db, uid)
    u.done = u.done.includes(id) ? u.done.filter(x => x !== id) : [...u.done, id].sort((a, b) => a - b)
    u.updatedAt = Date.now()
    save(db)
    return send(res, 200, { requestId: `fn-${Date.now()}`, done: u.done, updatedAt: u.updatedAt })
  }

  if (path === '/db/progress' && req.method === 'GET') {
    const u = user(db, uid)
    save(db)
    return send(res, 200, { user: uid, done: u.done, updatedAt: u.updatedAt, total: LESSONS.length })
  }

  if (path.startsWith('/blob/')) {
    const key = path.slice('/blob/'.length).replace(/[^a-z0-9_-]/gi, '')
    const file = join(BLOB_DIR, `${uid}-${key}`)
    if (req.method === 'PUT') {
      const raw = await new Promise((resolve) => { let d = ''; req.on('data', c => d += c); req.on('end', () => resolve(d)) })
      writeFileSync(file, raw)
      return send(res, 200, { key, bytes: raw.length })
    }
    if (req.method === 'GET') {
      if (!existsSync(file)) return send(res, 404, { error: 'not_found' })
      return send(res, 200, readFileSync(file, 'utf8'))
    }
  }

  return send(res, 404, { error: 'no_route', path })
})

server.listen(PORT, () => console.log(`cloud listening on :${PORT} kid=${KID}`))

// —— HTTPS：自签 CA 签出的服务端证书，客户端只信这张 CA（证书固定），不买证书也能闭环
const TLS_PORT = Number(process.env.TLS_PORT || 8443)
const CERT = join(ROOT, 'tls', 'server.pem')
const KEY = join(ROOT, 'tls', 'server.key')
if (existsSync(CERT) && existsSync(KEY)) {
  createTlsServer({ cert: readFileSync(CERT), key: readFileSync(KEY) }, server.listeners('request')[0])
    .listen(TLS_PORT, () => console.log(`cloud tls on :${TLS_PORT} (self-signed CA)`))
}
