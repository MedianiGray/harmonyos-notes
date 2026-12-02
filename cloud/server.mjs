// 极简“云”：云函数 + 云数据库 + 云存储 + 身份层，零第三方依赖
// 身份层刻意与 AGC 同构：非对称签名的 access/refresh 双 token、会话表、版本号吊销
// 仍不做生产设计（单进程、JSON 文件、无并发控制、无 HTTPS）
import { createServer } from 'node:http'
import { createServer as createTlsServer } from 'node:https'
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, readdirSync, unlinkSync,
  openSync, writeSync, closeSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, dirname, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import crypto from 'node:crypto'

const PORT = Number(process.env.PORT || 8787)
const INVITE_CODE = process.env.INVITE_CODE || 'harmony-2026'
const ACCESS_TTL = Number(process.env.ACCESS_TTL || 15 * 60 * 1000)          // 15 分钟
const REFRESH_TTL = Number(process.env.REFRESH_TTL || 7 * 24 * 3600 * 1000)  // 7 天
const ROOT = new URL('.', import.meta.url).pathname
// 目录可配：多副本实验要让两个进程指向同一份库，否则测不出"双写"
const DB_FILE = process.env.DB_FILE || join(ROOT, 'data.json')
// 锁不放数据目录：备份、演练沙箱、整目录拷贝都会把锁文件一起带走，
// 于是新实例读到的是"别人的活 pid"，误判成"已有实例在跑"。放在临时目录、按数据目录绝对路径命名。
const LOCK_FILE = join(tmpdir(), 'harmony-cloud-' +
  crypto.createHash('sha256').update(resolve(DB_FILE)).digest('hex').slice(0, 12) + '.lock')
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

const normalize = (db) => {
  if (!db.users) db.users = {}
  if (!db.accounts) db.accounts = {}
  if (!db.sessions) db.sessions = {}
  // 兼容旧库：老账号没有 tokenVersion，补 0，否则版本号 +1 会变 NaN
  for (const acc of Object.values(db.accounts)) if (typeof acc.tokenVersion !== 'number') acc.tokenVersion = 0
  // 会话过期清理：refresh 过期后会话没有保留价值，否则列表会无限变长
  const t = Date.now()
  for (const [sid, sess] of Object.entries(db.sessions)) {
    // 过期会话、以及指向已删账号的孤儿会话，都没有保留价值
    if (typeof sess.expireAt !== 'number' || sess.expireAt < t || !db.accounts[sess.user]) delete db.sessions[sid]
  }
  return db
}

// —— 分片存储：users 按 uid 的 sha256 前两位散到 256 个文件，落盘只写脏片
// 动机：单 JSON 每次落盘都要序列化整库（50k 用户 6.9 MB、69 ms/次），
// 分片后一次只写被改到的那一片（约 150 个用户、几十 KB）。
const STORE_DIR = process.env.STORE_DIR || join(ROOT, 'store')
const SHARD_RE = /^users-([0-9a-f]{2})\.json$/
const shardOf = (uid) => crypto.createHash('sha256').update(String(uid)).digest('hex').slice(0, 2)
const shardFile = (k) => join(STORE_DIR, `users-${k}.json`)
const dirtyShards = new Set()
let coreDirty = false
let shardIndex = new Map()
const indexAdd = (uid) => { const k = shardOf(uid); let s = shardIndex.get(k); if (!s) { s = new Set(); shardIndex.set(k, s) } s.add(uid) }
const indexDel = (uid) => { const s = shardIndex.get(shardOf(uid)); if (s) s.delete(uid) }

// 原子写：先写 .tmp 再 rename，进程被杀也不会留下半个 JSON
const saveRaw = (db) => {
  const tmp = `${DB_FILE}.tmp`
  writeFileSync(tmp, JSON.stringify(db, null, 2))
  renameSync(tmp, DB_FILE)
}

