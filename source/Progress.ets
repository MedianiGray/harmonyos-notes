import { StudyItem } from '../model/StudyItem';

// 某一章的学习进度
export interface ChapterStat {
  chapter: string;
  done: number;
  total: number;
  percent: number;
}

// 把"已完成的 id"摊成布尔表：成员判断从 O(已完成数) 降到 O(1)
// 条目上万时这是数量级差别（10 万条：4 秒 → 毫秒级）
function makeDoneFlag(doneIds: number[]): boolean[] {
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

// 按章节聚合：每章共几节、已完成几节、完成率
// 不用 Map，全程数组，避免 ArkTS 里 Map/Set 的额外约束
export function chapterStats(items: StudyItem[], doneIds: number[]): ChapterStat[] {
  const doneFlag: boolean[] = makeDoneFlag(doneIds);
  const chapters: string[] = [];
  const totals: number[] = [];
  const dones: number[] = [];

  for (let i = 0; i < items.length; i++) {
    const c: string = items[i].chapter;
    let idx: number = -1;
    for (let j = 0; j < chapters.length; j++) {
      if (chapters[j] === c) {
        idx = j;
        break;
      }
    }
    if (idx < 0) {
      chapters.push(c);
      totals.push(0);
      dones.push(0);
      idx = chapters.length - 1;
    }
    totals[idx] = totals[idx] + 1;
    const id: number = items[i].id;
    if (id >= 0 && id < doneFlag.length && doneFlag[id]) {
      dones[idx] = dones[idx] + 1;
    }
  }

  const out: ChapterStat[] = [];
  for (let k = 0; k < chapters.length; k++) {
    out.push({
      chapter: chapters[k],
      done: dones[k],
      total: totals[k],
      percent: totals[k] > 0 ? Math.round(dones[k] * 100 / totals[k]) : 0
    });
  }
  return out;
}

// 总完成率，用于顶部百分比与卡片同源
export function overallPercent(items: StudyItem[], doneIds: number[]): number {
  if (items.length === 0) {
    return 0;
  }
  const doneFlag: boolean[] = makeDoneFlag(doneIds);
  let d: number = 0;
  for (let i = 0; i < items.length; i++) {
    const id: number = items[i].id;
    if (id >= 0 && id < doneFlag.length && doneFlag[id]) {
      d = d + 1;
    }
  }
  return Math.round(d * 100 / items.length);
}
