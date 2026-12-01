// 语言残留守门的反证：注入"把翻译结果存进 @State string"必须被抓，存 ResourceStr 不该被抓。
import { cpSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const LIVE = join(HERE, '..', '..', '..', 'hvigor-project');
const CHECK = join(HERE, 'lang-state.mjs');

function sandbox() {
  const tmp = mkdtempSync(join(tmpdir(), 'langstate-'));
  cpSync(join(LIVE, 'entry', 'src'), join(tmp, 'entry', 'src'), { recursive: true });
  return tmp;
}
function run(tmp) {
  const r = spawnSync(process.execPath, [CHECK], { encoding: 'utf8', env: { ...process.env, PROJECT_ROOT: tmp } });
  return { code: r.status, out: r.stdout };
}
function inject(tmp, snippet) {
  const p = join(tmp, 'entry', 'src', 'main', 'ets', 'pages', 'DetailPage.ets');
  writeFileSync(p, readFileSync(p, 'utf8').replace('build() {', snippet + '\n  build() {'));
}

let pass = 0, fail = 0;
const ok = (n, c, e) => { if (c) { pass++; console.log('PASS  ' + n); } else { fail++; console.log('FAIL  ' + n + (e ? '  ' + e : '')); } };

let tmp = sandbox();
let r = run(tmp);
ok('基线零违规', r.code === 0, 'code=' + r.code);

inject(tmp, '  @State demo: string = "";');
writeFileSync(join(tmp, 'entry', 'src', 'main', 'ets', 'pages', 'DetailPage.ets'),
  readFileSync(join(tmp, 'entry', 'src', 'main', 'ets', 'pages', 'DetailPage.ets'), 'utf8')
    .replace('aboutToAppear', 'x_placeholder'));
writeFileSync(join(tmp, 'entry', 'src', 'main', 'ets', 'pages', 'DetailPage.ets'),
  readFileSync(join(tmp, 'entry', 'src', 'main', 'ets', 'pages', 'DetailPage.ets'), 'utf8')
    .replace('  build() {', '  fill(): void {\n    this.demo = tr(this.ctx(), $r(\'app.string.detail_done\'));\n  }\n\n  build() {'));

r = run(tmp);
ok('直接赋值被抓', r.code === 1, 'code=' + r.code);
ok('违规点名到字段', r.out.includes('demo'), '');

// 换成 ResourceStr：不该被抓
const p = join(tmp, 'entry', 'src', 'main', 'ets', 'pages', 'DetailPage.ets');
let src = readFileSync(p, 'utf8').replace('@State demo: string', '@State demo: ResourceStr');
writeFileSync(p, src);
r = run(tmp);
ok('ResourceStr 不误报', r.code === 0, 'code=' + r.code);

rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} PASS · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
