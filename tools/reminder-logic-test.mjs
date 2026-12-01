// nextTriggerDelay 的等价测试：与 Reminder.ets 中同名函数同一算法，只换运行环境
function nextTriggerDelay(hour, minute, nowMs) {
  const target = new Date(nowMs);
  target.setHours(hour, minute, 0, 0);
  let delta = target.getTime() - nowMs;
  if (delta <= 0) delta += 24 * 3600 * 1000;
  return delta;
}

const t = (h, m) => new Date(2026, 11, 1, h, m, 0, 0).getTime();
const ok = (name, got, want) => {
  const pass = got === want;
  console.log((pass ? 'PASS ' : 'FAIL ') + name + ' = ' + got + (pass ? '' : '（应为 ' + want + '）'));
};
const H = 3600 * 1000, MIN = 60 * 1000;

ok('09:00 → 当天 18:00', nextTriggerDelay(18, 0, t(9, 0)), 9 * H);
ok('09:00 → 当天 09:00（已过，顺延一天）', nextTriggerDelay(9, 0, t(9, 0)), 24 * H);
ok('21:00 → 次日 06:00（跨零点）', nextTriggerDelay(6, 0, t(21, 0)), 9 * H);
ok('23:59 → 次日 00:00', nextTriggerDelay(0, 0, t(23, 59)), MIN);
ok('20:00:30 → 当天 20:01', nextTriggerDelay(20, 1, t(20, 0) + 30000), 30 * 1000);
ok('10:00 → 当天 23:59', nextTriggerDelay(23, 59, t(10, 0)), 13 * H + 59 * MIN);
ok('从 00:00 起算到 00:00 是 24 小时', nextTriggerDelay(0, 0, t(0, 0)), 24 * H);

// 单调性：同一天内，目标时间越晚，延迟越大
let mono = true, prev = -1;
// 以 08:00 为基准，只看当天还没到的时刻（9 点到 23 点），都在同一天内
for (let h = 9; h < 24; h++) {
  const d = nextTriggerDelay(h, 0, t(8, 0));
  if (d <= prev) mono = false;
  prev = d;
}
ok('同一天内延迟单调递增', mono ? 1 : 0, 1);

// 反复计算不漂移：从触发点再算一次，应正好 24 小时
ok('触发后再算仍是 24 小时', nextTriggerDelay(18, 0, t(18, 0)), 24 * H);
