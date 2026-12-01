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

  // 实际发起过几次刷新（给单测与仿真用）
  count(): number {
    return this.runs;
  }

  inFlight(): boolean {
    return this.inflight !== null;
  }
}

// 提前 margin 秒续签：避免请求在路上刚好过期
export function needsRefresh(access: string, accessExp: number, now: number, margin: number): boolean {
  if (access === '') {
    return true;
  }
  return accessExp - margin <= now;
}
