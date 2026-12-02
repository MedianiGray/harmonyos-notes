// 错误 → 界面该怎么说话：一句给用户，一个布尔决定要不要给"重试"。
// 分开的理由：网络类错误重试有意义，业务类（密码不对、邀请码无效）重试只是让人重复犯错。
import { NetFail } from './NetFail';

export class ErrorHint {
  text: string = '';
  retryable: boolean = false;

  constructor(text: string, retryable: boolean) {
    this.text = text;
    this.retryable = retryable;
  }
}

export function hintOf(e: Error): ErrorHint {
  if (e instanceof NetFail) {
    const n: NetFail = e as NetFail;
    return new ErrorHint(n.message, n.retryable);
  }
  return new ErrorHint(e.message, false);
}
