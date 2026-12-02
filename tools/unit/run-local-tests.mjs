// 本地单测：直接编译 HAR 里的真实 logic 源文件（不是副本），在 Node 里跑与 Hypium 同口径的 15 条断言。
// 设备不在手时，这一道门保证纯逻辑改动被立刻验掉；设备上的 ohosTest 跑同一批用例。
import { spawnSync } from 'node:child_process'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const CHAT = join(HERE, '..', '..', '..')
const LOGIC_DIR = join(CHAT, 'hvigor-project', 'libcommon', 'src', 'main', 'ets', 'logic')
const SDK = process.env.SDK || join(CHAT, 'hvigor-project', '.toolchain', 'sdk', '26.0.0', 'ets')
const TSC = join(SDK, 'build-tools', 'ets-loader', 'node_modules', 'typescript', 'bin', 'tsc')

if (!existsSync(TSC)) {
  console.error('找不到 SDK 内置 tsc：' + TSC + '（用 SDK= 指定 ets 目录）')
  process.exit(3)
}

const out = mkdtempSync(join(tmpdir(), 'logic-unit-'))
const files = ['VersionRule.ets', 'ReminderLogic.ets', 'ProgressLogic.ets', 'WidgetLogic.ets', 'ProgressMerge.ets', 'OfflineLogic.ets', 'AuthFlow.ets', 'NetFail.ets', 'ErrorHint.ets']
const tscRun = spawnSync(process.execPath, [
  TSC, '--target', 'ES2021', '--module', 'commonjs', '--moduleResolution', 'node',
  '--skipLibCheck', '--strict', '--outDir', out, ...files.map(f => join(LOGIC_DIR, f))
], { encoding: 'utf8' })
if (tscRun.status !== 0) {
  console.error(tscRun.stdout, tscRun.stderr)
  process.exit(4)
}

const { encodeVersionCode, parseVersion } = await import(pathToFileURL(join(out, 'VersionRule.js')).href)
const { nextTriggerDelay } = await import(pathToFileURL(join(out, 'ReminderLogic.js')).href)
const { makeDoneFlag, countDone } = await import(pathToFileURL(join(out, 'ProgressLogic.js')).href)
const W = await import(pathToFileURL(join(out, 'WidgetLogic.js')).href)
const M = await import(pathToFileURL(join(out, 'ProgressMerge.js')).href)
const O = await import(pathToFileURL(join(out, 'OfflineLogic.js')).href)
const A = await import(pathToFileURL(join(out, 'AuthFlow.js')).href)
const N = await import(pathToFileURL(join(out, 'NetFail.js')).href)
const EH = await import(pathToFileURL(join(out, 'ErrorHint.js')).href)

const H = 3600 * 1000
const MIN = 60 * 1000
const base = new Date(2026, 11, 1, 9, 0, 0, 0).getTime()

let pass = 0
let fail = 0
const eq = (name, got, want) => {
  if (got === want) { pass++; console.log('PASS  ' + name) }
  else { fail++; console.log('FAIL  ' + name + ' got=' + got + ' want=' + want) }
}
const sameJson = (name, got, want) => eq(name, JSON.stringify(got), JSON.stringify(want))
const ok = (name, cond) => {
  if (cond) { pass++; console.log('PASS  ' + name) }
  else { fail++; console.log('FAIL  ' + name) }
}

// 版本规则
eq('version_code_100', encodeVersionCode('1.0.0'), 1000000)
eq('version_code_patch', encodeVersionCode('1.0.1'), 1000100)
eq('version_code_minor', encodeVersionCode('2.3.4'), 2030400)
let threw = false
try { parseVersion('1.0') } catch (e) { threw = true }
ok('version_parse_bad', threw)

