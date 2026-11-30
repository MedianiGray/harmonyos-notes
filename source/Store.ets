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
    this.store = await preferences.getPreferences(context, { name: STORE_NAME });
  }

  async loadDoneIds(): Promise<number[]> {
    if (this.store === null) {
      return [];
    }
    const raw: string = await this.store.get(KEY_DONE, '[]') as string;
    try {
      return JSON.parse(raw) as number[];
    } catch (e) {
      // 数据被写坏时不要炸，返回空列表
      return [];
    }
  }

  async saveDoneIds(ids: number[]): Promise<void> {
    if (this.store === null) {
      return;
    }
    await this.store.put(KEY_DONE, JSON.stringify(ids));
    // 不 flush 只写内存，杀进程就丢
    await this.store.flush();
  }
}
