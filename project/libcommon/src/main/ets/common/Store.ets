import { preferences, relationalStore } from '@kit.ArkData';
import { common } from '@kit.AbilityKit';
import { StudyItem } from '../model/StudyItem';

// 打卡记录：底层从 Preferences 换成关系库（RDB），对外 API 一字未改
const STORE_NAME: string = 'studyStore';
const KEY_DONE: string = 'doneIds';
const KEY_MIGRATED: string = 'migratedV2';
const KEY_TOTAL: string = 'totalLessons';
const KEY_LESSONS: string = 'lessonsCache';
const KEY_LESSONS_AT: string = 'lessonsCacheAt';
const KEY_COUNT: string = 'doneCount';
const DB_NAME: string = 'study.db';
const DB_VERSION: number = 2;

// v2 目标结构：id 主键、打卡时间、来源（区分迁移来的旧数据）
const SQL_CREATE_V2: string = "CREATE TABLE IF NOT EXISTS t_checkin (" +
  'id INTEGER PRIMARY KEY, done_at INTEGER NOT NULL, source TEXT NOT NULL DEFAULT \'local\')';
const SQL_ADD_SOURCE: string = "ALTER TABLE t_checkin ADD COLUMN source TEXT NOT NULL DEFAULT 'local'";
const SQL_SELECT_IDS: string = 'SELECT id FROM t_checkin ORDER BY id';

// 课表缓存的返回值：没有缓存时 items 为空、savedAt 为 0
export interface CachedLessons {
  items: StudyItem[];
  savedAt: number;
}

export class Store {
  // 两条后端：rdb 正常走关系库；初始化失败时退回 Preferences（只读降级，不崩）
  private rdb: relationalStore.RdbStore | null = null;
  private pref: preferences.Preferences | null = null;

  async init(context: common.UIAbilityContext): Promise<void> {
    try {
      this.pref = await preferences.getPreferences(context, { name: STORE_NAME });
    } catch (e) {
      this.pref = null;
      console.error('[Store] Preferences 打开失败：' + JSON.stringify(e));
    }
    try {
      const cfg: relationalStore.StoreConfig = {
        name: DB_NAME,
        securityLevel: relationalStore.SecurityLevel.S1
      };
      this.rdb = await relationalStore.getRdbStore(context, cfg);
      await this.migrate();
      await this.migrateFromPreferences();
    } catch (e) {
      this.rdb = null;
      console.error('[Store] RDB 初始化失败，降级 Preferences：' + JSON.stringify(e));
    }
  }

  // 查表里有没有某一列：PRAGMA table_info 读 name 列，ResultSet 必须 close
  private async hasColumn(rdb: relationalStore.RdbStore, col: string): Promise<boolean> {
    let rs: relationalStore.ResultSet | null = null;
    try {
      rs = await rdb.querySql('PRAGMA table_info(t_checkin)');
      while (rs.goToNextRow()) {
        const idx: number = rs.getColumnIndex('name');
        if (idx >= 0 && rs.getString(idx) === col) {
          return true;
        }
      }
      return false;
    } catch (e) {
      // 查不出来就按"没有这一列"处理，交给上层加列；加列失败还有外层 try 兜底
      console.error('[Store] 查列失败：' + JSON.stringify(e));
      return false;
    } finally {
      if (rs !== null) {
        try {
          rs.close();
        } catch (e2) {
          console.error('[Store] 关结果集失败：' + JSON.stringify(e2));
        }
      }
    }
  }

