// 提醒时间的纯算法：不依赖任何系统 Kit，可在设备外直接测
export function nextTriggerDelay(hour: number, minute: number, nowMs: number): number {
  const target: Date = new Date(nowMs);
  target.setHours(hour, minute, 0, 0);
  let delta: number = target.getTime() - nowMs;
  // 边界不返回 0：刚好到点意味着"下一次"是明天，否则定时器会立即触发
  if (delta <= 0) {
    delta = delta + 24 * 3600 * 1000;
  }
  return delta;
}
