// Store 运行级测试：用 ArkData/Ability 替身把写入、读取、重开、迁移、回滚、降级六条数据链路跑成闭环。
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CHAT = join(HERE, '..', '..', '..');
const STORE = join(CHAT, 'hvigor-project', 'libcommon', 'src', 'main', 'ets', 'common', 'Store.ets');
const SDK = process.env.SDK || join(CHAT, 'hvigor-project', '.toolchain', 'sdk', '26.0.0', 'ets');
const TSC = join(SDK, 'build-tools', 'ets-loader', 'node_modules', 'typescript', 'bin', 'tsc');

const out = mkdtempSync(join(tmpdir(), 'store-mock-'));
writeFileSync(join(out, 'tsconfig.json'), JSON.stringify({
  compilerOptions: {
    target: 'ES2021',
    module: 'commonjs',
    moduleResolution: 'node',
    strict: true,
    skipLibCheck: true,
    esModuleInterop: true,
    outDir: out,
    baseUrl: out,
    paths: {
      '@kit.ArkData': [join(HERE, 'mock-arkdata.ts')],
      '@kit.AbilityKit': [join(HERE, 'mock-ability.ts')]
    }
  },
  include: [
    STORE,
    join(HERE, 'mock-arkdata.ts'),
    join(HERE, 'mock-ability.ts')
  ]
}));

const built = spawnSync(process.execPath, [TSC, '-p', join(out, 'tsconfig.json')], { encoding: 'utf8' });
if (built.status !== 0) {
  console.error(built.stdout, built.stderr);
  process.exit(4);
}

// 裸模块名桥接：node_modules 指向编译出的替身
for (const [name, file] of [
  ['@kit.ArkData', 'mock-arkdata.js'],
  ['@kit.AbilityKit', 'mock-ability.js']
]) {
  const dir = join(out, 'node_modules', name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'package.json'), JSON.stringify({
    name,
    main: join(out, 'verify-src', 'tools', 'mock', file)
  }));
}

const ark = await import(pathToFileURL(join(out, 'verify-src', 'tools', 'mock', 'mock-arkdata.js')).href);
const storeMod = await import(pathToFileURL(join(out, 'hvigor-project', 'libcommon', 'src', 'main', 'ets', 'common', 'Store.js')).href);

let pass = 0;
let fail = 0;
const check = (name, cond, detail = '') => {
  if (cond) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + ' ' + detail); }
};
const truthy = (name, got) => check(name, got === true, String(got));
const same = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got));

const fresh = async () => {
  const s = new storeMod.Store();
  await s.init({});
  return s;
};

// 1) 新建库：v0 建到 v2，写入再读出
ark.resetDisk();
let s = await fresh();
await s.saveDoneIds([1, 2, 3]);
same('save_then_load', await s.loadDoneIds(), [1, 2, 3]);

// 2) 重开：新实例看到同一份数据（模拟杀进程重开）
s = await fresh();
same('reopen_persists', await s.loadDoneIds(), [1, 2, 3]);

// 3) Preferences 旧数据迁移：标记位、来源、只迁一次
ark.resetDisk();
const pref = await ark.preferences.getPreferences({}, { name: 'studyStore' });
await pref.put('doneIds', JSON.stringify([4, 5]));
await pref.put('migratedV2', '0');
s = await fresh();
same('pref_migration', await s.loadDoneIds(), [4, 5]);
check('migration_flag_written', (await pref.get('migratedV2', '0')) === '1');
s = await fresh();
same('migration_runs_once', await s.loadDoneIds(), [4, 5]);

// 4) 写入中途失败：事务回滚，不留半截
ark.resetDisk();
s = await fresh();
ark.setFailOnId(2);
let threw = false;
try { await s.saveDoneIds([1, 2, 3]); } catch (e) { threw = true; }
check('insert_failure_throws', threw);
ark.setFailOnId(null);
s = await fresh();
same('rollback_leaves_nothing', await s.loadDoneIds(), []);

// 5) RDB 不可用：降级 Preferences，读写照常
ark.resetDisk();
ark.setRdbReject(true);
s = await fresh();
await s.saveDoneIds([7, 8]);
same('fallback_pref_save_load', await s.loadDoneIds(), [7, 8]);
ark.setRdbReject(false);

