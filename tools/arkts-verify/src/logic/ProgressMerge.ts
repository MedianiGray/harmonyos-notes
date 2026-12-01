// 多设备进度合并的纯逻辑：并集去重、排序、冲突判定。
// 为什么是并集：打卡是"做过的证明"，两台设备各自打了不同的课，合并后两边都不该丢。
export interface MergeResult {
  done: number[];
  addedFromRemote: number;
  keptLocalOnly: number;
}

const clean = (arr: number[]): Set<number> => {
  const set: Set<number> = new Set<number>();
  if (!Array.isArray(arr)) {
    return set;
  }
  for (let i = 0; i < arr.length; i++) {
    const n: number = arr[i];
    if (typeof n === 'number' && Number.isFinite(n) && n >= 0 && Math.floor(n) === n) {
      set.add(n);
    }
  }
  return set;
};

// 并集 + 去重 + 升序。非法值（NaN、非整数、负数）直接丢弃。
export function mergeDoneIds(local: number[], remote: number[]): MergeResult {
  const l: Set<number> = clean(local);
  const r: Set<number> = clean(remote);
  let addedFromRemote: number = 0;
  let keptLocalOnly: number = 0;
  for (const n of r) {
    if (!l.has(n)) {
      addedFromRemote += 1;
    }
  }
  for (const n of l) {
    if (!r.has(n)) {
      keptLocalOnly += 1;
    }
  }
  const union: Set<number> = new Set<number>(l);
  for (const n of r) {
    union.add(n);
  }
  const res: MergeResult = {
    done: Array.from(union).sort((a: number, b: number) => a - b),
    addedFromRemote: addedFromRemote,
    keptLocalOnly: keptLocalOnly
  };
  return res;
}

// 是否需要重推：合并结果与服务端快照不同才值得再发一次；
// 相同说明只是版本号落后，直接采纳服务端版本即可，避免无意义写入。
export function needsResend(merged: number[], remote: number[]): boolean {
  return canonical(merged) !== canonical(remote);
}

// 规范化：去非法值、去重、升序，用来比较两个集合是否等价
export function canonical(arr: number[]): string {
  return Array.from(clean(arr)).sort((x: number, y: number) => x - y).join(',');
}