// 提醒时间
eq('reminder_same_day', nextTriggerDelay(18, 0, base), 9 * H)
eq('reminder_past_rolls_day', nextTriggerDelay(9, 0, base), 24 * H)
eq('reminder_cross_midnight', nextTriggerDelay(6, 0, new Date(2026, 11, 1, 21, 0).getTime()), 9 * H)
eq('reminder_never_zero', nextTriggerDelay(0, 0, new Date(2026, 11, 1, 0, 0).getTime()), 24 * H)
eq('reminder_half_minute', nextTriggerDelay(20, 1, new Date(2026, 11, 1, 20, 0, 30).getTime()), 30 * 1000)

// 进度布尔表与计数
const flag1 = makeDoneFlag([1, 3])
eq('done_flag_length', flag1.length, 4)
ok('done_flag_bits', flag1[1] && flag1[3] && !flag1[0] && !flag1[2])
eq('done_flag_empty', makeDoneFlag([]).length, 1)
eq('count_done_hits', countDone([1, 2, 3], makeDoneFlag([1, 2, 5])), 2)
eq('count_done_out_of_range', countDone([9, 10], makeDoneFlag([1])), 0)
// 09:00 → 23:59 是 14 小时 59 分（10:00 起算才是 13h59）
eq('minute_boundary', nextTriggerDelay(23, 59, base), 14 * H + 59 * MIN)

// 卡片刷新逻辑
eq('widget_never_refreshed', W.shouldRefresh(0, 1000, 60000), true)
eq('widget_too_soon', W.shouldRefresh(1000, 60000, 60000), false)
eq('widget_exactly_due', W.shouldRefresh(1000, 61000, 60000), true)
eq('widget_unlimited', W.shouldRefresh(1000, 1001, 0), true)
eq('widget_clock_back', W.shouldRefresh(61000, 1000, 60000), true)
eq('widget_bad_json', JSON.stringify(W.parseDoneIds('{oops')), '[]')
eq('widget_non_array', JSON.stringify(W.parseDoneIds('{"a":1}')), '[]')
eq('widget_mixed', JSON.stringify(W.parseDoneIds('[1,"x",2,null,3]')), '[1,2,3]')
eq('widget_zero_total', JSON.stringify(W.formSnapshot(3, 0)), '{"doneText":"0 / 0","percent":0}')
eq('widget_overflow', JSON.stringify(W.formSnapshot(9, 4)), '{"doneText":"4 / 4","percent":100}')
eq('widget_half', JSON.stringify(W.formSnapshot(2, 4)), '{"doneText":"2 / 4","percent":50}')


// 多设备进度合并
eq('merge_union', JSON.stringify(M.mergeDoneIds([1, 2], [2, 3]).done), '[1,2,3]')
eq('merge_added_remote', M.mergeDoneIds([1, 2], [2, 3]).addedFromRemote, 1)
eq('merge_kept_local', M.mergeDoneIds([1, 2], [2, 3]).keptLocalOnly, 1)
eq('merge_filter_bad', JSON.stringify(M.mergeDoneIds([1, -1, 1.5, NaN], [2]).done), '[1,2]')
eq('merge_needs_resend_false', M.needsResend([1, 2], [2, 1]), false)
eq('merge_needs_resend_true', M.needsResend([1, 3], [1, 2]), true)

// —— 离线兜底判定：能不能用缓存是"要不要对用户诚实"的分界，逐条钉住
const DAY = 24 * H
eq('offline_empty_unusable', O.judgeCache(0, base, base, 7 * DAY).usable, false)
eq('offline_empty_reason', O.judgeCache(0, base, base, 7 * DAY).reason, 'empty')
eq('offline_no_stamp_unusable', O.judgeCache(3, 0, base, 7 * DAY).usable, false)
eq('offline_no_stamp_reason', O.judgeCache(3, 0, base, 7 * DAY).reason, 'no-stamp')
sameJson('offline_fresh_ok', O.judgeCache(3, base - 2 * H, base, 7 * DAY), { usable: true, reason: 'fresh' })
sameJson('offline_stale_rejected', O.judgeCache(3, base - 8 * DAY, base, 7 * DAY), { usable: false, reason: 'stale' })
sameJson('offline_never_stale_when_zero_age', O.judgeCache(3, base - 30 * DAY, base, 0), { usable: true, reason: 'fresh' })
sameJson('offline_clock_back_keeps_data', O.judgeCache(3, base + 2 * H, base, 7 * DAY), { usable: true, reason: 'clock-back' })
eq('offline_age_text_minutes', O.cacheAgeText(base - 25 * MIN, base), '25 分钟前')
eq('offline_age_text_hours', O.cacheAgeText(base - 5 * H, base), '5 小时前')
eq('offline_age_text_days', O.cacheAgeText(base - 3 * DAY, base), '3 天前')
eq('offline_age_text_just_now', O.cacheAgeText(base - 10 * 1000, base), '刚刚')

