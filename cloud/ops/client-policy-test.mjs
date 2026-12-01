// 客户端策略模拟：验证"被吊销不自动重登"。用与 CloudClient.ets 同构的状态机跑真服务端
import https from 'node:https';
import fs from 'node:fs';

const CA = fs.readFileSync(new URL('../tls/ca.pem', import.meta.url));
const agent = new https.Agent({ ca: CA });
let tokenCalls = 0;

function call(path, body, bearer) {
  if (path === '/auth/token') tokenCalls += 1;
  return new Promise((resolve, reject) => {
    const req = https.request('https://127.0.0.1:8443' + path, {
      method: (path.startsWith('/db/') || path === '/auth/sessions') ? 'GET' : 'POST',
      agent,
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (bearer || '') }
    }, res => {
      let buf = '';
      res.on('data', d => buf += d);
      res.on('end', () => resolve({ code: res.statusCode, body: buf ? JSON.parse(buf) : {} }));
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

// —— 与 CloudClient 同构的会话状态机
class Client {
  constructor(name) { this.name = name; this.access = ''; this.refresh = ''; this.exp = 0; this.revoked = false; this.reloginAfterRevoke = 0; }
  apply(p) { this.access = p.accessToken; this.refresh = p.refreshToken; this.exp = p.expiresAt; this.revoked = false; }
  async login(user, pw) {
    const r = await call('/auth/token', { user, password: pw, device: this.name });
    if (r.code !== 200) throw new Error('login ' + r.code);
    this.apply(r.body);
  }
  async refreshPair() {
    if (this.revoked) throw new Error('revoked');
    const r = await call('/auth/refresh', { refresh: this.refresh });
    if (r.code !== 200) { this.access = ''; this.refresh = ''; this.revoked = true; throw new Error('会话已被吊销，请重新登录'); }
    this.apply(r.body);
  }
  async doCall(path, body) {
    if (this.revoked) throw new Error('revoked');
    if (!(this.access && this.exp - 60000 > Date.now())) await this.refreshPair();
    const r = await call(path, body, this.access);
    if (r.code !== 401) return r;
    // 客户端旧逻辑会在这里"偷偷重登"——新策略禁止
    this.reloginAfterRevoke += 0;
    await this.refreshPair();  // 失败即抛，不降级到 login
    return call(path, body, this.access);
  }
}

const ok = (t, c) => console.log((c ? 'PASS ' : 'FAIL ') + t);
// 每次跑用一个新账号，避免受上一轮改密影响
const USER = 'sim' + Date.now().toString(36).slice(-6);
const P0 = 'initpass123';
const reg = await call('/auth/register', { user: USER, password: P0, invite: 'harmony-2026' });
ok('邀请码注册新账号 ' + USER, reg.code === 201);
const phone = new Client('phone'), tablet = new Client('tablet');
await phone.login(USER, P0);
await tablet.login(USER, P0);
ok('两台登录成功', phone.access !== '' && tablet.access !== '');
const ses = await call('/auth/sessions', null, phone.access);
const tSid = ses.body.list.find(s => !s.current).sid;
const rv = await call('/auth/sessions/revoke', { sid: tSid }, phone.access);
console.log('  revoke =', rv.code, JSON.stringify(rv.body), 'sid=' + tSid);

const before = tokenCalls;
let msg = '', res = null;
try { res = await tablet.doCall('/fn/lessons', {}); } catch (e) { msg = e.message; }
console.log('  tablet result =', res && res.code);
console.log('  msg =', JSON.stringify(msg));
ok('tablet 被踢后调用抛错', msg.includes('吊销'));
ok('tablet 未自动重登（/auth/token 调用数不变）', tokenCalls === before);
ok('phone 不受影响', (await phone.doCall('/db/progress', null)).code === 200);

const p2 = new Client('phone'); await p2.login(USER, P0);
const r = await call('/auth/password', { oldPassword: P0, newPassword: 'newpass456' }, p2.access);
ok('改密返回 200 且清会话', r.code === 200 && r.body.sessionsCleared >= 1);
const before2 = tokenCalls;
let msg2 = '';
try { await p2.doCall('/fn/lessons', {}); } catch (e) { msg2 = e.message; }
ok('改密后原 access 立即失效', msg2.includes('吊销') || msg2.includes('重新登录'));
ok('改密后也不自动重登', tokenCalls === before2);
ok('新密码可登录', (await call('/auth/token', { user: USER, password: 'newpass456' })).code === 200);
ok('旧密码被拒', (await call('/auth/token', { user: USER, password: P0 })).code === 401);
