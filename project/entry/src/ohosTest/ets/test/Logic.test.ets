import { describe, it, expect, TestType, Size, Level } from '@ohos/hypium';
import {
  encodeVersionCode, parseVersion,
  nextTriggerDelay,
  makeDoneFlag, countDone
} from 'libcommon';

const H: number = 3600 * 1000;
const MIN: number = 60 * 1000;

// 固定基准：2026-12-01 09:00 本地
const base: number = new Date(2026, 11, 1, 9, 0, 0, 0).getTime();

export function LogicTests(): void {
  describe('logicTests', () => {
    // —— 版本规则
    it('version_code_100', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      expect(encodeVersionCode('1.0.0')).assertEqual(1000000);
    });
    it('version_code_patch', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      expect(encodeVersionCode('1.0.1')).assertEqual(1000100);
    });
    it('version_code_minor', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      expect(encodeVersionCode('2.3.4')).assertEqual(2030400);
    });
    it('version_parse_bad', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      let threw: boolean = false;
      try { parseVersion('1.0'); } catch (e) { threw = true; }
      expect(threw).assertTrue();
    });

    // —— 提醒时间
    it('reminder_same_day', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      expect(nextTriggerDelay(18, 0, base)).assertEqual(9 * H);
    });
    it('reminder_past_rolls_day', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      expect(nextTriggerDelay(9, 0, base)).assertEqual(24 * H);
    });
    it('reminder_cross_midnight', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      expect(nextTriggerDelay(6, 0, new Date(2026, 11, 1, 21, 0).getTime())).assertEqual(9 * H);
    });
    it('reminder_never_zero', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      expect(nextTriggerDelay(0, 0, new Date(2026, 11, 1, 0, 0).getTime())).assertEqual(24 * H);
    });
    it('reminder_half_minute', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      expect(nextTriggerDelay(20, 1, new Date(2026, 11, 1, 20, 0, 30).getTime())).assertEqual(30 * 1000);
    });

    // —— 进度布尔表与计数
    it('done_flag_basic', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      const flag: boolean[] = makeDoneFlag([1, 3]);
      expect(flag.length).assertEqual(4);
      expect(flag[1] && flag[3] && !flag[0] && !flag[2]).assertTrue();
    });
    it('done_flag_empty', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      expect(makeDoneFlag([]).length).assertEqual(1);
    });
    it('count_done_hits', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      const flag: boolean[] = makeDoneFlag([1, 2, 5]);
      expect(countDone([1, 2, 3], flag)).assertEqual(2);
    });
    it('count_done_out_of_range', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      const flag: boolean[] = makeDoneFlag([1]);
      expect(countDone([9, 10], flag)).assertEqual(0);
    });
    it('count_done_minute_boundary', TestType.FUNCTION, Size.SMALL, Level.LEVEL0, () => {
      // 09:00 → 23:59 是 14 小时 59 分
      expect(nextTriggerDelay(23, 59, base)).assertEqual(14 * H + 59 * MIN);
    });
  });
}
