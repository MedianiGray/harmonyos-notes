// 离线兜底的判定逻辑：缓存能不能用，用多久算旧。
// 抽成纯函数的原因：这是"要不要骗用户"的边界，必须能单测，不能埋在页面 if 里。
export interface CacheState {
  usable: boolean;
  reason: string;
}

// count：缓存里有几条；savedAt：缓存写入时间（0 表示没有）；
// maxAgeMs：过期阈值，<=0 表示不因时间判旧（但仍要求非空）
export function judgeCache(count: number, savedAt: number, now: number, maxAgeMs: number): CacheState {
  if (count <= 0) {
    const empty: CacheState = { usable: false, reason: 'empty' };
    return empty;
  }
  if (savedAt <= 0) {
    const noStamp: CacheState = { usable: false, reason: 'no-stamp' };
    return noStamp;
  }
  if (now < savedAt) {
    // 时钟回拨：宁可当成新鲜，也不要因系统时间乱掉就把可用数据判死
    const clockBack: CacheState = { usable: true, reason: 'clock-back' };
    return clockBack;
  }
  if (maxAgeMs > 0 && now - savedAt > maxAgeMs) {
    const stale: CacheState = { usable: false, reason: 'stale' };
    return stale;
  }
  const ok: CacheState = { usable: true, reason: 'fresh' };
  return ok;
}

// 缓存年龄的人类可读描述：只用于提示语，不参与判定
export function cacheAgeText(savedAt: number, now: number): string {
  if (savedAt <= 0 || now <= savedAt) {
    return '刚刚';
  }
  const min: number = Math.floor((now - savedAt) / 60000);
  if (min < 1) {
    return '刚刚';
  }
  if (min < 60) {
    return min.toString() + ' 分钟前';
  }
  const h: number = Math.floor(min / 60);
  if (h < 24) {
    return h.toString() + ' 小时前';
  }
  return Math.floor(h / 24).toString() + ' 天前';
}