  // 版本迁移：v0 新库直接建 v2；v1 老库补 source 列（数据不动）
  private async migrate(): Promise<void> {
    const rdb: relationalStore.RdbStore | null = this.rdb;
    if (rdb === null) {
      return;
    }
    // 建表/改表都会抛，整段包 try：失败就不写版本号，下次启动还能重试
    try {
      const v: number = rdb.version;
      if (v === 0) {
        // IF NOT EXISTS 只管"表在不在"，不管"列对不对"：v0 但表已建过旧结构的库，
        // 这里会静默通过，写 v2，之后读 source 才炸。建完顺手补一次列。
        await rdb.executeSql(SQL_CREATE_V2);
        if (!(await this.hasColumn(rdb, 'source'))) {
          await rdb.executeSql(SQL_ADD_SOURCE);
        }
        rdb.version = DB_VERSION;
        return;
      }
      if (v === 1) {
        // 加列不幂等：上一次加列成功、写版本号失败，这次重跑就会撞 duplicate column，
        // 整段抛出后 RDB 直接降级 Preferences——所以先查列再补。
        if (!(await this.hasColumn(rdb, 'source'))) {
          await rdb.executeSql(SQL_ADD_SOURCE);
        }
        rdb.version = DB_VERSION;
      }
    } catch (e) {
      console.error('[Store] 迁移失败：' + JSON.stringify(e));
      throw e as Error;
    }
  }

  // 一次性把 Preferences 里的旧数组搬进表，搬完写标记，避免下次重复插
  private async migrateFromPreferences(): Promise<void> {
    const rdb: relationalStore.RdbStore | null = this.rdb;
    const pref: preferences.Preferences | null = this.pref;
    if (rdb === null || pref === null) {
      return;
    }
    try {
    const flag: string = await pref.get(KEY_MIGRATED, '0') as string;
    if (flag === '1') {
      return;
    }
    const raw: string = await pref.get(KEY_DONE, '[]') as string;
    const ids: number[] = JSON.parse(raw) as number[];
    rdb.beginTransaction();
    try {
      for (let i = 0; i < ids.length; i++) {
        const bucket: relationalStore.ValuesBucket = {
          'id': ids[i],
          'done_at': Date.now(),
          'source': 'pref-migrate'
        };
        await rdb.insert('t_checkin', bucket, relationalStore.ConflictResolution.ON_CONFLICT_IGNORE);
      }
      rdb.commit();
      await this.writeCardCount(ids.length);
    } catch (e) {
      try {
        rdb.rollBack();
      } catch (e2) {
        console.error('[Store] 回滚失败：' + JSON.stringify(e2));
      }
      throw e as Error;
    }
    await pref.put(KEY_MIGRATED, '1');
    await pref.put(KEY_COUNT, ids.length.toString());
    await pref.flush();
    } catch (e) {
      console.error('[Store] 旧数据迁移失败：' + JSON.stringify(e));
      throw e as Error;
    }
  }

  async loadDoneIds(): Promise<number[]> {
    const rdb: relationalStore.RdbStore | null = this.rdb;
    if (rdb === null) {
      try {
        return await this.loadFromPref();
      } catch (e) {
        return [];
      }
    }
    try {
      const rs: relationalStore.ResultSet = await rdb.querySql(SQL_SELECT_IDS);
      const ids: number[] = [];
      // ResultSet 必须 close，否则句柄一直占着
      try {
        while (rs.goToNextRow()) {
          ids.push(rs.getLong(0));
        }
      } finally {
        rs.close();
      }
      return ids;
    } catch (e) {
      console.error('[Store] 查询失败：' + JSON.stringify(e));
      return [];
    }
  }

  // 全量覆盖：先清表再逐条插，整体放一个事务里，失败回滚而不是留半截
  // 把课程总数落到 studyStore.totalLessons：卡片作为独立进程读不到内存里的 items，
  // 只能靠这条持久化的分母，否则卡片永远显示旧的写死总数
  async saveTotal(n: number): Promise<void> {
    const pref: preferences.Preferences | null = this.pref;
    if (pref === null || n <= 0) {
      return;
    }
    try {
      await pref.put(KEY_TOTAL, n.toString());
      await pref.flush();
    } catch (e) {
      console.error('[Store] 写课程总数失败：' + JSON.stringify(e));
    }
  }

