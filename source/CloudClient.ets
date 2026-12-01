import { http } from '@kit.NetworkKit';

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

export interface ToggleResp {
  requestId: string;
  done: number[];
  updatedAt: number;
}

// 预览器/模拟器里 10.0.2.2 指向宿主机；真机换局域网 IP 或域名
const BASE: string = 'http://10.0.2.2:8787';
// 账号密码只用于换 token。演示期写常量，真实项目由登录页输入或走统一认证，不进包
const ACCOUNT: string = 'qzy';
const PASSWORD: string = 'harmony2026';
const DEVICE: string = 'harmony-phone';

// token 全放模块级内存：不落盘、不进包，进程结束即失效
let access: string = '';
let refresh: string = '';
let authUser: string = '';
let accessExp: number = 0;

interface HttpResult {
  code: number;
  text: string;
}

// createHttp 也会抛：放进 try 且必须配 catch，只写 finally 时类型检查器会报 TS28040
async function request(path: string, payload: string, bearer: string): Promise<HttpResult> {
  let req: http.HttpRequest | null = null;
  try {
    req = http.createHttp();
    const resp: http.HttpResponse = await req.request(BASE + path, {
      method: path.indexOf('/db/') === 0 ? http.RequestMethod.GET : http.RequestMethod.POST,
      expectDataType: http.HttpDataType.STRING,
      connectTimeout: 8000,
      readTimeout: 8000,
      // header 用一个字面量形状；无 token 时为空 Bearer，服务端据此判 401（ArkTS 不接受无类型的条件字面量）
      header: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + bearer
      },
      extraData: payload
    });
    const r: HttpResult = { code: resp.responseCode, text: resp.result as string };
    return r;
  } catch (e) {
    throw e as Error;
  } finally {
    if (req !== null) {
      req.destroy();
    }
  }
}

async function login(user: string, password: string): Promise<void> {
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

function applyPair(pair: TokenPair): void {
  access = pair.accessToken;
  refresh = pair.refreshToken;
  authUser = pair.user;
  accessExp = pair.expiresAt;
}

// 用 refresh 换新的一对。服务端会轮换 jti，旧的 refresh 立刻作废
async function refreshPair(): Promise<void> {
  if (refresh === '') {
    throw new Error('没有 refresh，需重新登录');
  }
  const r: HttpResult = await request('/auth/refresh', '{"refresh":"' + refresh + '"}', '');
  if (r.code !== http.ResponseCode.OK) {
    refresh = '';
    access = '';
    throw new Error('会话已被吊销，请重新登录');
  }
  applyPair(JSON.parse(r.text) as TokenPair);
}

// 提前 60 秒续签：避免请求在路上刚好过期
async function ensureAccess(): Promise<string> {
  const now: number = Date.now();
  if (access !== '' && authUser === ACCOUNT && accessExp - 60000 > now) {
    return access;
  }
  if (refresh !== '') {
    try {
      await refreshPair();
      return access;
    } catch (e) {
      // refresh 也废了，落到重新登录
    }
  }
  await login(ACCOUNT, PASSWORD);
  return access;
}

async function call(path: string, body: string, retried: boolean): Promise<string> {
  const bearer: string = await ensureAccess();
  const r: HttpResult = await request(path, body, bearer);
  const text: string = r.text;
  if (r.code === http.ResponseCode.UNAUTHORIZED) {
    if (retried) {
      access = '';
      throw new Error('鉴权失败：' + text);
    }
    // 401 只重试一次：先试 refresh，refresh 不行再登录，绝不死循环
    try {
      await refreshPair();
    } catch (e) {
      access = '';
      await login(ACCOUNT, PASSWORD);
    }
    return await call(path, body, true);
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

// 云函数：切换打卡，服务端回全量，客户端以返回值为准
export async function cloudToggle(lessonId: number): Promise<ToggleResp> {
  const payload: string = '{"lessonId":' + lessonId + '}';
  const text: string = await call('/fn/toggle', payload, false);
  return JSON.parse(text) as ToggleResp;
}
