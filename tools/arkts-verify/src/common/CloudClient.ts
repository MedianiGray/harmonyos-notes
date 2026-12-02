import { http } from '@kit.NetworkKit';
import { BusinessError, systemDateTime } from '@kit.BasicServicesKit';
import { mergeDoneIds, needsResend, MergeResult } from '../logic/ProgressMerge';
import { RefreshGate, needsRefresh, classifyAuthFailure, shouldRefreshAfter401, AuthFailKind } from '../logic/AuthFlow';
import { NetFail, ClockSync } from '../logic/NetFail';

// 自建云的客户端。真实 AGC 把这里换成 CloudFoundation Kit（cloudFunction / cloudDB / cloudStorage），
// 调用形态一致：一次请求 → 结构化返回 → 失败有明确错误码。鉴权那层 AGC 由 SDK 托管，本文件可整段删。
export interface CloudLesson {
  id: number;
  title: string;
  minutes: number;
  chapter: string;
  done: boolean;
}

export interface LessonsResp {
  requestId: string;
  list: CloudLesson[];
}

export interface ProgressResp {
  user: string;
  done: number[];
  updatedAt: number;
  total: number;
  rev: number;
}

// PUT 结果：conflict=true 表示服务端已变，done/rev 是服务端最新快照，调用方合并后重试
export interface PutProgressResp {
  done: number[];
  rev: number;
  conflict: boolean;
}

// 服务端返回的是一对 token：access 短命、refresh 长命，二者都带 ver（吊销版本）与 sid（会话）
export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user: string;
  role: string;
  sid: string;
}

export interface SessionInfo {
  sid: string;
  device: string;
  ip: string;
  createdAt: number;
  lastSeen: number;
  current: boolean;
}

export interface RevokeResp {
  ok: boolean;
  sid: string;
  self: boolean;
}

export interface SessionsResp {
  user: string;
  count: number;
  list: SessionInfo[];
}

export interface ToggleResp {
  requestId: string;
  done: number[];
  updatedAt: number;
  rev: number;
}

// HTTPS：服务端用自签 CA 签的证书，客户端只信这一张（证书固定）。真机换局域网 IP
const BASE: string = 'https://10.0.2.2:8443';

// 固定的本地 CA（公钥证书，不是秘密）。caData 直接吃 PEM，不需要往 rawfile 塞证书再找路径
const CA_PEM: string = '-----BEGIN CERTIFICATE-----\nMIIDdzCCAl+gAwIBAgIUTkg7hYwBDWxe0V5KQifTSiHWkgkwDQYJKoZIhvcNAQEL\nBQAwQzEeMBwGA1UEAwwVSGFybW9ueUxlYXJuIExvY2FsIENBMRQwEgYDVQQKDAtN\nZWRpYW5pZ3JheTELMAkGA1UEBhMCQ04wHhcNMjYxMjAxMDEzNTMwWhcNMzYxMTI4\nMDEzNTMwWjBDMR4wHAYDVQQDDBVIYXJtb255TGVhcm4gTG9jYWwgQ0ExFDASBgNV\nBAoMC01lZGlhbmlncmF5MQswCQYDVQQGEwJDTjCCASIwDQYJKoZIhvcNAQEBBQAD\nggEPADCCAQoCggEBAK08V2EtMeWm53Cm/PTZPV1UAlNlcDzFnwxGooj11Z8El8uZ\nP8OH3r0jOKkdNsNf8LVXYC0sl8DHP0o3L3eFyOcSsXG4LKm/p+icZwp1vO6snJzx\nbDR35LLRmEoTFPvY41fLr9AYTrjACpFmUq3ZMuvjY24a4rTRdf+fbd9ebTVDTN3F\n7SAnNEXOhIG5M1/eykS2OmmfPVEWxooZ100zsQDQlcer/ctlZaSQhBv0Oc3sT3v7\nETHQBob7/Ef4ovlV7XnkNxH2kC6BYwwWBV80lgWyJTlzLuIZg0Pl5UieLbmGrytz\npjb7jLcmY9sUmSUj3ozaRirC5iWS+vlUGD2cQ98CAwEAAaNjMGEwHQYDVR0OBBYE\nFNqGtL5uMsDZsMPGVNonblk7lBFVMB8GA1UdIwQYMBaAFNqGtL5uMsDZsMPGVNon\nblk7lBFVMA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMA0GCSqGSIb3\nDQEBCwUAA4IBAQBj7bW3JgYO8TPsBySdlgD8U8c8jRCEwaNWQcb0Pe6yhjDvappA\nW+X/QiM/y8+/Y9BXg23uM9HyCT/FmllRtSzaGaqnic6RFy00QWzKkxLoQgj2/uVf\nlZyY8CQZIDCUSeLWm+AHg2o0tZLM12PcBuBRTE9GncivvT8y9KAsGQK6Mrzgi1W/\nLxytkwV+nstqG3RI8VgVp14L5lEoEiXNpw0cHCnYrRJ0kCnjUs3zsrITksYZUCr2\npy8QOgqu//5sgxXT/WgdHz/qwQL2I3EVYLgCTtem4eae8JVuHSsuxOA/meQyTVR+\nSYNgsL07eaEvFA3vkscLliNV5hdCSms8eaA3\n-----END CERTIFICATE-----';
// 凭据只存在内存，包体里没有任何账号密码——登录由 LoginPage 输入
const DEVICE: string = 'harmony-app';