  // 课程清单缓存：弱网/断网时首页还能渲染上次的课表，而不是一片空白
  async saveLessonsCache(items: StudyItem[]): Promise<void> {
    const pref: preferences.Preferences | null = this.pref;
    if (pref === null) {
      return;
    }
    try {
      await pref.put(KEY_LESSONS, JSON.stringify(items));
      await pref.put(KEY_LESSONS_AT, Date.now().toString());
      await pref.flush();
    } catch (e) {
      console.error('[Store] 写课表缓存失败：' + JSON.stringify(e));
    }
  }

  // 坏缓存一律降级为空，savedAt 归零——不让脏数据冒充"离线可用"
  async loadLessonsCache(): Promise<CachedLessons> {
    const pref: preferences.Preferences | null = this.pref;
    if (pref === null) {
      const none: CachedLessons = { items: [], savedAt: 0 };
      return none;
    }
    try {
      const raw: string = await pref.get(KEY_LESSONS, '[]') as string;
      const at: string = await pref.get(KEY_LESSONS_AT, '0') as string;
      const parsed: StudyItem[] = JSON.parse(raw) as StudyItem[];
      const items: StudyItem[] = Array.isArray(parsed) ? parsed : [];
      const savedAt: number = Number.parseInt(at);
      const res: CachedLessons = {
        items: items,
        savedAt: Number.isFinite(savedAt) && savedAt > 0 ? savedAt : 0
      };
      return res;
    } catch (e) {
      const bad: CachedLessons = { items: [], savedAt: 0 };
      return bad;
    }
  }

  async saveDoneIds(ids: number[]): Promise<void> {
    const rdb: relationalStore.RdbStore | null = this.rdb;
    if (rdb === null) {
      await this.saveToPref(ids);
      return;
    }
    try {
      rdb.beginTransaction();
      await rdb.executeSql('DELETE FROM t_checkin');
      const now: number = Date.now();
      for (let i = 0; i < ids.length; i++) {
        const bucket: relationalStore.ValuesBucket = {
          'id': ids[i],
          'done_at': now,
          'source': 'local'
        };
        await rdb.insert('t_checkin', bucket, relationalStore.ConflictResolution.ON_CONFLICT_REPLACE);
      }
      rdb.commit();
      await this.writeCardCount(ids.length);
    } catch (e) {
      try {
        rdb.rollBack();
      } catch (e2) {
        console.error('[Store] 回滚失败：' + JSON.stringify(e2));
      }
      console.error('[Store] 写入失败：' + JSON.stringify(e));
      throw e as Error;
    }
  }

  private async loadFromPref(): Promise<number[]> {
    const pref: preferences.Preferences | null = this.pref;
    if (pref === null) {
      return [];
    }
    try {
      const raw: string = await pref.get(KEY_DONE, '[]') as string;
      return JSON.parse(raw) as number[];
    } catch (e) {
      console.error('[Store] Preferences 读取失败：' + JSON.stringify(e));
      return [];
    }
  }

  // 卡片是独立进程，onAddForm 只能同步返回，读不了异步 RDB。
  // 所以每次落库后把「已完成数」投影到 Preferences，卡片只认这个数。
  private async writeCardCount(count: number): Promise<void> {
    const pref: preferences.Preferences | null = this.pref;
    if (pref === null) {
      return;
    }
    try {
      await pref.put(KEY_COUNT, count.toString());
      await pref.flush();
    } catch (e) {
      console.error('[Store] 写卡片投影失败：' + JSON.stringify(e));
    }
  }

  private async saveToPref(ids: number[]): Promise<void> {
    const pref: preferences.Preferences | null = this.pref;
    if (pref === null) {
      return;
    }
    try {
      await pref.put(KEY_DONE, JSON.stringify(ids));
      await pref.put(KEY_COUNT, ids.length.toString());
      await pref.flush();
    } catch (e) {
      console.error('[Store] Preferences 写入失败：' + JSON.stringify(e));
      throw e as Error;
    }
  }
}
