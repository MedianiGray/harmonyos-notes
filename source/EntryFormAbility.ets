import { Want } from '@kit.AbilityKit';
import { formBindingData, FormExtensionAbility, formProvider } from '@kit.FormKit';
import { preferences } from '@kit.ArkData';
import { shouldRefresh, parseDoneIds, formSnapshot, FormSnapshot } from 'libcommon';

const STORE_NAME: string = 'studyStore';
const KEY_DONE: string = 'doneIds';
const KEY_COUNT: string = 'doneCount';
const KEY_LAST: string = 'lastRefreshAt';
const KEY_TOTAL: string = 'totalLessons';
// 任务总数的缺省值。真值由主应用在同步课程列表后写入 studyStore 的 totalLessons，
// 卡片不再写死 4——否则云端课表一变，卡片分母永远是旧的
const DEFAULT_TOTAL: number = 4;
// 卡片刷新最小间隔：桌面反复点刷新时，60 秒内只发一次，避免刷屏与耗电
const MIN_INTERVAL_MS: number = 60000;

export default class EntryFormAbility extends FormExtensionAbility {
  // 卡片首次被添加到桌面时调用，必须同步返回数据
  onAddForm(want: Want): formBindingData.FormBindingData {
    return this.buildData();
  }

  // 卡片内 postCardAction 发 message 事件时走到这里
  onFormEvent(formId: string, message: string): void {
    if (message.indexOf('refresh') < 0) {
      return;
    }
    const now: number = Date.now();
    const last: number = this.readLastRefresh();
    if (!shouldRefresh(last, now, MIN_INTERVAL_MS)) {
      console.info('refresh throttled: ' + (now - last).toString() + 'ms since last');
      return;
    }
    this.writeLastRefresh(now);
    formProvider.updateForm(formId, this.buildData()).catch((err: Error) => {
      console.error('updateForm failed: ' + JSON.stringify(err));
    });
  }

  onRemoveForm(formId: string): void {
    console.info('form removed: ' + formId);
  }

  // 卡片进程读不了异步 RDB，只认主应用投影过来的 doneCount；
  // 旧版本没写过 doneCount 时回退解析 doneIds，保证升级后卡片不空白
  readDoneCount(): number {
    try {
      const store = preferences.getPreferencesSync(this.context, { name: STORE_NAME });
      const raw: string = store.getSync(KEY_COUNT, '') as string;
      const n: number = Number.parseInt(raw);
      if (Number.isFinite(n) && n >= 0) {
        return n;
      }
      return parseDoneIds(store.getSync(KEY_DONE, '[]') as string).length;
    } catch (e) {
      return 0;
    }
  }

  readTotal(): number {
    try {
      const store = preferences.getPreferencesSync(this.context, { name: STORE_NAME });
      const raw: string = store.getSync(KEY_TOTAL, '') as string;
      const n: number = Number.parseInt(raw);
      return Number.isFinite(n) && n > 0 ? n : DEFAULT_TOTAL;
    } catch (e) {
      return DEFAULT_TOTAL;
    }
  }

  readLastRefresh(): number {
    try {
      const store = preferences.getPreferencesSync(this.context, { name: STORE_NAME });
      const raw: string = store.getSync(KEY_LAST, '0') as string;
      const n: number = Number.parseInt(raw);
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch (e) {
      return 0;
    }
  }

  writeLastRefresh(ms: number): void {
    try {
      const store = preferences.getPreferencesSync(this.context, { name: STORE_NAME });
      store.putSync(KEY_LAST, ms.toString());
      store.flush();
    } catch (e) {
      console.error('write lastRefresh failed: ' + JSON.stringify(e));
    }
  }

  // 关键：这里全程用同步 API。onAddForm 只能同步返回，用 await 会拿到空值
  buildData(): formBindingData.FormBindingData {
    const done: number = this.readDoneCount();
    const snap: FormSnapshot = formSnapshot(done, this.readTotal());
    const data: Record<string, Object> = {
      'doneText': snap.doneText,
      'percent': snap.percent
    };
    return formBindingData.createFormBindingData(data);
  }
}
