import { http } from '@kit.NetworkKit';

// 自建云的客户端。真实 AGC 云开发把这里换成 CloudFoundation Kit 的 cloudFunction / cloudDB 即可，
// 差别在“谁托管”，调用形态是一样的：一次请求 → 一个结构化返回 → 失败有明确错误。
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

export interface TokenResp {
  token: string;
  user: string;
  expiresAt: number;
}

export interface ToggleResp {
  requestId: string;
  done: number[];
  updatedAt: number;
}

// 预览器/模拟器里 10.0.2.2 指向宿主机；真机换成电脑局域网 IP，或换成你的服务端域名
const BASE: string = 'http://10.0.2.2:8787';
// 账号密码只用于换 token。演示期写常量，真实项目应由登录页输入、或走校园统一认证，不进包
const ACCOUNT: string = 'qzy';
const PASSWORD: string = 'harmony2026';

// token 放模块级内存：不落盘、不进包，进程结束即失效；真实项目里由平台 SDK 托管
let token: string = '';
let tokenUser: string = '';
let tokenExp: number = 0;

async function login(user: string, password: string): Promise<string> {
  let req: http.HttpRequest | null = null;
  try {
    req = http.createHttp();
    const resp: http.HttpResponse = await req.request(BASE + '/auth/token', {
      method: http.RequestMethod.POST,
      expectDataType: http.HttpDataType.STRING,
      connectTimeout: 8000,
      readTimeout: 8000,
      header: { 'Content-Type': 'application/json' },
      extraData: '{"user":"' + user + '","password":"' + password + '"}'
    });
    if (resp.responseCode === http.ResponseCode.UNAUTHORIZED) {
      throw new Error('账号或密码不对');
    }
    if (resp.responseCode === 429) {
      throw new Error('登录过于频繁，请稍后再试');
    }
    if (resp.responseCode !== http.ResponseCode.OK) {
      throw new Error('登录失败：' + resp.responseCode);
    }
    const text: string = resp.result as string;
    const data: TokenResp = JSON.parse(text) as TokenResp;
    token = data.token;
    tokenUser = data.user;
    tokenExp = data.expiresAt;
    return token;
  } catch (e) {
    throw e as Error;
  } finally {
    if (req !== null) {
      req.destroy();
    }
  }
}

// 提前 60 秒续签，避免"请求发出去了 token 刚好过期"
async function ensureToken(user: string, password: string): Promise<string> {
  const now: number = Date.now();
  if (token !== '' && tokenUser === user && tokenExp - 60000 > now) {
    return token;
  }
  return await login(user, password);
}

async function call(path: string, method: http.RequestMethod, body: string): Promise<string> {
  const bearer: string = await ensureToken(ACCOUNT, PASSWORD);
  // createHttp 也会抛，放进 try 外会跳过 finally 的销毁
  let req: http.HttpRequest | null = null;
  try {
    req = http.createHttp();
    const resp: http.HttpResponse = await req.request(BASE + path, {
      method: method,
      expectDataType: http.HttpDataType.STRING,
      connectTimeout: 8000,
      readTimeout: 8000,
      header: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + bearer
      },
      extraData: body
    });
    const text: string = resp.result as string;
    if (resp.responseCode === http.ResponseCode.UNAUTHORIZED) {
      // token 过期或被篡改：清掉本地缓存，下次调用自动重签
      token = '';
      throw new Error('云侧拒绝：token 无效或已过期');
    }
    if (resp.responseCode !== http.ResponseCode.OK) {
      throw new Error('云函数返回 ' + resp.responseCode + '：' + text);
    }
    return text;
  } catch (e) {
    throw e as Error;
  } finally {
    if (req !== null) {
      req.destroy();
    }
  }
}

// 云函数：拉课程清单
export async function cloudLessons(user: string): Promise<CloudLesson[]> {
  const text: string = await call('/fn/lessons?user=' + encodeURIComponent(user), http.RequestMethod.POST, '{}');
  const resp: LessonsResp = JSON.parse(text) as LessonsResp;
  return resp.list;
}

// 云数据库：读当前进度
export async function cloudProgress(user: string): Promise<ProgressResp> {
  const text: string = await call('/db/progress?user=' + encodeURIComponent(user), http.RequestMethod.GET, '');
  return JSON.parse(text) as ProgressResp;
}

// 云函数：切换某课打卡（写库后回全量，客户端以返回值为准，不靠本地猜）
export async function cloudToggle(user: string, lessonId: number): Promise<ToggleResp> {
  const payload: string = '{"lessonId":' + lessonId + '}';
  const text: string = await call('/fn/toggle?user=' + encodeURIComponent(user), http.RequestMethod.POST, payload);
  return JSON.parse(text) as ToggleResp;
}
