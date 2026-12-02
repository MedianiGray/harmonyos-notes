// 客户端鉴权流的时钟推进仿真：不靠真机，把 CloudClient 的续签与 401 重试在 Node 里跑一遍。
// 服务端按真实语义建模：refresh 用过即作废（jti 轮换），access 到期即 401。
// 判据与 libcommon 的 AuthFlow.ets 同口径（纯函数本身另有单测 10 条）。
// 用法：node tools/cloud-client-sim/sim.mjs [--legacy]
const LEGACY = process.argv.includes('--legacy')
const MARGIN = 60000
const TTL = 15 * 60 * 1000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let pass = 0, fail = 0
const check = (n, c, d = '') => { if (c) { pass++; console.log('PASS  ' + n) } else { fail++; console.log('FAIL  ' + n + (d ? '  → ' + d : '')) } }

let now = 1796000000000

const classify = (code) => (code === 401 || code === 403 ? 'revoked' : 'transient')

const mkServer = () => {
  const access = new Map()   // token -> exp
  const refresh = new Map()  // token -> { used }
  const s = {
    refreshCalls: 0,
    rejectAll: false,
    down: false,     // true 时任何请求都抛网络错误，模拟断网/超时
    refreshFail: 0, // 非 0 时 refresh 返回这个状态码，模拟 502/503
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
      if (s.refreshFail) return { code: s.refreshFail }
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
    if (r.code === 200) {
      st.access = r.pair.access; st.refresh = r.pair.refresh; st.exp = r.pair.exp; st.revoked = false
      return
    }
    // 只有 401/403 才判死；5xx 保留凭证，让调用方稍后重试
    if (classify(r.code) === 'revoked') {
      st.access = ''; st.refresh = ''; st.exp = 0; st.revoked = true
      throw new Error('会话已被吊销，请重新登录')
    }
    throw new Error('续签暂时失败（' + r.code + '），稍后重试')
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

  const call = async (path, retried = false, sentAccess) => {
    const bearer = await ensureAccess() // 吊销/未登录在这里就抛，根本不会发出请求
    const sent = sentAccess !== undefined ? sentAccess : bearer
    stats.requests += 1
    await sleep(1)
    if (srv.down) throw new Error('网络不通（2300007），检查连接后重试')
    if (srv.check(bearer) === 401) {
      if (retried) {
        st.access = ''; st.refresh = ''; st.exp = 0; st.revoked = true
        throw new Error('鉴权失败，请重新登录')
      }
      const same = st.access === '' || sent === st.access
      if (same) { await refreshPair() } else if (inflight) { await inflight } // 等别人换完再重试
      return call(path, true, st.access)
    }
    return 'ok'
  }

  return {
    login() { const p = srv.login(); st.access = p.access; st.refresh = p.refresh; st.exp = p.exp },
    state: () => ({ ...st }),
    stats,
    ensureAccess, call,
    refreshPair,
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
    check('旧行为：并发续签把用户踢下线（缺陷）', okN < 3 || c.state().revoked, `成功 ${okN}/3, refresh=${srv.refreshCalls}, revoked=${c.state().revoked}`)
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
  now -= 5 * 60000
  srv.killToken(c.state().access)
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

// 9 服务端自己在生病（502/503）：不许把用户判死
{
  const srv = mkServer(), c = mkClient(srv, !LEGACY); c.login()
  now += TTL - 20000
  srv.refreshFail = 503
  let msg = ''
  try { await c.ensureAccess() } catch (e) { msg = e.message }
  check('503 报「暂时失败」而非吊销', /暂时失败/.test(msg), msg)
  check('503 不清凭证、不置 revoked', c.state().refresh !== '' && !c.state().revoked, `refresh=${c.state().refresh}, revoked=${c.state().revoked}`)
  srv.refreshFail = 0
  let out = ''
  try { out = await c.call('/db/progress') } catch (e) { out = 'ERR:' + e.message }
  check('服务恢复后同一凭证可继续用', out === 'ok', out)
}

// 10 换了新票仍然 401：这才是真判死，且 revoked 必须置上（旧代码只 clear 不置标记）
{
  const srv = mkServer(), c = mkClient(srv, !LEGACY); c.login()
  srv.rejectAll = true
  let msg = ''
  try { await c.call('/db/progress') } catch (e) { msg = e.message }
  check('二次 401 后清凭证并置 revoked', c.state().access === '' && c.state().revoked, `access='${c.state().access}', revoked=${c.state().revoked}`)
  check('二次 401 后不再自动重登', /吊销|重新登录/.test(msg), msg)
}

// 11 两个请求同时 401：只有一个去换票，另一个等它换完再重试
{
  const srv = mkServer(), c = mkClient(srv, !LEGACY); c.login()
  now += TTL - 90000
  srv.killToken(c.state().access) // 两张都过期，第一次请求必 401
  const rs = await Promise.allSettled([c.call('/db/progress'), c.call('/fn/lessons')])
  const okN = rs.filter((r) => r.status === 'fulfilled').length
  const before = srv.refreshCalls
  check('同时 401 只换一次票', before === 1, 'refresh=' + before)
  check('两个请求都成功、未误判吊销', okN === 2 && !c.state().revoked, `成功 ${okN}/2, revoked=${c.state().revoked}`)
}

// 12 断网/超时（http 抛异常，不是返回码）：凭证必须留着，用户只是网络不好
{
  const srv = mkServer(), c = mkClient(srv, !LEGACY); c.login()
  srv.down = true
  let msg = ''
  try { await c.call('/db/progress') } catch (e) { msg = e.message }
  check('断网不清凭证、不置 revoked', c.state().refresh !== '' && !c.state().revoked, `refresh=${c.state().refresh}, revoked=${c.state().revoked}`)
  check('断网报文带错误码', /2300007/.test(msg), msg)
  srv.down = false
  let out = ''
  try { out = await c.call('/db/progress') } catch (e) { out = 'ERR:' + e.message }
  check('网络恢复后同一会话可继续用', out === 'ok', out)
}

console.log(`\n${pass} PASS · ${fail} FAIL`)
process.exit(fail ? 1 : 0)
