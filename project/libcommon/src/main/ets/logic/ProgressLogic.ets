// 进度计算的纯算法：布尔表与计数，不碰存储与 UI
export function makeDoneFlag(doneIds: number[]): boolean[] {
  let maxId: number = 0;
  for (let i = 0; i < doneIds.length; i++) {
    if (doneIds[i] > maxId) {
      maxId = doneIds[i];
    }
  }
  const flag: boolean[] = [];
  for (let i = 0; i <= maxId; i++) {
    flag.push(false);
  }
  for (let i = 0; i < doneIds.length; i++) {
    const id: number = doneIds[i];
    if (id >= 0 && id <= maxId) {
      flag[id] = true;
    }
  }
  return flag;
}

// 给定 id 列表，数出其中被标记完成的个数；越界 id 不计（与 UI 口径一致）
export function countDone(ids: number[], doneFlag: boolean[]): number {
  let d: number = 0;
  for (let i = 0; i < ids.length; i++) {
    const id: number = ids[i];
    if (id >= 0 && id < doneFlag.length && doneFlag[id]) {
      d += 1;
    }
  }
  return d;
}
