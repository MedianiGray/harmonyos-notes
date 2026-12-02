// @kit.ArkData 的可脚本化替身：preferences + relationalStore，零真实 SQL 引擎，
// 只实现 Store.ets 实际用到的操作语义（事务快照、冲突策略、迁移标记、持久化跨实例存活）。
export interface ValuesBucketT {
  id?: number;
  done_at?: number;
  source?: string;
}

export interface StoreConfigT {
  name: string;
  securityLevel: number;
}

// —— 模拟设备磁盘：按库名共享，新 Store 实例重新打开看到的是同一份数据
const rdbDisk: Map<string, Map<number, ValuesBucketT>> = new Map();
const prefDisk: Map<string, Map<string, unknown>> = new Map();

function rdbBacking(name: string): Map<number, ValuesBucketT> {
  let m = rdbDisk.get(name);
  if (!m) {
    m = new Map();
    rdbDisk.set(name, m);
  }
  return m;
}

// 直接往"设备磁盘"的 pref 里塞原值：用于注入坏 JSON、缺时间戳这类不可通过正常写入产生的状态
export function setPrefRaw(name: string, key: string, value: unknown): void {
  let m = prefDisk.get(name);
  if (!m) {
    m = new Map();
    prefDisk.set(name, m);
  }
  m.set(key, value);
}

// RDB 的版本号与表结构必须跨"杀进程重开"保留，否则测不出半迁移状态
interface RdbMeta { v: number; s: boolean }
const rdbMetas: Map<string, RdbMeta> = new Map<string, RdbMeta>();
function rdbMeta(name: string): RdbMeta {
  let m = rdbMetas.get(name);
  if (!m) { m = { v: 0, s: false }; rdbMetas.set(name, m); }
  return m;
}

export function resetDisk(): void {
  rdbDisk.clear();
  prefDisk.clear();
  rdbMetas.clear();
}

// 直接造一个"半迁移"库：版本号停在上一步、表结构已改过——真实世界里会发生在"加列成功但写版本失败"
export function getRdbMeta(name: string): RdbMeta {
  return rdbMeta(name);
}

export function setRdbSchema(name: string, version: number, hasSource: boolean): void {
  const m = rdbMeta(name);
  m.v = version;
  m.s = hasSource;
}

// —— Preferences
class FakePreferences {
  private m: Map<string, unknown>;

  constructor(name: string) {
    let m = prefDisk.get(name);
    if (!m) {
      m = new Map();
      prefDisk.set(name, m);
    }
    this.m = m;
  }

  async get(key: string, def: unknown): Promise<unknown> {
    return this.m.has(key) ? this.m.get(key) : def;
  }

  async put(key: string, value: unknown): Promise<void> {
    this.m.set(key, value);
  }

  async flush(): Promise<void> {
  }

  // 同步三件套：FormExtensionAbility 里 onAddForm 只能同步返回，必须用这套
  getSync(key: string, def: unknown): unknown {
    return this.m.has(key) ? this.m.get(key) : def;
  }

  putSync(key: string, value: unknown): void {
    this.m.set(key, value);
  }

  deleteSync(key: string): void {
    this.m.delete(key);
  }
}

export namespace preferences {
  export type Preferences = FakePreferences;

  export function getPreferences(_ctx: unknown, options: { name: string }): Promise<FakePreferences> {
    return Promise.resolve(new FakePreferences(options.name));
  }

  export function getPreferencesSync(_ctx: unknown, options: { name: string }): FakePreferences {
    return new FakePreferences(options.name);
  }
}

// —— RDB
// 结果集按"列名 + 行"建模：真实 ResultSet 的 getColumnIndex/getString 都会被用到，
// 只给 getLong 的话，代码一改成读列名，mock 就先崩（这是 mock 与真 API 漂移）。
class FakeResultSet {
  private cols: string[];
  private rows: Array<Array<string | number>>;
  private i: number;

  constructor(cols: string[], rows: Array<Array<string | number>>) {
    this.cols = cols;
    this.rows = rows;
    this.i = -1;
  }

  goToNextRow(): boolean {
    this.i += 1;
    return this.i < this.rows.length;
  }

  getColumnIndex(name: string): number {
    return this.cols.indexOf(name);
  }

