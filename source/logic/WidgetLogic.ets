// 卡片刷新的纯逻辑：不碰任何 Kit，可在设备外直接跑单测与 mock 测试。
// 抽出原因：节流判断、坏数据容错、进度换算这三处最容易出错，且都不需要真机。

export interface FormSnapshot {
  doneText: string;
  percent: number;
}

// 是否允许刷新。minMs <= 0 视为不限频；lastMs <= 0 表示从未刷新过；
// nowMs < lastMs 说明系统时钟被回拨，此时放行而不是永久卡死。
export function shouldRefresh(lastMs: number, nowMs: number, minMs: number): boolean {
  if (minMs <= 0) {
    return true;
  }
  if (lastMs <= 0) {
    return true;
  }
  if (nowMs < lastMs) {
    return true;
  }
  return nowMs - lastMs >= minMs;
}

// 解析 doneIds。云端回包或旧版本可能写进坏 JSON、非数组、混入非数字，
// 一律降级为空数组——卡片宁可不显示进度，也不能因为一次脏数据崩掉桌面。
export function parseDoneIds(raw: string): number[] {
  if (raw === undefined || raw === null || raw.length === 0) {
    return [];
  }
  try {
    const parsed: number[] = JSON.parse(raw) as number[];
    if (!Array.isArray(parsed)) {
      return [];
    }
    const out: number[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const n: number = parsed[i];
      if (typeof n === 'number' && Number.isFinite(n)) {
        out.push(n);
      }
    }
    return out;
  } catch (e) {
    return [];
  }
}

// 卡片数据快照。total 为 0 时不能算百分比（除零会出 NaN，卡片上显示 NaN%）。
export function formSnapshot(doneCount: number, total: number): FormSnapshot {
  const safeTotal: number = total > 0 ? total : 0;
  const safeDone: number = doneCount > 0 ? (doneCount > safeTotal ? safeTotal : doneCount) : 0;
  const percent: number = safeTotal > 0 ? Math.round(safeDone * 100 / safeTotal) : 0;
  const snap: FormSnapshot = {
    doneText: safeDone.toString() + ' / ' + safeTotal.toString(),
    percent: percent
  };
  return snap;
}
