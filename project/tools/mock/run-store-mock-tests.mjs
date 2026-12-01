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

// 7) 全量覆盖语义：第二次保存替换整表
s = await fresh();
await s.saveDoneIds([1, 2]);
await s.saveDoneIds([2, 3]);
same('replace_whole_table', await s.loadDoneIds(), [2, 3]);

console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