// 对照开关：置 1 退回「单文件、每次 save 立即全量写、读也写」的旧行为，只为 A/B 复现用
const LEGACY_DB = process.env.BENCH_LEGACY === '1'
if (LEGACY_DB) console.warn('[db] BENCH_LEGACY=1：已退回旧落盘行为（仅用于对照）')

const coreOf = (db = DB) => LEGACY_DB
  ? { users: db.users, accounts: db.accounts, sessions: db.sessions }
  : { accounts: db.accounts, sessions: db.sessions }

const readShards = (db) => {
  mkdirSync(STORE_DIR, { recursive: true })
  let n = 0
  for (const f of readdirSync(STORE_DIR).filter((x) => SHARD_RE.test(x))) {
    const p = join(STORE_DIR, f)
    try {
      const part = JSON.parse(readFileSync(p, 'utf8'))
      for (const [uid, v] of Object.entries(part || {})) { db.users[uid] = v; n += 1 }
    } catch (e) {
      const bad = `${p}.bad-${Date.now()}`
      try { renameSync(p, bad) } catch (e2) { console.error('[db] 分片隔离失败：' + e2.message) }
      console.error(`[db] 分片 ${f} 损坏（${e.message}），已隔离；该片用户进度需从备份补`)
    }
  }
  return n
}

const writeShard = (k, db = DB) => {
  mkdirSync(STORE_DIR, { recursive: true })
  const subset = {}
  for (const uid of (shardIndex.get(k) || [])) { const v = db.users[uid]; if (v) subset[uid] = v }
  const p = shardFile(k), tmp = `${p}.tmp`
  writeFileSync(tmp, JSON.stringify(subset, null, 2))
  renameSync(tmp, p)
}

let flushTimer = null
let flushCount = 0
const flushNow = () => {
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = null }
  if (LEGACY_DB) { saveRaw(DB); flushCount += 1; return true }
  if (!coreDirty && dirtyShards.size === 0) return false
  if (coreDirty) { saveRaw(coreOf()); coreDirty = false }
  for (const k of dirtyShards) writeShard(k)
  dirtyShards.clear()
  flushCount += 1
  return true
}
// 低频写（注册/登录/登出/改密/注销）：账号与会话，立即落盘
const saveNow = () => { coreDirty = true; flushNow() }
// 高频写（打卡进度）：只标脏片，30 ms 合并一次
const save = () => {
  if (LEGACY_DB) { saveNow(); return }
  if (!coreDirty && dirtyShards.size === 0) return
  if (flushTimer) return
  flushTimer = setTimeout(() => { flushTimer = null; try { flushNow() } catch (e) { console.error('[db] 落盘失败：' + e.message) } }, 30)
}
const markUser = (uid) => {
  if (LEGACY_DB) { saveNow(); return }
  // 必须先登记到片索引：writeShard 是按 shardIndex 里的 uid 反查 DB.users 再拼片内数据。
  // 只标脏不登记，新用户第一次落盘会写出一个空对象——内存里有、磁盘上没有，重启即丢。
  indexAdd(uid)
  dirtyShards.add(shardOf(uid))
  save()
}

