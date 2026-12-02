// 网络失败归一 + 墙钟校正。两件事都属于「不能靠一次运气判死」：
// 一是 http 抛出来的 BusinessError 必须分清是断网、超时、证书、协议，而不是一律当"服务端不认我"；
// 二是设备退后台再唤醒、或被手动改时间，Date.now() 会跳，用 tick 兜住它。
export class NetFailKind {
  static readonly Offline: string = 'offline';   // 连不上、解析不了：用户网络问题
  static readonly Timeout: string = 'timeout';   // 卡住没回
  static readonly Tls: string = 'tls';           // 证书/握手：配置问题，重试也没用
  static readonly Protocol: string = 'protocol';  // 协议或格式不对：多半是服务端版本不一致
  static readonly Resource: string = 'resource';  // 本地资源或内存问题
  static readonly Unknown: string = 'unknown';
}

// 码值取自 SDK 的 @ohos.net.http.d.ts（BusinessError 注释原文）
export function classifyNetError(code: number): string {
  if (code === 2300028) {
    return NetFailKind.Timeout;
  }
  if (code === 2300005 || code === 2300006 || code === 2300007 || code === 2300055 || code === 2300056) {
    return NetFailKind.Offline;
  }
  if (code === 2300058 || code === 2300059 || code === 2300060 || code === 2300077) {
    return NetFailKind.Tls;
  }
  if (code === 2300001 || code === 2300003 || code === 2300008 || code === 2300016
    || code === 2300052 || code === 2300061) {
    return NetFailKind.Protocol;
  }
  if (code === 2300023 || code === 2300025 || code === 2300026 || code === 2300027
    || code === 2300047 || code === 2300063 || code === 2300070 || code === 2300073 || code === 2300078) {
    return NetFailKind.Resource;
  }
  return NetFailKind.Unknown;
}

// 能不能再试一次：断网与超时值得重试；证书错了重试一辈子也不会好，得改配置
export function isRetryableNetError(code: number): boolean {
  const k: string = classifyNetError(code);
  return k === NetFailKind.Offline || k === NetFailKind.Timeout || k === NetFailKind.Unknown;
}

export function describeNetError(code: number): string {
  const k: string = classifyNetError(code);
  if (k === NetFailKind.Offline) {
    return '网络不通（' + code + '），检查连接后重试';
  }
  if (k === NetFailKind.Timeout) {
    return '请求超时（' + code + '），稍后重试';
  }
  if (k === NetFailKind.Tls) {
    return '证书校验失败（' + code + '），请检查证书配置';
  }
  if (k === NetFailKind.Protocol) {
    return '服务端响应异常（' + code + '）';
  }
  if (k === NetFailKind.Resource) {
    return '本地资源不足（' + code + '）';
  }
  return '网络错误（' + code + '）';
}

// 带分类的错误：上层靠它决定"要不要给个重试按钮"，而不是只看到一句人话
export class NetFail extends Error {
  code: number = 0;
  kind: string = NetFailKind.Unknown;
  retryable: boolean = false;

  constructor(code: number) {
    super(describeNetError(code));
    this.code = code;
    this.kind = classifyNetError(code);
    this.retryable = isRetryableNetError(code);
  }
}

// 墙钟校正：uptime 单调递增（含深睡），用它推 now，墙钟被改也不影响"过了多久"
export class ClockSync {
  private wallBase: number = 0;
  private tickBase: number = 0;
  private hasBase: boolean = false;
  private driftMs: number = 0;

  mark(wall: number, tick: number): void {
    this.wallBase = wall;
    this.tickBase = tick;
    this.hasBase = true;
  }

  // 墙钟相对单调钟多走了多少；正数=被调快，负数=被调慢
  drift(wallNow: number, tickNow: number): number {
    if (!this.hasBase) {
      return 0;
    }
    return (wallNow - this.wallBase) - (tickNow - this.tickBase);
  }

  jumped(wallNow: number, tickNow: number, toleranceMs: number): boolean {
    const d: number = this.drift(wallNow, tickNow);
    return d > toleranceMs || d < -toleranceMs;
  }

  // 需要"现在几点"时统一走这里：没跳就用墙钟，跳了就用单调钟推算
  now(wallNow: number, tickNow: number, toleranceMs: number): number {
    if (!this.hasBase || !this.jumped(wallNow, tickNow, toleranceMs)) {
      return wallNow;
    }
    this.driftMs = this.drift(wallNow, tickNow);
    return this.wallBase + (tickNow - this.tickBase);
  }

  lastDrift(): number {
    return this.driftMs;
  }
}
