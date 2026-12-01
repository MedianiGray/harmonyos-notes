import { preferences } from '@kit.ArkData';
import { common } from '@kit.AbilityKit';

// 存一个"已打卡任务 id 列表"，杀进程重开还在
const STORE_NAME: string = 'studyStore';
const KEY_DONE: string = 'doneIds';

export class Store {
  // 初始化后非空；未初始化时所有读写降级为空操作，不崩
  private store: preferences.Preferences | null = null;

  // 在页面 aboutToAppear 里调一次即可
  async init(context: common.UIAbilityContext): Promise<void> {
    // getPreferences 会抛异常（参数非法、沙箱不可写等），这里兜住，失败就降级为只读内存
    try {
      this.store = await preferences.getPreferences(context, { name: STORE_NAME });
    } catch (e) {
      this.store = null;
      console.error('[Store] 初始化失败：' + JSON.stringify(e));
    }
  }

  async loadDoneIds(): Promise<number[]> {
    if (this.store === null) {
      return [];
    }
    try {
      const raw: string = await this.store.get(KEY_DONE, '[]') as string;
      return JSON.parse(raw) as number[];
    } catch (e) {
      // get 会抛异常；数据被写坏时也不要炸，统一返回空列表
      console.error('[Store] 读取失败：' + JSON.stringify(e));
      return [];
    }
  }

  async saveDoneIds(ids: number[]): Promise<void> {
    if (this.store === null) {
      return;
    }
    try {
      await this.store.put(KEY_DONE, JSON.stringify(ids));
      // 不 flush 只写内存，杀进程就丢
      await this.store.flush();
    } catch (e) {
      // 写盘失败要往上抛，调用方靠它回滚 UI 状态
      console.error('[Store] 写入失败：' + JSON.stringify(e));
      throw e as Error;
    }
  }
}
