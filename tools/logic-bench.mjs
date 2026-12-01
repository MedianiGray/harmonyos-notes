// 纯逻辑基准：同一批数据，跑三种实现，量数量级差异（不是绝对性能）
const items = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, chapter: 'C' + (i % 12) }));
const doneIdsOf = (n) => Array.from({ length: n / 2 }, (_, i) => i * 2 + 1);

// 1) 旧实现：数组 indexOf 判断"完成没"，O(n × 已完成数)
function statsOld(list, doneIds) {
  const chapters = [], totals = [], dones = [];
  for (const it of list) {
    let idx = chapters.indexOf(it.chapter);
    if (idx < 0) { chapters.push(it.chapter); totals.push(0); dones.push(0); idx = chapters.length - 1; }
    totals[idx] += 1;
    if (doneIds.indexOf(it.id) >= 0) dones[idx] += 1;
  }
  return chapters.map((c, i) => ({ chapter: c, done: dones[i], total: totals[i] }));
}

// 2) Map 实现：O(n)，但 ArkTS 里要额外约束
function statsMap(list, doneIds) {
  const done = new Set(doneIds);
  const map = new Map();
  for (const it of list) {
    const cur = map.get(it.chapter) || { done: 0, total: 0 };
    cur.total += 1;
    if (done.has(it.id)) cur.done += 1;
    map.set(it.chapter, cur);
  }
  return Array.from(map.entries()).map(([chapter, v]) => ({ chapter, ...v }));
}

// 3) 现在采用的实现：布尔表 + 纯数组，O(n)
function statsFlag(list, doneIds) {
  let maxId = 0;
  for (const v of doneIds) if (v > maxId) maxId = v;
  const flag = new Array(maxId + 1).fill(false);
  for (const id of doneIds) if (id >= 0 && id <= maxId) flag[id] = true;
  const chapters = [], totals = [], dones = [];
  for (const it of list) {
    let idx = chapters.indexOf(it.chapter);
    if (idx < 0) { chapters.push(it.chapter); totals.push(0); dones.push(0); idx = chapters.length - 1; }
    totals[idx] += 1;
    if (it.id >= 0 && it.id < flag.length && flag[it.id]) dones[idx] += 1;
  }
  return chapters.map((c, i) => ({ chapter: c, done: dones[i], total: totals[i] }));
}

const time = (fn, reps) => {
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < reps; i++) fn();
  return Number(process.hrtime.bigint() - t0) / 1e6 / reps;
};

console.log('条目数\t旧 indexOf(ms)\tMap(ms)\t布尔表(ms)\t提速(旧→新)');
for (const n of [1000, 10000, 100000]) {
  const list = items(n), done = doneIdsOf(n), reps = n >= 100000 ? 3 : 10;
  const a = time(() => statsOld(list, done), reps);
  const b = time(() => statsMap(list, done), reps);
  const c = time(() => statsFlag(list, done), reps);
  console.log(`${n}\t${a.toFixed(2)}\t${b.toFixed(2)}\t${c.toFixed(2)}\t${(a / c).toFixed(0)}x`);
}
const reps = 1_000_000;
const t = time(() => { for (let i = 0; i < 1000; i++) { const d = new Date(1796000000000 + i * 1000); d.setHours(i % 24, i % 60, 0, 0); } }, reps / 1000);
console.log(`时间计算：${reps.toLocaleString()} 次 / ${t.toFixed(1)} ms`);
