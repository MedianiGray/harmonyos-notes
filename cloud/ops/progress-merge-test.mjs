// 多设备进度合并的真服务端验证：两台「设备」同一账号并发写，验 409 语义与并集落地。
// 全程打真实 HTTPS + 自签 CA，不走替身。
// 仅测试进程内信任自签 CA（生产客户端是把 CA PEM 固定进包，见 CloudClient）
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const BASE = process.env.BASE || 'https://127.0.0.1:8443';
const CA = process.env.CA || 'tls/ca.pem';
const INVITE = process.env.INVITE_CODE || 'harmony-2026';
const ACC = 'e21dev' + Date.now().toString().slice(-6);
const PW = 'harmony2026';

let pass = 0, fail = 0;
const check = (n, c, d = '') => { if (c) { pass++; console.log('PASS  ' + n); } else { fail++; console.log('FAIL  ' + n + (d ? '  → ' + d : '')); } };
const eq = (n, got, want) => check(n, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

const req = async (method, path, body, token) => {
  const r = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    // 自签 CA：Node 的 fetch 需要显式信任，用 undici 的 dispatcher 不便，这里用 NODE_TLS_REJECT_UNAUTHORIZED 口子只限本机测试
  });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) { json = null; }
  return { code: r.status, json, text };
};

const token = async (acc, pw) => {
  const r = await req('POST', '/auth/token', { user: acc, password: pw });
  return r;
};

// 1) 注册 + 登录
const reg = await req('POST', '/auth/register', { user: ACC, password: PW, invite: INVITE });
check('注册成功', reg.code === 200 || reg.code === 201, JSON.stringify(reg.json));
const t = await token(ACC, PW);
check('登录取到 access', !!(t.json && t.json.accessToken));
const tok = t.json.accessToken;

// 2) 设备 A 首次写：rev 0 → 1
const g0 = await req('GET', '/db/progress', null, tok);
eq('初始 rev', g0.json.rev, 0);
const putA = await req('PUT', '/db/progress', { done: [1, 2], baseRev: g0.json.rev }, tok);
check('A 写入成功', putA.code === 200 && putA.json.rev === 1, JSON.stringify(putA.json));

// 3) 设备 B 读到 rev 1，写入 [3]
const gB = await req('GET', '/db/progress', null, tok);
eq('B 读到的 rev', gB.json.rev, 1);
const putB = await req('PUT', '/db/progress', { done: [3], baseRev: gB.json.rev }, tok);
check('B 写入成功', putB.code === 200, JSON.stringify(putB.json));

// 4) 设备 A 拿着旧 rev=1 再写 → 必须 409，且回服务端最新
const putA2 = await req('PUT', '/db/progress', { done: [1, 2], baseRev: 1 }, tok);
check('旧 rev 被拒 409', putA2.code === 409, 'code=' + putA2.code);
eq('409 回服务端快照', putA2.json.done, [3]);
eq('409 回新 rev', putA2.json.rev, 2);

// 5) A 合并（并集）后用新 rev 重推 → 成功，最终 [1,2,3]
const merged = [...new Set([...[1, 2], ...putA2.json.done])].sort((a, b) => a - b);
const putA3 = await req('PUT', '/db/progress', { done: merged, baseRev: putA2.json.rev }, tok);
check('合并重推成功', putA3.code === 200, JSON.stringify(putA3.json));
eq('最终并集', putA3.json.done, [1, 2, 3]);

// 6) 再读一次确认落盘
const gFinal = await req('GET', '/db/progress', null, tok);
eq('读回并集', gFinal.json.done, [1, 2, 3]);

// 7) 老客户端不带 baseRev：仍然覆盖成功（向后兼容）
const legacy = await req('PUT', '/db/progress', { done: [4] }, tok);
check('无 baseRev 兼容覆盖', legacy.code === 200 && JSON.stringify(legacy.json.done) === '[4]', JSON.stringify(legacy.json));

// 8) 清理：自助注销
const del = await req('POST', '/account/delete', { password: PW, confirm: true }, tok);
check('测试账号已注销', del.code === 200, JSON.stringify(del.json));

console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