// —— 鉴权流：续签判据 + 在途去重（多请求同时过期时不重复刷新，否则第二个 refresh 被轮换后 401 踢人）
eq('auth_empty_needs_refresh', A.needsRefresh('', base, base, 60000), true)
eq('auth_5min_left_no_refresh', A.needsRefresh('t', base + 5 * MIN, base, 60000), false)
eq('auth_59s_left_refresh', A.needsRefresh('t', base + 59000, base, 60000), true)
eq('auth_boundary_inclusive', A.needsRefresh('t', base + 60000, base, 60000), true)

let gateRuns = 0
const G = new A.RefreshGate()
const slow = () => new Promise((r) => setTimeout(() => { gateRuns += 1; r() }, 5))
await Promise.all([G.run(slow), G.run(slow), G.run(slow)])
eq('auth_gate_dedupes', gateRuns, 1)
eq('auth_gate_count', G.count(), 1)
eq('auth_gate_cleared', G.inFlight(), false)
await G.run(slow)
eq('auth_gate_serial_runs_again', G.count(), 2)

// 刷新失败不能让 gate 卡死：之后的调用要能重新尝试
let boom = 0
const bad = new A.RefreshGate()
try { await bad.run(() => Promise.reject(new Error('401'))) } catch (e) { boom += 1 }
eq('auth_gate_releases_on_error', bad.inFlight(), false)
eq('auth_gate_error_propagates', boom, 1)

let release = null
const pend = new A.RefreshGate()
const p2 = pend.run(() => new Promise((r) => { release = r }))
eq('auth_gate_inflight_visible', pend.inFlight(), true)
release(); await p2
eq('auth_gate_inflight_after_release', pend.inFlight(), false)

// —— 换票失败的分类：服务端病了不能当成用户被判死
eq('auth_cls_401_revoked', A.classifyAuthFailure(401), 'revoked')
eq('auth_cls_403_revoked', A.classifyAuthFailure(403), 'revoked')
eq('auth_cls_500_transient', A.classifyAuthFailure(500), 'transient')
eq('auth_cls_502_transient', A.classifyAuthFailure(502), 'transient')
eq('auth_cls_503_transient', A.classifyAuthFailure(503), 'transient')
eq('auth_cls_404_transient', A.classifyAuthFailure(404), 'transient')
eq('auth_cls_0_transient', A.classifyAuthFailure(0), 'transient')

// —— 401 后是否要再刷：票已被别人换掉就别白跑一个往返
eq('auth_401_same_token_refresh', A.shouldRefreshAfter401('t1', 't1'), true)
eq('auth_401_empty_current_refresh', A.shouldRefreshAfter401('t1', ''), true)
eq('auth_401_token_changed_skip', A.shouldRefreshAfter401('t1', 't2'), false)

// —— gate.idle()：自己没有刷新任务，但要能等别人的在途刷新落地
{
  let done = 0
  const g = new A.RefreshGate()
  const running = g.run(() => new Promise((r) => setTimeout(() => { done = 1; r() }, 5)))
  await g.idle()
  eq('auth_idle_waits_inflight', done, 1)
  await running
  eq('auth_idle_noop_when_empty', g.inFlight(), false)
  // idle 时无人刷新：立刻返回，不该卡住
  const t0 = Date.now()
  await g.idle()
  eq('auth_idle_returns_immediately', Date.now() - t0 < 50, true)
}