// 从 backups 回退最近一份能解开的 data.json，并把 store/ 分片一起还原
const recoverFromBackup = () => {
  const dir = join(ROOT, 'backups')
  if (!existsSync(dir)) return null
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.tgz')).sort().reverse()) {
    const p = join(dir, f)
    const r = spawnSync('tar', ['xzf', p, '-O', 'data.json'], { encoding: 'utf8' })
    if (r.status !== 0 || !r.stdout || r.stdout.trim().length < 2) {
      console.error(`[db] 备份 ${f} 无法解包`)
      continue
    }
    try {
      const base = JSON.parse(r.stdout)
      const list = spawnSync('tar', ['tzf', p], { encoding: 'utf8' })
      const hasStore = (list.stdout || '').split('\n').some((x) => x.replace(/^\.\//, '').startsWith('store/'))
      if (hasStore) {
        const x = spawnSync('tar', ['xzf', p, '-C', ROOT, 'store'], { encoding: 'utf8' })
        if (x.status !== 0) console.error('[db] 分片还原失败：' + (x.stderr || '').slice(0, 120))
      }
      console.error(`[db] 已从备份回退：${f}${hasStore ? '（含分片）' : '（无分片）'}`)
      return normalize(base)
    } catch (e) {
      console.error(`[db] 备份 ${f} 内容无法解析：${e.message}`)
    }
  }
  return null
}

// 启动即读库。坏档绝不静默：先隔离留证，再尝试回退备份，最后才空库启动
const load = () => {
  mkdirSync(STORE_DIR, { recursive: true })
  let base = {}
  if (existsSync(DB_FILE)) {
    try {
      base = JSON.parse(readFileSync(DB_FILE, 'utf8'))
    } catch (e) {
      const bad = `${DB_FILE}.bad-${Date.now()}`
      try { renameSync(DB_FILE, bad) } catch (e2) { console.error('[db] 隔离失败：' + e2.message) }
      console.error(`[db] data.json 损坏（${e.message}），已隔离到 ${bad}`)
      const rec = recoverFromBackup()
      if (rec) {
        base = rec
        try { saveRaw(coreOf(rec)); console.error('[db] recovered: data.json 已由备份重建') } catch (e3) { console.error('[db] 重建失败：' + e3.message) }
        return rec
      }
      console.error('[db] 无可用备份，以空库启动——账号需重新注册')
    }
  }
  const db = normalize(base)
  if (!LEGACY_DB) {
    if (base.users && Object.keys(base.users).length) db.__inline = Object.keys(base.users)
    readShards(db)
  }
  return db
}
// 单份内存库：请求之间不再各自 load() 一份快照，否则并发会互相覆盖（丢更新）
let DB = load()
shardIndex = new Map()
for (const uid of Object.keys(DB.users)) indexAdd(uid)
if (DB.__inline) {
  // 首次迁移：data.json 里还躺着 users，写出分片后 core 重写（不再含 users）
  for (const uid of DB.__inline) dirtyShards.add(shardOf(uid))
  coreDirty = true
  try {
    flushNow()
    console.error(`[db] 已把 ${DB.__inline.length} 个内联用户迁到分片存储`)
  } catch (e) { console.error('[db] 迁移落盘失败：' + e.message) }
  delete DB.__inline
}
const user = (db, u) => {
  const x = db.users[u] ?? (db.users[u] = { done: [], updatedAt: 0, rev: 0 })
  if (typeof x.rev !== 'number') x.rev = 0
  return x
}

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
  if (path === '/health') return send(res, 200, { ok: true, ts: Date.now(), kid: KID, flushes: flushCount })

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
    saveNow()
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
    saveNow()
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
    saveNow()
    return send(res, 200, pair)
  }

  // —— 登出：删会话，该设备 refresh 立即失效
  if (path === '/auth/logout' && req.method === 'POST') {
    const c = openToken(String((await readJson(req)).refresh || ''))
    if (c && c.sid) { delete DB.sessions[c.sid]; saveNow() }
    return send(res, 200, { ok: true })
  }

  // —— 全设备下线：版本号 +1，已发 token 一夜作废（换密码/丢设备时用）
  if (path === '/auth/revoke-all' && req.method === 'POST') {
    const db = DB
    const who = checkAccess(db, String((await readJson(req)).access || ''))
    if (!who) return send(res, 401, { error: 'unauthorized' })
    db.accounts[who.uid].tokenVersion += 1
    for (const [sid, s] of Object.entries(db.sessions)) if (s.user === who.uid) delete db.sessions[sid]
    saveNow()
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
    saveNow()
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
    saveNow()
    return send(res, 200, { ok: true, sid, self: sid === who.sid })
  }

  // —— 会话列表：哪些设备还连着
  if (path === '/auth/sessions' && req.method === 'GET') {
    const db = DB
    const who = checkAccess(db, bearer(req))
    if (!who) return send(res, 401, { error: 'unauthorized' })
    saveNow()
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
    indexDel(who.uid)
    markUser(who.uid)
    delete db.accounts[who.uid]
    fails.delete(who.uid)

    let blobsCleared = 0
    const prefix = `${who.uid}-`
    for (const f of readdirSync(BLOB_DIR)) {
      if (f.startsWith(prefix)) { unlinkSync(join(BLOB_DIR, f)); blobsCleared += 1 }
    }
    saveNow()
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
  // 这里原本每次请求都落一次盘（为了把 lastSeen 写进去）。鉴权是每个请求都要过的路，
  // 等于把「一次全量序列化」摊到每个 API 调用上。lastSeen 只是展示用，丢掉几十毫秒不影响正确性。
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
    u.rev = (u.rev || 0) + 1
    markUser(uid)
    return send(res, 200, { requestId: `fn-${Date.now()}`, done: u.done, updatedAt: u.updatedAt, rev: u.rev })
  }

  if (path === '/db/progress' && req.method === 'GET') {
    // 纯读不落盘：只有「新用户首次建档」才是写事件。之前每次 GET 都 save()，
    // 客户端进一次详情页就重写全库，等于把读放大成一次全量序列化。
    const existed = !!db.users[uid]
    const u = user(db, uid)
    if (!existed || LEGACY_DB) markUser(uid)
    return send(res, 200, { user: uid, done: u.done, updatedAt: u.updatedAt, total: LESSONS.length, rev: u.rev })
  }

  if (path === '/db/progress' && req.method === 'PUT') {
    const body = await readJson(req)
    const u = user(db, uid)
    const incoming = Array.isArray(body.done) ? body.done.map(Number).filter(n => Number.isFinite(n)) : []
    const base = Number(body.baseRev)
    // 老客户端不带 baseRev：直接覆盖，保持向后兼容
    if (!Number.isFinite(base)) {
      u.done = [...new Set(incoming)].sort((a, b) => a - b)
      u.updatedAt = Date.now()
      u.rev = (u.rev || 0) + 1
      markUser(uid)
      return send(res, 200, { done: u.done, rev: u.rev, updatedAt: u.updatedAt })
    }
    if (base !== u.rev) {
      // 断言失败：别人已经改过。回服务端最新快照，让客户端合并后重试
      return send(res, 409, { error: 'conflict', done: u.done, rev: u.rev, updatedAt: u.updatedAt })
    }
    u.done = [...new Set(incoming)].sort((a, b) => a - b)
    u.updatedAt = Date.now()
    u.rev = (u.rev || 0) + 1
    markUser(uid)
    return send(res, 200, { done: u.done, rev: u.rev, updatedAt: u.updatedAt })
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

  // —— 运维口：显式冲刷 + 运行态体检（合并写把崩溃窗口变成已知量，得能问出来）
  if (path === '/flush' && req.method === 'POST') {
    const wrote = flushNow()
    return send(res, 200, { flushed: wrote, flushes: flushCount, dbBytes: existsSync(DB_FILE) ? readFileSync(DB_FILE).length : 0 })
  }
  if (path === '/stats' && req.method === 'GET') {
    return send(res, 200, {
      users: Object.keys(DB.users).length, accounts: Object.keys(DB.accounts).length,
      sessions: Object.keys(DB.sessions).length, flushes: flushCount, dirty,
      dbBytes: existsSync(DB_FILE) ? readFileSync(DB_FILE).length : 0
    })
  }

  return send(res, 404, { error: 'no_route', path })
})

