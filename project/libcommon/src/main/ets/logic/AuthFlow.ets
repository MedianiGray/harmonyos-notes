// 鉴权流的纯逻辑：到期判断 + 续签去重。
// 抽出来的理由：并发过期时会各自发起续签，服务端 refresh 用过即轮换，第二个必被 401 → 用户被踢下线。
export class RefreshGate {
  private inflight: Promise<void> | null = null;
  private runs: number = 0;

  // 同一时刻只允许一次刷新在途；后来者等待同一个 Promise
  async run(fn: () => Promise<void>): Promise<void> {
    if (this.inflight !== null) {
      await this.inflight;
      return;
    }
    const p: Promise<void> = fn();
    this.inflight = p;
    this.runs += 1;
    try {
      await p;
    } finally {
      if (this.inflight === p) {
        this.inflight = null;
      }
    }
  }

  // 等别人把票换好再动手：自己没有刷新任务，但票正在被别人换，这时候直接用旧票重试必再 401
  async idle(): Promise<void> {
    const p: Promise<void> | null = this.inflight;
    if (p !== null) {
      await p;
    }
  }

  // 实际发起过几次刷新（给单测与仿真用）
  count(): number {
    return this.runs;
  }

  inFlight(): boolean {
    return this.inflight !== null;
  }
}

// 换票失败不等于身份被判死。401/403 是服务端明确说「这张票不认」，其余（5xx、0、超时）
// 是服务端或链路暂时不行——把它当吊销会让一次 502 变成「请重新输密码」。
// ArkTS 不支持字符串字面量联合类型，用常量类代替枚举之外的写法
export class AuthFailKind {
  static readonly Revoked: string = 'revoked';
  static readonly Transient: string = 'transient';
}

export function classifyAuthFailure(code: number): string {
  if (code === 401 || code === 403) {
    return AuthFailKind.Revoked;
  }
  return AuthFailKind.Transient;
}

// 401 之后要不要再刷一次：如果票已经被别人换掉（当前票 != 发出时那张），
// 直接拿新票重试就够，多刷一次只是白走一个往返。
export function shouldRefreshAfter401(sentAccess: string, currentAccess: string): boolean {
  if (currentAccess === '') {
    return true;
  }
  return sentAccess === currentAccess;
}

// 提前 margin 秒续签：避免请求在路上刚好过期
export function needsRefresh(access: string, accessExp: number, now: number, margin: number): boolean {
  if (access === '') {
    return true;
  }
  return accessExp - margin <= now;
}
