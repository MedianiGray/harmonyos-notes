// 客户端鉴权流的时钟推进仿真：不靠真机，把 CloudClient 的续签与 401 重试在 Node 里跑一遍。
// 服务端按真实语义建模：refresh 用过即作废（jti 轮换），access 到期即 401。
// 用法：node verify-src/tools/cloud-client-sim/sim.mjs [--legacy]
const LEGACY = process.argv.includes('--legacy')
const MARGIN = 60000
const TTL = 15 * 60 * 1000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let pass = 0, fail = 0
const check = (n, c, d = '') => { if (c) { pass++; console.log('PASS  ' + n) } else { fail++; console.log('FAIL  ' + n + (d ? '  → ' + d : '')) } }

let now = 1796000000000

const mkServer = () => {
  const access = new Map()   // token -> exp
  const refresh = new Map()  // token -> { used }
  const s = {
    refreshCalls: 0,
    rejectAll: false,
    seq: 0,
    login() {
      s.seq += 1
      const a = 'a' + s.seq, r = 'r' + s.seq
      access.set(a, now + TTL)
      refresh.set(r, { used: false })
      return { access: a, refresh: r, exp: now + TTL }
    },
    rotate(rt) {
      s.refreshCalls += 1
      const rec = refresh.get(rt)
      if (!rec || rec.used) return { code: 401 }
      rec.used = true // 轮换：旧的立刻作废
      const p = s.login()
      return { code: 200, pair: p }
    },
    check(a) {
      if (s.rejectAll) return 401
      const exp = access.get(a)
      if (!exp || exp <= now) return 401
      return 200
    },
    killToken(a) { access.delete(a) },
    revokeAll() { access.clear(); refresh.clear() },
  }
  return s
}

const mkClient = (srv, gate) => {
  const st = { access: '', refresh: '', exp: 0, revoked: false }
  let inflight = null
  const stats = { refreshes: 0, requests: 0 }

  const doRefresh = async () => {
    stats.refreshes += 1
    await sleep(2) // 真实 refresh 有一次网络往返；没有这个 await，并发根本交错不起来
    const r = srv.rotate(st.refresh)
    if (r.code !== 200) { st.access = ''; st.refresh = ''; st.revoked = true; throw new Error('会话已被吊销，请重新登录') }
    st.access = r.pair.access; st.refresh = r.pair.refresh; st.exp = r.pair.exp; st.revoked = false
  }

  const refreshPair = async () => {
    if (!gate) { await doRefresh(); return }
    if (inflight) return inflight
    const p = doRefresh()
    inflight = p
    try { await p } finally { if (inflight === p) inflight = null }
  }

  const ensureAccess = async () => {
    if (st.revoked) throw new Error('会话已被吊销，请重新登录')
    if (st.access !== '' && st.exp - MARGIN > now) return st.access
    if (st.refresh === '') throw new Error('未登录')
    await refreshPair()
    return st.access
  }

  const call = async (path, retried = false) => {
    const bearer = await ensureAccess() // 吊销/未登录在这里就抛，根本不会发出请求
    stats.requests += 1
    await sleep(1) // 让「并发」真的并发
    if (srv.check(bearer) === 401) {
      if (retried) { st.access = ''; st.refresh = ''; throw new Error('鉴权失败，请重新登录') }
      await refreshPair()
      return call(path, true)
    }
    return 'ok'
  }

  return {
    login() { const p = srv.login(); st.access = p.access; st.refresh = p.refresh; st.exp = p.exp },
    state: () => ({ ...st }),
    stats,
    ensureAccess, call,
  }
}

console.log(`模式：${LEGACY ? '旧（无在途去重）' : '新（RefreshGate 去重）'}\n`)

// 1 剩余 5 分钟：不该续签
{
  const srv = mkServer(), c = mkClient(srv, !LEGACY); c.login()
  now += TTL - 5 * 60000
  await c.ensureAccess()
  check('剩余 5 分钟不续签', srv.refreshCalls === 0, 'refresh=' + srv.refreshCalls)
}

// 2 剩余 59 秒：必须续签
{
  const srv = mkServer(), c = mkClient(srv, !LEGACY); c.login()
  now += TTL - 59000
  await c.ensureAccess()
  check('剩余 59 秒触发续签', srv.refreshCalls === 1, 'refresh=' + srv.refreshCalls)
}

// 3 三个请求同时过期（详情页同时拉清单与进度）
{
  const srv = mkServer(), c = mkClient(srv, !LEGACY); c.login()
  now += TTL - 30000
  const rs = await Promise.allSettled([c.call('/fn/lessons'), c.call('/db/progress'), c.call('/fn/lessons')])
  const okN = rs.filter((r) => r.status === 'fulfilled').length
  if (LEGACY) {
    check('旧行为：并发续签会把用户踢下线（缺陷）', okN < 3 || c.state().revoked, `成功 ${okN}/3, refresh=${srv.refreshCalls}, revoked=${c.state().revoked}`)
  } else {
    check('并发过期只续签一次', srv.refreshCalls === 1, 'refresh=' + srv.refreshCalls)
    check('三个请求全部成功、未被踢', okN === 3 && !c.state().revoked, `成功 ${okN}/3, revoked=${c.state().revoked}`)
  }
}

// 4 refresh 失效（被吊销/改密）
{
  const srv = mkServer(), c = mkClient(srv, !LEGACY); c.login()
  srv.revokeAll(); now += TTL
  let msg = ''
  try { await c.call('/db/progress') } catch (e) { msg = e.message }
  check('refresh 失效时报「已吊销」', /吊销/.test(msg), msg)
}

// 5 服务端提前判 401：刷新后重试应成功
{
  const srv = mkServer(), c = mkClient(srv, !LEGACY); c.login()
  srv.killToken(c.state().access)
  let out = ''
  try { out = await c.call('/db/progress') } catch (e) { out = 'ERR:' + e.message }
  check('401 后刷新重试成功', out === 'ok', out)
}

// 6 恒 401：只重试一次，绝不死循环
{
  const srv = mkServer(), c = mkClient(srv, !LEGACY); c.login()
  srv.rejectAll = true
  let msg = ''
  try { await c.call('/db/progress') } catch (e) { msg = e.message }
  check('连续 401 只重试一次', c.stats.requests === 2, `requests=${c.stats.requests}, err=${msg}`)
}

// 7 时钟回拨：令牌看着还有效但服务端已判过期 → 401 → 刷新 → 成功
{
  const srv = mkServer(), c = mkClient(srv, !LEGACY); c.login()
  now += TTL - 120000
  const realNow = now
  now -= 5 * 60000        // 客户端所见时间回拨
  srv.killToken(c.state().access) // 服务端按真实到期判失效
  let out = ''
  try { out = await c.call('/db/progress') } catch (e) { out = 'ERR:' + e.message }
  check('时钟回拨不崩、能自愈', out === 'ok', out)
  now = realNow
}

// 8 已吊销后不再发请求
{
  const srv = mkServer(), c = mkClient(srv, !LEGACY); c.login()
  srv.revokeAll(); now += TTL
  try { await c.call('/db/progress') } catch {}
  const before = c.stats.requests
  try { await c.call('/db/progress') } catch {}
  check('吊销后不再发起请求', c.stats.requests === before, `before=${before} after=${c.stats.requests}`)
}

console.log(`\n${pass} PASS · ${fail} FAIL`)
process.exit(fail ? 1 : 0)
