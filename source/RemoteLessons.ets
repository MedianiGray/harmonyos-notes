import { http } from '@kit.NetworkKit';

// 云端返回体结构。换自己的接口时改这里
export interface RemoteLesson {
  id: number;
  title: string;
  minutes: number;
}

// 换成你自己的接口地址即可。这里用公开测试接口，无需注册
const ENDPOINT: string = 'https://jsonplaceholder.typicode.com/todos';

// 拉取成功返回列表；失败直接 throw，由调用方兜底
export async function fetchLessons(): Promise<RemoteLesson[]> {
  // createHttp 本身也可能抛，放在 try 外会跳过 finally 的销毁
  let req: http.HttpRequest | null = null;
  try {
    req = http.createHttp();
    const resp: http.HttpResponse = await req.request(ENDPOINT, {
      method: http.RequestMethod.GET,
      expectDataType: http.HttpDataType.STRING,
      connectTimeout: 10000,
      readTimeout: 10000,
      header: { 'Content-Type': 'application/json' }
    });

    if (resp.responseCode !== http.ResponseCode.OK) {
      throw new Error('HTTP ' + resp.responseCode);
    }

    const body: string = resp.result as string;
    const raw: TodoItem[] = JSON.parse(body) as TodoItem[];

    // 接口字段和我们的模型对不齐，在这里做一层映射
    const out: RemoteLesson[] = [];
    const limit: number = raw.length > 12 ? 12 : raw.length;
    for (let i = 0; i < limit; i++) {
      out.push({ id: raw[i].id, title: raw[i].title, minutes: 30 });
    }
    return out;
  } catch (e) {
    // 抛给页面层统一提示“同步失败”，这里只补一条日志便于排查
    console.error('[RemoteLessons] 拉取失败：' + JSON.stringify(e));
    throw e as Error;
  } finally {
    // 用完必须销毁，否则连接不释放；createHttp 失败时 req 为空
    if (req !== null) {
      req.destroy();
    }
  }
}

interface TodoItem {
  id: number;
  title: string;
  completed: boolean;
}
