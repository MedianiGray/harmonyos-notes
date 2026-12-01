import cloud from '@hw-agconnect/cloud';
import { initialize, JsonTypeInfo } from '@hw-agconnect/hmcore';
import { common } from '@kit.AbilityKit';
import { util } from '@kit.ArkTS';
import { CloudLesson, LessonsResp, ProgressResp, ToggleResp } from './CloudClient';

// AGC 适配层：接口形状与 CloudClient 完全一致，换托管时界面与业务代码不动，只把 import 换成这个文件。
// 运行前提只有一个配置：resources/rawfile/agconnect-services.json（账号开通后在 AGC 控制台下载）。
// 这里不做"假成功"：没配置就明确报错，绝不静默返回空数据。

let ready: boolean = false;

// 读 rawfile 里的配置并初始化 SDK。文件不存在返回 false，由调用方决定降级到自建云
export async function initAgc(ctx: common.Context): Promise<boolean> {
  if (ready) {
    return true;
  }
  let bytes: Uint8Array;
  try {
    bytes = await ctx.resourceManager.getRawFileContent('agconnect-services.json');
  } catch (e) {
    return false;
  }
  const text: string = new util.TextDecoder('utf-8').decodeToString(bytes);
  const parsed: JsonTypeInfo = JSON.parse(text) as JsonTypeInfo;
  initialize(ctx, parsed);
  ready = true;
  return true;
}

function ensureReady(): void {
  if (!ready) {
    throw new Error('AGC 未初始化：缺 rawfile/agconnect-services.json');
  }
}

// 云函数：AGC 侧的 name 与自建云的 path 一一对应，参数语义相同
async function callFn(name: string, params: string): Promise<string> {
  ensureReady();
  const res = await cloud.callFunction({
    name: name,
    params: JSON.parse(params) as object
  });
  // getValue 的声明是 any，转成字符串再过一次类型，业务层只拿 interface
  return JSON.stringify(res.getValue());
}

export async function agcLessons(): Promise<CloudLesson[]> {
  const text: string = await callFn('lessons', '{}');
  const resp: LessonsResp = JSON.parse(text) as LessonsResp;
  return resp.list;
}

export async function agcProgress(): Promise<ProgressResp> {
  const text: string = await callFn('progress', '{}');
  return JSON.parse(text) as ProgressResp;
}

export async function agcToggle(lessonId: number): Promise<ToggleResp> {
  const text: string = await callFn('toggle', '{"lessonId":' + lessonId + '}');
  return JSON.parse(text) as ToggleResp;
}

// 云存储：AGC 用沙箱本地路径 + 云端路径，与自建云的 PUT /blob 等价
export async function agcUploadNote(localPath: string, cloudPath: string): Promise<number> {
  ensureReady();
  const r = await cloud.storage().upload({ localPath: localPath, cloudPath: cloudPath });
  return r.bytesTransferred;
}
