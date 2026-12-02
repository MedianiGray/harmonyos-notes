// 运维巡检：把「服务活着」升级成「服务健康」
// 只读检查，不起进程、不改数据。用法：node ops/healthcheck.mjs [--dir .] [--json]
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'

const HERE = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const pick = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d }
const ROOT = pick('--dir', join(HERE, '..'))
const AS_JSON = args.includes('--json')
const MAX_BACKUP_AGE_H = Number(pick('--max-backup-age', '24'))
const MIN_CERT_DAYS = Number(pick('--min-cert-days', '30'))
const SHARD_MAX = Number(pick('--shard-max', '5000'))

const R = { pass: [], warn: [], fail: [] }
const pass = (n, d = '') => R.pass.push({ n, d })
const warn = (n, d = '') => R.warn.push({ n, d })
const fail = (n, d = '') => R.fail.push({ n, d })

const dbFile = join(ROOT, 'data.json')
const core = existsSync(dbFile) ? JSON.parse(readFileSync(dbFile, 'utf8')) : { accounts: {}, sessions: {} }
const accounts = core.accounts || {}
const sessions = core.sessions || {}

// —— 分片：用户进度
const storeDir = join(ROOT, 'store')
const shards = existsSync(storeDir)
  ? readdirSync(storeDir).filter((f) => /^users-[0-9a-f]{2}\.json$/.test(f))
  : []
const users = {}
const shardSize = {}
const badShards = []
for (const f of shards) {
  try {
    const part = JSON.parse(readFileSync(join(storeDir, f), 'utf8'))
    shardSize[f] = Object.keys(part).length
    for (const [uid, v] of Object.entries(part)) users[uid] = v
  } catch (e) {
    badShards.push({ f, err: e.message })
    shardSize[f] = -1
  }
}

// 1. 账号 ↔ 进度
const ghostUsers = Object.keys(users).filter((u) => !accounts[u])
if (ghostUsers.length) fail('进度指向不存在的账号', `${ghostUsers.length} 个：${ghostUsers.slice(0, 3).join(',')}`)
else pass('每条进度都能对上账号', `${Object.keys(users).length} 条`)
const noProgress = Object.keys(accounts).filter((u) => !users[u])
pass('账号未打卡属正常', `${noProgress.length} 个未建档`)

// 2. 会话
const orphanSessions = Object.entries(sessions).filter(([, s]) => !accounts[s.user])
const expiredSessions = Object.entries(sessions).filter(([, s]) => typeof s.expireAt !== 'number' || s.expireAt < Date.now())
if (orphanSessions.length) fail('会话指向已删账号', `${orphanSessions.length} 条：${orphanSessions.slice(0, 3).map(([k]) => k).join(',')}`)
else pass('没有指向已删账号的会话', `${Object.keys(sessions).length} 条`)
if (expiredSessions.length) warn('有已过期但未清理的会话', `${expiredSessions.length} 条（等 60 s 巡检或重启才清）`)
else pass('没有过期未清会话')

// 3. 分片均衡
if (badShards.length) fail('分片文件损坏', badShards.map((x) => x.f + ':' + x.err.slice(0, 30)).join(' | '))
else pass('所有分片可解析', `${shards.length} 片`)
const sizes = Object.entries(shardSize).filter(([, n]) => n > 0)
if (sizes.length) {
  const max = Math.max(...sizes.map(([, n]) => n))
  const avg = Object.values(users).length / sizes.length
  // 判据看「单片会不会变大到写得慢」，不看统计偏斜：256 片 × 5000 人 ≈ 70 万用户才开始有压力
  if (max > SHARD_MAX) warn('单片过大', `最大片 ${max} 人（阈值 ${SHARD_MAX}）`)
  else pass('分片容量正常', `最大片 ${max} 人 / 均值 ${avg.toFixed(1)}（阈值 ${SHARD_MAX}）`)
  const empty = shards.length - sizes.length
  pass('空片不占写入', `${empty} 个空片（未落盘）`)
} else if (shards.length) {
  warn('分片全部为空', `${shards.length} 个文件 0 用户`)
}

// 4. 孤儿对象
const blobDir = join(ROOT, 'blobs')
const blobs = existsSync(blobDir) ? readdirSync(blobDir) : []
const orphanBlobs = blobs.filter((f) => {
  const owner = Object.keys(accounts).filter((u) => f.startsWith(u + '-')).sort((a, b) => b.length - a.length)[0]
  return !owner
})
if (orphanBlobs.length) warn('孤儿对象（无主 blob）', `${orphanBlobs.length} 个：${orphanBlobs.slice(0, 3).join(',')}`)
else pass('对象全部有主', `${blobs.length} 个`)

// 5. 备份
const bkDir = join(ROOT, 'backups')
let newest = null
if (existsSync(bkDir)) {
  const tgs = readdirSync(bkDir).filter((f) => f.endsWith('.tgz')).map((f) => ({ f, m: statSync(join(bkDir, f)).mtimeMs })).sort((a, b) => b.m - a.m)
  newest = tgs[0]
}
if (!newest) fail('没有任何备份', '备份是坏档自愈的唯一退路')
else {
  const ageH = (Date.now() - newest.m) / 3600000
  if (ageH > MAX_BACKUP_AGE_H) fail('备份过期', `最近一份 ${ageH.toFixed(1)} h 前（阈值 ${MAX_BACKUP_AGE_H} h）`)
  else pass('备份新鲜', `${newest.f}，${ageH.toFixed(1)} h 前`)
  const shaFile = join(bkDir, newest.f + '.sha256')
  if (!existsSync(shaFile)) fail('备份缺 sha256', newest.f)
  else {
    const want = readFileSync(shaFile, 'utf8').trim()
    const got = createHash('sha256').update(readFileSync(join(bkDir, newest.f))).digest('hex')
    if (want !== got) fail('备份内容与指纹不符', `${newest.f} 期望 ${want.slice(0, 8)}… 实得 ${got.slice(0, 8)}…`)
    else pass('备份指纹一致', `${want.slice(0, 8)}…`)
  }
}

// 6. 证书
const certPem = join(ROOT, 'tls', 'server.pem')
if (!existsSync(certPem)) fail('服务端证书缺失', 'TLS 不会监听')
else {
  const out = spawnSync('openssl', ['x509', '-in', certPem, '-noout', '-enddate', '-subject'], { encoding: 'utf8' })
  const m = /notAfter=([^\n]+)/.exec(out.stdout || '')
  if (!m) fail('证书无法解析', (out.stderr || '').slice(0, 80))
  else {
    const days = (new Date(m[1]).getTime() - Date.now()) / 86400000
    if (days < 0) fail('证书已过期', m[1])
    else if (days < MIN_CERT_DAYS) warn('证书临期', `剩 ${days.toFixed(0)} 天（阈值 ${MIN_CERT_DAYS}）`)
    else pass('证书有效', `剩 ${days.toFixed(0)} 天`)
  }
}

const line = (tag, x) => `${tag}  ${x.n}${x.d ? '  → ' + x.d : ''}`
if (AS_JSON) {
  console.log(JSON.stringify({ pass: R.pass.length, warn: R.warn.length, fail: R.fail.length, details: R }, null, 2))
} else {
  for (const x of R.pass) console.log(line('PASS ', x))
  for (const x of R.warn) console.log(line('WARN ', x))
  for (const x of R.fail) console.log(line('FAIL ', x))
  console.log(`\n${R.pass.length} PASS · ${R.warn.length} WARN · ${R.fail.length} FAIL`)
}
process.exit(R.fail.length ? 1 : 0)