let access: string = '';
let refresh: string = '';
let currentUser: string = '';
let accessExp: number = 0;
// 被吊销（被踢、改密、全设备下线）后不再自动重登，必须用户重新输密码
let revoked: boolean = false;
// 墙钟校正：退后台、手动改时间都会让 Date.now() 跳，用 uptime 兜住
const clock: ClockSync = new ClockSync();

function tickNow(): number {
  try {
    return systemDateTime.getUptime(systemDateTime.TimeType.STARTUP);
  } catch (e) {
    return 0; // 拿不到就退回纯墙钟，不因为一个时间接口挂了就登不上
  }
}

// 统一出口：墙钟跳了就按单调钟推算
function nowMs(): number {
  return clock.now(Date.now(), tickNow(), 60000);
}

interface HttpResult {
  code: number;
  text: string;
}

export function isLoggedIn(): boolean {
  return access !== '' || refresh !== '';
}

export function loggedUser(): string {
  return currentUser;
}

export function isRevoked(): boolean {
  return revoked;
}

// createHttp 也会抛：放进 try 且必须配 catch，只写 finally 时类型检查器会报 TS28040
async function request(path: string, payload: string, bearer: string, method?: http.RequestMethod): Promise<HttpResult> {
  let req: http.HttpRequest | null = null;
  try {
    req = http.createHttp();
    const resp: http.HttpResponse = await req.request(BASE + path, {
      method: method !== undefined ? method : (path.indexOf('/db/') === 0 ? http.RequestMethod.GET : http.RequestMethod.POST),
      expectDataType: http.HttpDataType.STRING,
      connectTimeout: 8000,
      readTimeout: 8000,
      // header 用一个字面量形状；无 token 时为空 Bearer，服务端据此判 401（ArkTS 不接受无类型的条件字面量）
      header: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + bearer
      },
      // 只信这张 CA：换成别的证书（含公网 CA 签的）都会握手失败
      caData: CA_PEM,
      extraData: payload
    });
    const r: HttpResult = { code: resp.responseCode, text: resp.result as string };
    return r;
  } catch (e) {
    // http 抛的是 BusinessError：分清断网/超时/证书，别让它冒充"服务端不认我"
    const be: BusinessError = e as BusinessError;
    const code: number = be.code === undefined ? 0 : be.code;
    throw new NetFail(code);
  } finally {
    if (req !== null) {
      req.destroy();
    }
  }
}

function applyPair(pair: TokenPair): void {
  access = pair.accessToken;
  refresh = pair.refreshToken;
  currentUser = pair.user;
  accessExp = pair.expiresAt;
  revoked = false;
  clock.mark(Date.now(), tickNow()); // 拿到新票时对齐一次基准
}

function clearAuth(): void {
  access = '';
  refresh = '';
  currentUser = '';
  accessExp = 0;
}

export async function login(user: string, password: string): Promise<void> {
  const r: HttpResult = await request('/auth/token',
    '{"user":"' + user + '","password":"' + password + '","device":"' + DEVICE + '"}', '');
  if (r.code === http.ResponseCode.UNAUTHORIZED) {
    throw new Error('账号或密码不对');
  }
  if (r.code === 429) {
    throw new Error('登录过于频繁，请稍后再试');
  }
  if (r.code !== http.ResponseCode.OK) {
    throw new Error('登录失败：' + r.code);
  }
  applyPair(JSON.parse(r.text) as TokenPair);
}