// 运行期会话清理：normalize() 只在启动时跑一次，长跑进程里过期会话会一直躺着。
// 每 60 s 扫一遍，真的删到东西才落盘。
const sweep = () => {
  const t = Date.now(); let n = 0
  for (const [sid, s] of Object.entries(DB.sessions)) {
    if (typeof s.expireAt !== 'number' || s.expireAt < t || !DB.accounts[s.user]) { delete DB.sessions[sid]; n += 1 }
  }
  if (n) { coreDirty = true; save() }
  return n
}
setInterval(sweep, 60 * 1000).unref()
// 被正常终止时先冲刷，别让最后 30 ms 的变更躺在内存里
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { try { flushNow() } finally { process.exit(0) } })

// —— 单写者锁：这层是"单进程 + 内存态 + 整片覆盖写"，两个进程共享一份库必然互相覆盖。
// 与其让它静默丢数据，不如第二个进程直接起不来。宁可启动失败，不可双写坏库。
const LOCK_ON = process.env.REPLICA_LOCK !== '0'
const pidAlive = (pid) => {
  if (!Number.isFinite(pid) || pid <= 0) return false
  try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' }
}
const takeLock = () => {
  if (!LOCK_ON) { console.warn('[lock] REPLICA_LOCK=0：未取单写者锁（仅供多副本实验，勿用于生产）'); return }
  mkdirSync(dirname(LOCK_FILE), { recursive: true })
  for (let i = 0; i < 3; i++) {
    try {
      const fd = openSync(LOCK_FILE, 'wx')
      writeSync(fd, String(process.pid))
      closeSync(fd)
      return
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
      let old = 0
      try { old = Number(readFileSync(LOCK_FILE, 'utf8')) } catch (e2) { old = 0 }
      // pid 活着还要看它是不是本层的 server：pid 会被系统复用，只判存活会误拒无关进程
      let cmd = ''
      try { cmd = readFileSync(`/proc/${old}/cmdline`, 'utf8') } catch (e) { cmd = '' }
      if (pidAlive(old) && old !== process.pid && (cmd === '' || cmd.indexOf('server.mjs') >= 0)) {
        console.error(`[lock] 另一个实例正在使用同一份库（pid=${old}，锁文件 ${LOCK_FILE}）。` +
          '拒绝启动：本层是单写者模型，双写会互相覆盖。')
        process.exit(2)
      }
      // 上一个进程被强杀留下的僵尸锁：接管
      console.warn(`[lock] 接管僵尸锁（pid=${old || '?'} 已不存在）`)
      try { unlinkSync(LOCK_FILE) } catch (e3) { /* 竞争下别人先删了 */ }
    }
  }
  console.error('[lock] 连续三次拿不到锁，退出')
  process.exit(2)
}
const releaseLock = () => {
  if (!LOCK_ON) return
  try { if (Number(readFileSync(LOCK_FILE, 'utf8')) === process.pid) unlinkSync(LOCK_FILE) } catch (e) { /* 已被接管 */ }
}
takeLock()
process.on('exit', releaseLock)

server.listen(PORT, () => console.log(`cloud listening on :${PORT} kid=${KID}`))

// —— HTTPS：自签 CA 签出的服务端证书，客户端只信这张 CA（证书固定），不买证书也能闭环
const TLS_PORT = Number(process.env.TLS_PORT || 8443)
const CERT = join(ROOT, 'tls', 'server.pem')
const KEY = join(ROOT, 'tls', 'server.key')
if (existsSync(CERT) && existsSync(KEY)) {
  const tls = createTlsServer({ cert: readFileSync(CERT), key: readFileSync(KEY) }, server.listeners('request')[0])
  // 端口被占时别让整个进程崩掉：HTTP 侧可能还在服务，报清楚是哪一侧冲突
  tls.on('error', (e) => console.error(`[tls] ${TLS_PORT} 监听失败：${e.code || e.message}`))
  tls.listen(TLS_PORT, () => console.log(`cloud tls on :${TLS_PORT} (self-signed CA)`))
}
