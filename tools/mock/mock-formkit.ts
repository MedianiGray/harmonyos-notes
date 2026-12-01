// @kit.FormKit 的可脚本化替身：卡片数据构造 + updateForm 计数与故障注入。
// FormExtensionAbility 基类只提供子类要用到的 context 与生命周期外壳。
export interface FormBindingDataT {
  data: Record<string, Object>;
}

let updateCount = 0;
let updateFail: Error | null = null;
export const updates: string[] = [];

export function resetForm(): void {
  updateCount = 0;
  updateFail = null;
  updates.length = 0;
}

export function updateTimes(): number {
  return updateCount;
}

export function setUpdateFail(err: Error | null): void {
  updateFail = err;
}

export class FormExtensionAbility {
  context: Record<string, Object> = {};
}

export namespace formBindingData {
  export type FormBindingData = FormBindingDataT;

  export function createFormBindingData(obj: Record<string, Object>): FormBindingDataT {
    return { data: obj };
  }
}

export namespace formProvider {
  export function updateForm(formId: string, data: FormBindingDataT): Promise<void> {
    if (updateFail) {
      const e = updateFail;
      updateFail = null;
      return Promise.reject(e);
    }
    updateCount += 1;
    updates.push(formId);
    return Promise.resolve();
  }
}
