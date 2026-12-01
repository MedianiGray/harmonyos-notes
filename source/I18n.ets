import { common } from '@kit.AbilityKit';

// 运行时文案取值：$r 只能在 UI 参数位用，一旦要拼进变量、写进 @State，
// 就得换成 getStringSync 主动取串——这样 tip 仍是 string，比较与拼接都不用改。
export function tr(ctx: common.Context, res: Resource): string {
  try {
    return ctx.resourceManager.getStringSync(res);
  } catch (e) {
    console.error('[I18n] 取文案失败 ' + JSON.stringify(e));
    return '';
  }
}

export function trArgs(ctx: common.Context, res: Resource, args: Array<string | number>): string {
  try {
    return ctx.resourceManager.getStringSync(res, ...args);
  } catch (e) {
    console.error('[I18n] 取文案失败 ' + JSON.stringify(e));
    return '';
  }
}
