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

export interface ToggleResp {
  requestId: string;
  done: number[];
  updatedAt: number;
}

// 预览器/模拟器里 10.0.2.2 指向宿主机；真机换成电脑局域网 IP，或换成你的服务端域名
const BASE: string = 'http://10.0.2.2:8787';
// 与 server.mjs 的 APP_KEY 对应。真实 AGC 由平台侧 token 承担，客户端不存密钥
const APP_KEY: string = 'learn-demo-key';

async function call(path: string, method: http.RequestMethod, body: string): Promise<string> {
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
        'x-app-key': APP_KEY
      },
      extraData: body
    });
    const text: string = resp.result as string;
    if (resp.responseCode === http.ResponseCode.UNAUTHORIZED) {
      throw new Error('云侧拒绝：APP_KEY 不匹配');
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
