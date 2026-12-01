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

export function resetDisk(): void {
  rdbDisk.clear();
  prefDisk.clear();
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
class FakeResultSet {
  private ids: number[];
  private i: number;

  constructor(ids: number[]) {
    this.ids = ids;
    this.i = -1;
  }

  goToNextRow(): boolean {
    this.i += 1;
    return this.i < this.ids.length;
  }

  getLong(_col: number): number {
    return this.ids[this.i];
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
  version: number;

  constructor(name: string) {
    this.rows = rdbBacking(name);
    this.snapshot = null;
    this.inTx = false;
    this.version = 0;
  }

  async executeSql(sql: string): Promise<void> {
    if (sql.indexOf('CREATE TABLE') === 0 || sql.indexOf('ALTER TABLE') === 0) {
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

  async querySql(_sql: string): Promise<FakeResultSet> {
    if (queryFail) {
      throw new Error('injected query failure');
    }
    const ids = [...this.rows.keys()].sort((a, b) => a - b);
    return new FakeResultSet(ids);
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
