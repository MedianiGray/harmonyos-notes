import { Want } from '@kit.AbilityKit';
import { formBindingData, FormExtensionAbility, formProvider } from '@kit.FormKit';
import { preferences } from '@kit.ArkData';

const STORE_NAME: string = 'studyStore';
const KEY_DONE: string = 'doneIds';
// 任务总数。注意：这是写死的，云端同步列表后会失真，见说明文档"坑"一节
const TOTAL: number = 4;

export default class EntryFormAbility extends FormExtensionAbility {
  // 卡片首次被添加到桌面时调用，必须同步返回数据
  onAddForm(want: Want): formBindingData.FormBindingData {
    return this.buildData();
  }

  // 卡片内 postCardAction 发 message 事件时走到这里
  onFormEvent(formId: string, message: string): void {
    if (message.indexOf('refresh') >= 0) {
      formProvider.updateForm(formId, this.buildData()).catch((err: Error) => {
        console.error('updateForm failed: ' + JSON.stringify(err));
      });
    }
  }

  onRemoveForm(formId: string): void {
    console.info('form removed: ' + formId);
  }

  // 关键：这里全程用同步 API。onAddForm 只能同步返回，用 await 会拿到空值
  buildData(): formBindingData.FormBindingData {
    let doneCount: number = 0;
    try {
      const store = preferences.getPreferencesSync(this.context, { name: STORE_NAME });
      const raw: string = store.getSync(KEY_DONE, '[]') as string;
      const ids: number[] = JSON.parse(raw) as number[];
      doneCount = ids.length;
    } catch (e) {
      doneCount = 0;
    }

    const percent: number = TOTAL > 0 ? Math.round(doneCount * 100 / TOTAL) : 0;
    const data: Record<string, Object> = {
      'doneText': doneCount + ' / ' + TOTAL,
      'percent': percent
    };
    return formBindingData.createFormBindingData(data);
  }
}