// 注册要邀请码；成功后不自动登录，由用户再登一次（少一条自动流程，少一个坑）
export async function register(user: string, password: string, invite: string): Promise<void> {
  const r: HttpResult = await request('/auth/register',
    '{"user":"' + user + '","password":"' + password + '","invite":"' + invite + '"}', '');
  if (r.code === 403) {
    throw new Error('邀请码不对');
  }
  if (r.code === 409) {
    throw new Error('这个账号已存在');
  }
  if (r.code === 400) {
    throw new Error('账号或密码不合规（密码至少 8 位）');
  }
  if (r.code !== 201 && r.code !== http.ResponseCode.OK) {
    throw new Error('注册失败：' + r.code);
  }
}

// 主动登出：删服务端会话，再清本地
export async function logout(): Promise<void> {
  if (refresh !== '') {
    try {
      await request('/auth/logout', '{"refresh":"' + refresh + '"}', '');
    } catch (e) {
      // 网络失败也要清本地，避免"看着已登出其实还连着"
    }
  }
  clearAuth();
}

// 改密：服务端会把所有会话清空，本地随之失效
export async function changePassword(oldPassword: string, newPassword: string): Promise<void> {
  const bearer: string = await ensureAccess();
  const r: HttpResult = await request('/auth/password',
    '{"oldPassword":"' + oldPassword + '","newPassword":"' + newPassword + '"}', bearer);
  if (r.code === 401) {
    throw new Error('旧密码不对');
  }
  if (r.code === 400) {
    throw new Error('新密码至少 8 位');
  }
  if (r.code !== http.ResponseCode.OK) {
    throw new Error('改密失败：' + r.code);
  }
  clearAuth();
  revoked = true;
}

// 用 refresh 换新的一对。服务端会轮换 jti，旧的 refresh 立刻作废。
// 因此绝不能让两个请求同时刷：后来者会被 401 踢成「已吊销」——用 gate 串成一次。
const gate: RefreshGate = new RefreshGate();

// 唯一的"判死"入口：清凭证 + 置 revoked，谁也别各写一遍
function refuseSession(): Error {
  clearAuth();
  revoked = true;
  return new Error('会话已被吊销，请重新登录');
}

async function refreshPair(): Promise<void> {
  if (refresh === '') {
    throw new Error('未登录');
  }
  const r: HttpResult = await request('/auth/refresh', '{"refresh":"' + refresh + '"}', '');
  if (r.code !== http.ResponseCode.OK) {
    // 只有服务端明确说「票不认」才判死；502/503 是它自己病了，清掉凭证等于替它惩罚用户
    if (classifyAuthFailure(r.code) === AuthFailKind.Revoked) {
      throw refuseSession();
    }
    throw new Error('续签暂时失败（' + r.code + '），稍后重试');
  }
  applyPair(JSON.parse(r.text) as TokenPair);
}

// 提前 60 秒续签：避免请求在路上刚好过期
async function ensureAccess(): Promise<string> {
  if (revoked) {
    throw new Error('会话已被吊销，请重新登录');
  }
  const now: number = nowMs();
  if (!needsRefresh(access, accessExp, now, 60000)) {
    return access;
  }
  if (refresh === '') {
    throw new Error('未登录');
  }
  await gate.run(refreshPair);
  return access;
}

async function call(path: string, body: string, retried: boolean, sentAccess?: string): Promise<string> {
  const bearer: string = await ensureAccess();
  const sent: string = sentAccess !== undefined ? sentAccess : bearer;
  const r: HttpResult = await request(path, body, bearer);
  const text: string = r.text;
  if (r.code === http.ResponseCode.UNAUTHORIZED) {
    if (retried) {
      // 换了新票还是 401，才是"这个会话真的不行"；走统一点，别只清凭证不置标记
      throw refuseSession();
    }
    // 只重试一次。若票已被别人换掉，直接拿新票重试，省一个往返
    if (shouldRefreshAfter401(sent, access)) {
      await gate.run(refreshPair);
    } else {
      // 票已被别人换掉：等它换完再重试，否则拿的可能还是那张旧票
      await gate.idle();
    }
    return await call(path, body, true, access);
  }
  if (r.code !== http.ResponseCode.OK) {
    throw new Error('云函数返回 ' + r.code + '：' + text);
  }
  return text;
}

// 云函数：拉课程清单
export async function cloudLessons(): Promise<CloudLesson[]> {
  const text: string = await call('/fn/lessons', '{}', false);
  const resp: LessonsResp = JSON.parse(text) as LessonsResp;
  return resp.list;
}

// 云数据库：读当前进度（uid 由服务端从 token 解出，客户端传不进去也不需要传）
export async function cloudProgress(): Promise<ProgressResp> {
  const text: string = await call('/db/progress', '', false);
  return JSON.parse(text) as ProgressResp;
}