  getLong(col: number): number {
    return Number(this.rows[this.i][col]);
  }

  getString(col: number): string {
    return String(this.rows[this.i][col]);
  }

  close(): void {
  }
}

export const ConflictResolutionT = {
  ON_CONFLICT_IGNORE: 0,
  ON_CONFLICT_REPLACE: 1
};

let rdbReject: boolean = false;
let failOnId: number | null = null;
let queryFail: boolean = false;

export function setRdbReject(v: boolean): void {
  rdbReject = v;
}

export function setFailOnId(id: number | null): void {
  failOnId = id;
}

export function setQueryFail(v: boolean): void {
  queryFail = v;
}

class FakeRdbStore {
  private rows: Map<number, ValuesBucketT>;
  private snapshot: Map<number, ValuesBucketT> | null;
  private inTx: boolean;
  private name: string;

  constructor(name: string) {
    this.name = name;
    this.rows = rdbBacking(name);
    this.snapshot = null;
    this.inTx = false;
  }

  get version(): number {
    return rdbMeta(this.name).v;
  }

  set version(v: number) {
    rdbMeta(this.name).v = v;
  }

  get hasSource(): boolean {
    return rdbMeta(this.name).s;
  }

  set hasSource(b: boolean) {
    rdbMeta(this.name).s = b;
  }

  async executeSql(sql: string): Promise<void> {
    if (sql.indexOf('CREATE TABLE') === 0) {
      // CREATE 里的 source 列：真的建出来了才算有
      if (sql.indexOf('source TEXT') >= 0) {
        this.hasSource = true;
      }
      return;
    }
    if (sql.indexOf('ALTER TABLE') === 0) {
      if (this.hasSource) {
        throw new Error('duplicate column name: source');
      }
      this.hasSource = true;
      return;
    }
    if (sql.indexOf('DELETE') === 0) {
      this.rows.clear();
    }
  }

  beginTransaction(): void {
    this.inTx = true;
    this.snapshot = new Map(this.rows);
  }

  async commit(): Promise<void> {
    this.inTx = false;
    this.snapshot = null;
  }

  async rollBack(): Promise<void> {
    if (this.snapshot) {
      this.rows.clear();
      for (const [k, v] of this.snapshot) {
        this.rows.set(k, v);
      }
    }
    this.inTx = false;
    this.snapshot = null;
  }

  async insert(_table: string, bucket: ValuesBucketT, resolution: number): Promise<number> {
    const id = Number(bucket.id);
    if (failOnId !== null && id === failOnId) {
      throw new Error('injected insert failure on ' + id);
    }
    if (this.rows.has(id)) {
      if (resolution === ConflictResolutionT.ON_CONFLICT_IGNORE) {
        return -1;
      }
    }
    this.rows.set(id, bucket);
    return id;
  }

  async querySql(sql: string): Promise<FakeResultSet> {
    if (queryFail) {
      throw new Error('injected query failure');
    }
    if (sql.indexOf('PRAGMA table_info') >= 0) {
      // 真实 PRAGMA 的列序：cid,name,type,notnull,dflt_value,pk；name 在第 1 列
      const base: Array<Array<string | number>> = [
        [0, 'id', 'INTEGER', 1, '', 1],
        [1, 'done_at', 'INTEGER', 1, '', 0]
      ];
      if (this.hasSource) {
        base.push([2, 'source', 'TEXT', 1, "'local'", 0]);
      }
      return new FakeResultSet(['cid', 'name', 'type', 'notnull', 'dflt_value', 'pk'], base);
    }
    const ids = [...this.rows.keys()].sort((a, b) => a - b);
    return new FakeResultSet(['id'], ids.map((id) => [id]));
  }
}

export namespace relationalStore {
  export type RdbStore = FakeRdbStore;
  export type ResultSet = FakeResultSet;
  export type StoreConfig = StoreConfigT;
  export type ValuesBucket = ValuesBucketT;
  export const SecurityLevel = { S1: 1 };
  export const ConflictResolution = ConflictResolutionT;

  export function getRdbStore(_ctx: unknown, cfg: StoreConfigT): Promise<FakeRdbStore> {
    if (rdbReject) {
      return Promise.reject(new Error('rdb unavailable'));
    }
    return Promise.resolve(new FakeRdbStore(cfg.name));
  }
}