// 6) 查询失败：健康 rdb 上查询抛错，返回空数组而不是崩
ark.resetDisk();
s = await fresh();
ark.setQueryFail(true);
same('query_failure_returns_empty', await s.loadDoneIds(), []);
ark.setQueryFail(false);

// 7) 课表缓存：写入后读回一致，且留下时间戳
ark.resetDisk();
s = await fresh();
const twoLessons = [
  { id: 101, title: '网络分层', chapter: 'L0', desc: '从物理层往上爬', minutes: 25 },
  { id: 102, title: '声明式 UI', chapter: 'L1', desc: '状态变了界面自己动', minutes: 20 }
];
await s.saveLessonsCache(twoLessons);
let cache = await s.loadLessonsCache();
same('cache_items_roundtrip', cache.items.length, 2);
same('cache_first_title', cache.items[0].title, '网络分层');
truthy('cache_has_timestamp', cache.savedAt > 0);

// 8) 缓存跨重开存活：新 Store 实例仍能读回（弱网兜底靠的就是这份持久化）
const s2 = await fresh();
cache = await s2.loadLessonsCache();
same('cache_survives_reopen', cache.items.length, 2);
same('cache_survives_reopen_id', cache.items[1].id, 102);

// 9) 坏缓存：JSON 截断时必须降级为空、时间戳归零，不许半份假数据冒充可用
ark.setPrefRaw('studyStore', 'lessonsCache', '[{"id":101,"title":"网络分层"');
cache = await fresh().then((x) => x.loadLessonsCache());
same('bad_cache_returns_empty', cache.items.length, 0);
same('bad_cache_clears_stamp', cache.savedAt, 0);

// 10) 空课表：写空也要能读回空，且不误报时间戳为 0（写入确实发生过）
ark.resetDisk();
s = await fresh();
await s.saveLessonsCache([]);
cache = await s.loadLessonsCache();
same('empty_cache_items', cache.items.length, 0);
truthy('empty_cache_still_stamped', cache.savedAt > 0);

// 11) 全量覆盖语义：第二次保存替换整表
s = await fresh();
await s.saveDoneIds([1, 2]);
await s.saveDoneIds([2, 3]);
same('replace_whole_table', await s.loadDoneIds(), [2, 3]);

// 12) 补写覆盖：同一 key 二次写入以后者为准（课表更新不该留旧条目）
ark.resetDisk();
s = await fresh();
await s.saveLessonsCache(twoLessons);
await s.saveLessonsCache([{ id: 201, title: '只有一课', chapter: 'L2', desc: 'x', minutes: 10 }]);
cache = await s.loadLessonsCache();
same('cache_overwrite', cache.items.length, 1);
same('cache_overwrite_id', cache.items[0].id, 201);


// 7) v1 老库：建过表但没 source 列 → 补列、版本升到 2、数据不丢
ark.resetDisk();
ark.setRdbSchema('study.db', 1, false);
s = await fresh();
await s.saveDoneIds([9]);
same('v1_migrate_keeps_data', await s.loadDoneIds(), [9]);
check('v1_migrate_bumps_version', ark.getRdbMeta('study.db').v === 2, String(ark.getRdbMeta('study.db').v));

// 8) 半迁移库：加列成功、写版本号失败 → 重跑不得撞 duplicate column（旧代码整段抛出后降级 Preferences）
ark.resetDisk();
ark.setRdbSchema('study.db', 1, true);
s = await fresh();
await s.saveDoneIds([10]);
same('half_migration_recovers', await s.loadDoneIds(), [10]);
check('half_migration_bumps_version', ark.getRdbMeta('study.db').v === 2, String(ark.getRdbMeta('study.db').v));

// 9) 反复重开：迁移不能把旧行清掉（每次 init 都会跑 migrate）
ark.resetDisk();
s = await fresh();
await s.saveDoneIds([11, 12]);
for (let i = 0; i < 3; i++) { s = await fresh(); }
same('reopen_keeps_rows_after_migrations', await s.loadDoneIds(), [11, 12]);

console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