// —— 网络错误归一：码值取自 SDK @ohos.net.http.d.ts，断网/超时/证书/协议不能混成一类
eq('net_resolve_offline', N.classifyNetError(2300006), 'offline')
eq('net_connect_offline', N.classifyNetError(2300007), 'offline')
eq('net_timeout', N.classifyNetError(2300028), 'timeout')
eq('net_peer_cert_tls', N.classifyNetError(2300060), 'tls')
eq('net_ca_missing_tls', N.classifyNetError(2300077), 'tls')
eq('net_bad_response_protocol', N.classifyNetError(2300008), 'protocol')
eq('net_oom_resource', N.classifyNetError(2300027), 'resource')
eq('net_internal_unknown', N.classifyNetError(2300999), 'unknown')
eq('net_unlisted_unknown', N.classifyNetError(12345), 'unknown')

eq('net_retry_offline', N.isRetryableNetError(2300006), true)
eq('net_retry_timeout', N.isRetryableNetError(2300028), true)
eq('net_no_retry_tls', N.isRetryableNetError(2300060), false)
eq('net_no_retry_protocol', N.isRetryableNetError(2300008), false)
eq('net_no_retry_resource', N.isRetryableNetError(2300027), false)

eq('net_desc_offline_has_code', N.describeNetError(2300006).indexOf('2300006') >= 0, true)
eq('net_desc_tls_word', N.describeNetError(2300060).indexOf('证书') >= 0, true)

{
  const e = new N.NetFail(2300006)
  eq('net_err_code', e.code, 2300006)
  eq('net_err_kind', e.kind, 'offline')
  eq('net_err_retryable', e.retryable, true)
  eq('net_err_message_human', e.message.indexOf('网络不通') >= 0, true)
}

// —— 墙钟校正：退后台唤醒、手动改时间会让 Date.now() 跳，用 uptime 兜
{
  const c = new N.ClockSync()
  eq('clock_no_base_uses_wall', c.now(1000, 500, 60000), 1000)
  c.mark(1000, 500)
  eq('clock_no_drift', c.drift(1000, 500), 0)
  // 墙钟多走 10 分钟、单调钟没动：判定为被调快
  eq('clock_forward_jump_detected', c.jumped(1000 + 600000, 500, 60000), true)
  eq('clock_forward_now_from_tick', c.now(1000 + 600000, 500, 60000), 1000)
  eq('clock_small_drift_ok', c.jumped(1000 + 5000, 500, 60000), false)
  eq('clock_small_drift_uses_wall', c.now(1000 + 5000, 500, 60000), 6000)
  // 墙钟被往回调：这里最容易把过期令牌当成还早
  eq('clock_backward_jump_detected', c.jumped(1000 - 3600000, 500 + 1000, 60000), true)
  eq('clock_backward_now_from_tick', c.now(1000 - 3600000, 500 + 1000, 60000), 2000)
  eq('clock_normal_advance', c.now(1000 + 900000, 500 + 900000, 60000), 901000)
}

// —— 错误 → 界面：网络类给重试，业务类不给（重试只是让人重复犯错）
{
  const h1 = EH.hintOf(new N.NetFail(2300006))
  eq('hint_net_text', h1.text.indexOf('网络不通') >= 0, true)
  eq('hint_net_retryable', h1.retryable, true)
  const h2 = EH.hintOf(new N.NetFail(2300060))
  eq('hint_tls_not_retryable', h2.retryable, false)
  eq('hint_tls_text', h2.text.indexOf('证书') >= 0, true)
  const h3 = EH.hintOf(new Error('旧密码不对'))
  eq('hint_biz_text_kept', h3.text, '旧密码不对')
  eq('hint_biz_no_retry', h3.retryable, false)
  const h4 = EH.hintOf(new Error(''))
  eq('hint_empty_text', h4.text, '')
}

console.log(`\n${pass} PASS · ${fail} FAIL（源：${LOGIC_DIR}）`)
process.exit(fail ? 1 : 0)
