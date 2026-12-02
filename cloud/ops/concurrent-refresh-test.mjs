// 真服务端上的并发续签验证：证明"两个请求同时 refresh，第二个必被 401"不是纸面推论。
// 用法：BASE=https://127.0.0.1:8443 node ops/concurrent-refresh-test.mjs
import http from 'node:http'
import https from 'node:https'
import { readFileSync } from 'node:fs'

const BASE = process.env.BASE || 'https://127.0.0.1:8443'
const INVITE = process.env.INVITE_CODE || 'harmony-2026'
const CA = readFileSync(new URL('../tls/ca.pem', import.meta.url))

let pass = 0, fail = 0
const check = (n, c, d = '') => { if (c) { pass++; console.log('PASS  ' + n) } else { fail++; console.log('FAIL  ' + n + (d ? '  → ' + d : '')) } }

const req = (method, path, body, token) => new Promise((resolve, reject) => {
  const u = new URL(BASE + path)
  const payload = body ? JSON.stringify(body) : ''
  const r = https.request({
    hostname: u.hostname, port: u.port, path: u.pathname, method,
    ca: CA, headers: {
      'content-type': 'application/json', 'content-length': Buffer.byteLength(payload),
      ...(token ? { authorization: 'Bearer ' + token } : {})
    },
    agent: false // 每个请求独立连接，才能真并发
  }, (res) => {
    let d = ''
    res.on('data', (c) => d += c)
    res.on('end', () => { try { resolve({ code: res.statusCode, body: JSON.parse(d) }) } catch { resolve({ code: res.statusCode, body: d }) } })
  })
  r.on('error', reject)
  r.end(payload)
})

const uid = 'sim' + Date.now().toString(36)
const pw = 'sim-pass-123'

const reg = await req('POST', '/auth/register', { user: uid, password: pw, invite: INVITE })
check('测试账号注册成功', reg.code === 200 || reg.code === 201, 'code=' + reg.code + ' ' + JSON.stringify(reg.body).slice(0, 80))

const login = await req('POST', '/auth/token', { user: uid, password: pw, device: 'sim' })
const rt = login.body?.refreshToken || login.body?.refresh
check('登录拿到 refresh', typeof rt === 'string' && rt.length > 20, 'keys=' + Object.keys(login.body || {}).join(','))

// 一幕：同一 refresh 并发三次 —— 与 CloudClient 无 gate 时的行为等价
const three = await Promise.all([
  req('POST', '/auth/refresh', { refresh: rt }),
  req('POST', '/auth/refresh', { refresh: rt }),
  req('POST', '/auth/refresh', { refresh: rt }),
])
const codes = three.map((r) => r.code)
const okN = codes.filter((c) => c === 200).length
check('并发刷新只有一个成功', okN === 1, 'codes=' + codes.join(','))
check('其余被 401 拒绝（refresh 已轮换）', codes.filter((c) => c === 401).length === 2, 'codes=' + codes.join(','))

// 二次：胜出的那一对 refresh 必须还能用（用户没被真踢掉，只是前两个请求失败）
const winner = three.find((r) => r.code === 200)
const rt2 = winner?.body?.refreshToken || winner?.body?.refresh
const again = await req('POST', '/auth/refresh', { refresh: rt2 })
check('胜出者换来的新 refresh 可用', again.code === 200, 'code=' + again.code)

// 三次：串行只刷一次（gate 之后的行为）——同一对只发一次，必成功
const l2 = await req('POST', '/auth/token', { user: uid, password: pw, device: 'sim2' })
const rt3 = l2.body?.refreshToken || l2.body?.refresh
const one = await req('POST', '/auth/refresh', { refresh: rt3 })
check('串行刷新成功', one.code === 200, 'code=' + one.code)

// 四次：旧账号会话现在有 2 个（sim / sim2），/auth/sessions 应能列出
const sess = await req('GET', '/auth/sessions', null)
check('未带凭证访问会话列表被拒', sess.code === 401 || sess.code === 403, 'code=' + sess.code)

// 清理：注销测试账号，别把仿真数据留在库里（注销要带走 access，只有密码不够）
const l3 = await req('POST', '/auth/token', { user: uid, password: pw, device: 'sim3' })
const at = l3.body?.accessToken || l3.body?.access
const del = await req('POST', '/account/delete', { password: pw, confirm: true }, at)
check('测试账号已注销', del.code === 200, 'code=' + del.code + ' ' + JSON.stringify(del.body).slice(0, 80))

console.log(`\n${pass} PASS · ${fail} FAIL`)
process.exit(fail ? 1 : 0)