// 推全量进度。带 baseRev 做乐观并发：服务端版本变了就返 409 语义（conflict=true），
// 调用方拿服务端快照做并集合并，再重试一次；绝不在版本不明时强行覆盖。
export async function putProgress(ids: number[], baseRev: number, retried?: boolean): Promise<PutProgressResp> {
  const bearer: string = await ensureAccess();
  const items: string[] = [];
  for (let i = 0; i < ids.length; i++) {
    items.push(ids[i].toString());
  }
  const payload: string = '{"done":[' + items.join(',') + '],"baseRev":' + baseRev.toString() + '}';
  const r: HttpResult = await request('/db/progress', payload, bearer, http.RequestMethod.PUT);
  if (r.code === http.ResponseCode.UNAUTHORIZED) {
    if (retried === true) {
      clearAuth();
      throw new Error('鉴权失败，请重新登录');
    }
    await refreshPair();
    return await putProgress(ids, baseRev, true);
  }
  const parsed: ProgressResp = JSON.parse(r.text) as ProgressResp;
  if (r.code === 409) {
    const conflict: PutProgressResp = { done: parsed.done, rev: parsed.rev, conflict: true };
    return conflict;
  }
  if (r.code !== http.ResponseCode.OK) {
    throw new Error('进度保存失败 ' + r.code + '：' + r.text);
  }
  const okResp: PutProgressResp = { done: parsed.done, rev: parsed.rev, conflict: false };
  return okResp;
}

// 端到端合并推送：GET 拿 rev 与服务端 done → 并集 → PUT。
// PUT 撞上 409 说明别的设备刚写过：用服务端快照再合并一次，只重推一次；
// 若合并后与服务端完全等价，就不写了，直接采纳服务端版本。
export async function pushProgressMerged(local: number[]): Promise<number[]> {
  const snap: ProgressResp = await cloudProgress();
  let merged: number[] = mergeDoneIds(local, snap.done).done;
  let r: PutProgressResp = await putProgress(merged, snap.rev);
  if (r.conflict) {
    const again: MergeResult = mergeDoneIds(merged, r.done);
    merged = again.done;
    if (!needsResend(merged, r.done)) {
      return r.done;
    }
    r = await putProgress(merged, r.rev);
  }
  return r.done;
}

// 云函数：切换打卡，服务端回全量，客户端以返回值为准
export async function cloudToggle(lessonId: number): Promise<ToggleResp> {
  const payload: string = '{"lessonId":' + lessonId + '}';
  const text: string = await call('/fn/toggle', payload, false);
  return JSON.parse(text) as ToggleResp;
}

export interface DeletedDetail {
  account: string;
  sessions: number;
  progress: boolean;
  blobs: number;
}

export interface DeleteResp {
  ok: boolean;
  deleted: DeletedDetail;
}

// 注销账号：服务端验口令后清掉账号、全部会话、进度与对象。成功后本地凭据一并作废
export async function deleteAccount(password: string): Promise<DeletedDetail> {
  const bearer: string = await ensureAccess();
  const r: HttpResult = await request('/account/delete',
    '{"password":"' + password + '","confirm":true}', bearer);
  if (r.code === http.ResponseCode.UNAUTHORIZED) {
    throw new Error('密码不对');
  }
  if (r.code === 400) {
    throw new Error('缺少确认步骤');
  }
  if (r.code !== http.ResponseCode.OK) {
    throw new Error('注销失败：' + r.code);
  }
  const resp: DeleteResp = JSON.parse(r.text) as DeleteResp;
  clearAuth();
  revoked = true;
  return resp.deleted;
}

// 会话列表：看有哪些设备连着
export async function cloudSessions(): Promise<SessionInfo[]> {
  const text: string = await call('/auth/sessions', '', false);
  const resp: SessionsResp = JSON.parse(text) as SessionsResp;
  return resp.list;
}

// 踢掉指定设备：只能踢自己的，服务端按 token 里的 uid 校验
export async function cloudRevokeSession(sid: string): Promise<boolean> {
  const payload: string = '{"sid":"' + sid + '"}';
  const text: string = await call('/auth/sessions/revoke', payload, false);
  const r: RevokeResp = JSON.parse(text) as RevokeResp;
  // 踢的是自己：本地凭据一起清掉，并进入"被吊销"状态，不再自动重登
  if (r.self) {
    clearAuth();
    revoked = true;
  }
  return r.ok;
}
