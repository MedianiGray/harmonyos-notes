// 改实现不改结果：新实现（布尔表）与旧实现（indexOf）在随机数据上必须逐字段相等
function statsOld(list, doneIds) {
  const chapters = [], totals = [], dones = [];
  for (const it of list) {
    let idx = chapters.indexOf(it.chapter);
    if (idx < 0) { chapters.push(it.chapter); totals.push(0); dones.push(0); idx = chapters.length - 1; }
    totals[idx] += 1;
    if (doneIds.indexOf(it.id) >= 0) dones[idx] += 1;
  }
  return chapters.map((c, i) => ({ chapter: c, done: dones[i], total: totals[i], percent: Math.round(dones[i] * 100 / totals[i]) }));
}

function makeDoneFlag(doneIds) {
  const maxId = doneIds.reduce((m, v) => (v > m ? v : m), 0);
  const flag = new Array(maxId + 1).fill(false);
  for (const id of doneIds) if (id >= 0 && id <= maxId) flag[id] = true;
  return flag;
}

function statsNew(list, doneIds) {
  const flag = makeDoneFlag(doneIds);
  const chapters = [], totals = [], dones = [];
  for (const it of list) {
    let idx = chapters.indexOf(it.chapter);
    if (idx < 0) { chapters.push(it.chapter); totals.push(0); dones.push(0); idx = chapters.length - 1; }
    totals[idx] += 1;
    if (it.id >= 0 && it.id < flag.length && flag[it.id]) dones[idx] += 1;
  }
  return chapters.map((c, i) => ({ chapter: c, done: dones[i], total: totals[i], percent: Math.round(dones[i] * 100 / totals[i]) }));
}

let seed = 20261201;
const rand = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
const ok = (t, c) => console.log((c ? 'PASS ' : 'FAIL ') + t);

let same = true;
for (let round = 0; round < 100; round++) {
  const n = rand(80) + 1;
  const list = Array.from({ length: n }, () => ({ id: rand(1000), chapter: 'C' + rand(9) }));
  const done = Array.from({ length: rand(n) }, () => rand(1000));
  const a = JSON.stringify(statsOld(list, done));
  const b = JSON.stringify(statsNew(list, done));
  if (a !== b) { same = false; console.log('不一致：', a, b); break; }
}
ok('100 组随机数据新旧实现结果完全一致', same);

// 边界：空列表、空已完成、id 超过最大值、负数 id
ok('空列表返回空数组', JSON.stringify(statsNew([], [])) === '[]');
ok('全未完成时 done 全为 0', statsNew([{ id: 5, chapter: 'A' }], []).every(s => s.done === 0));
ok('id 大于最大已完成 id 不计入', statsNew([{ id: 99, chapter: 'A' }], [1, 2]).every(s => s.done === 0));
ok('负数 id 不越界', statsNew([{ id: -1, chapter: 'A' }], [-1, 3]).length === 1);
