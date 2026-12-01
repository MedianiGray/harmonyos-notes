// ArkTS 运行时自带的全局对象/函数里，普通 TS 不认识的少量成员
declare const console: {
  log(...args: unknown[]): void
  info(...args: unknown[]): void
  warn(...args: unknown[]): void
  error(...args: unknown[]): void
  debug(...args: unknown[]): void
}
