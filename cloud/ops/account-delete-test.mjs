// 注销账号端到端：造数据 → 拒绝分支 → 真注销 → 旧凭据全废 → 同名可重注且无残留 → 邻居不受影响
import https from 'node:https'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const BASE = process.env.BASE || 'https://127.0.0.1:8443'
const CA = readFileSync(new URL('../tls/ca.pem', import.meta.url))
const BLOB_DIR = new URL('../blobs/', import.meta.url)
const INVITE = process.env.INVITE_CODE || 'harmony-2026'

const call = (method, path, body, token) => new Promise((resolve, reject) => {
  const u = new URL(BASE + path)
  const data = body === undefined ? null : JSON.stringify(body)
  const req = https.request(u, {
    method, ca: CA,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(data ? { 'content-length': Buffer.byteLength(data) } : {})
    }
  }, (res) => {
    let raw = ''
    res.on('data', c => raw += c)
    res.on('end', () => {
      let json = null
      try { json = raw ? JSON.parse(raw) : null } catch { }
      resolve({ status: res.statusCode, json })
    })
  })
  req.on('error', reject)
  if (data) req.write(data)
  req.end()
})

let pass = 0, fail = 0
const check = (name, cond, detail = '') => {
  if (cond) { pass++; console.log(`PASS  ${name}`) }
  else { fail++; console.log(`FAIL  ${name}  ${detail}`) }
}

const run = async () => {
  const ts = Date.now().toString(36)
  const uid = `del_${ts}`
  const pw = 'delete-me-2026'
  const neighbor = `nbr_${ts}`

  let r = await call('POST', '/auth/register', { user: uid, password: pw, invite: INVITE })
  check('注册待注销账号', r.status === 201, JSON.stringify(r))
  r = await call('POST', '/auth/register', { user: neighbor, password: pw, invite: INVITE })
  check('注册邻居账号', r.status === 201)

  r = await call('POST', '/auth/token', { user: uid, password: pw, device: 'delete-test' })
  check('登录拿到双 token', r.status === 200 && r.json.accessToken && r.json.refreshToken)
  const access = r.json.accessToken

  await call('POST', '/fn/toggle', { lessonId: 1 }, access)
  await call('POST', '/fn/toggle', { lessonId: 3 }, access)
  r = await call('PUT', `/blob/note_${ts}`, undefined, access)
  // PUT 走原始 body，上面的封装不适合；改用直接请求
  await new Promise((resolve) => {
    const u = new URL(BASE + `/blob/note_${ts}`)
    const req = https.request(u, { method: 'PUT', ca: CA, headers: { authorization: `Bearer ${access}` } }, (res) => { res.resume(); res.on('end', resolve) })
    req.end('hello blob')
  })
  r = await call('GET', '/db/progress', null, access)
  check('注销前进度已写入', r.status === 200 && JSON.stringify(r.json.done) === '[1,3]', JSON.stringify(r.json))
  const blobName = `${uid}-note_${ts}`
  check('注销前对象已落盘', readdirSync(BLOB_DIR).includes(blobName))

  r = await call('POST', '/account/delete', { password: pw }, access)
  check('缺 confirm 被拒（400）', r.status === 400 && r.json.error === 'confirm_required', JSON.stringify(r))
  r = await call('POST', '/account/delete', { password: 'wrong-password', confirm: true }, access)
  check('错口令被拒（401）', r.status === 401 && r.json.error === 'bad_credentials')
  r = await call('POST', '/account/delete', { password: pw, confirm: true }, access)
  check('正确注销 200 且计数合理', r.status === 200 && r.json.deleted.sessions >= 1 &&
    r.json.deleted.progress === true && r.json.deleted.blobs === 1, JSON.stringify(r.json))

  r = await call('GET', '/db/progress', null, access)
  check('旧 access 立即失效', r.status === 401)
  r = await call('POST', '/auth/token', { user: uid, password: pw })
  check('旧账号无法再登录', r.status === 401 && r.json.error === 'bad_credentials')
  check('对象文件已从磁盘删除', !readdirSync(BLOB_DIR).includes(blobName))

  r = await call('POST', '/auth/register', { user: uid, password: pw, invite: INVITE })
  check('同名可重新注册', r.status === 201)
  r = await call('POST', '/auth/token', { user: uid, password: pw })
  const newAccess = r.json.accessToken
  r = await call('GET', '/db/progress', null, newAccess)
  check('重注后无历史残留', r.status === 200 && JSON.stringify(r.json.done) === '[]', JSON.stringify(r.json))

  r = await call('POST', '/auth/token', { user: neighbor, password: pw })
  check('邻居账号不受影响', r.status === 200 && r.json.accessToken)

  console.log(`\n${pass} PASS · ${fail} FAIL`)
  process.exit(fail ? 1 : 0)
}
run()
