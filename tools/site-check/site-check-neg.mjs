// site-check 反证：把站点拷到临时目录，逐条故意改坏，每条都必须让 exit code = 1。
// 一个从没红过的守门等于没有守门。用法: node tools/site-check/site-check-neg.mjs
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '..', '..');
const CHECK = path.join(HERE, 'site-check.mjs');

const copySite = () => {
  const dst = fs.mkdtempSync(path.join(os.tmpdir(), 'site-neg-'));
  // 必须保留 tools/，否则页面里指向 tools/ 的合法链接会变成死链，
  // 每条反证都会因同一无关原因变红 —— 那样的 PASS 不作数。
  for (const name of fs.readdirSync(SRC)) {
    if (['.git', 'node_modules'].includes(name)) continue;
    fs.cpSync(path.join(SRC, name), path.join(dst, name), {
      recursive: true,
      filter: src => !src.includes('.sdk-mirror'),
    });
  }
  return dst;
};
const run = dst => spawnSync(process.execPath, [CHECK], {
  env: { ...process.env, SITE_ROOT: dst }, encoding: 'utf8',
});
const patch = (dst, file, from, to) => {
  const f = path.join(dst, file);
  const s = fs.readFileSync(f, 'utf8');
  if (!s.includes(from)) throw new Error(`${file} 里找不到锚点: ${from.slice(0, 40)}`);
  fs.writeFileSync(f, s.replace(from, to));
};

let pass = 0, fail = 0;
const cases = [
  ['导航漏掉一课', d => patch(d, 'lesson-20.html', '<a href="lesson-19.html">19</a>', '')],
  ['aria-current 被摘掉', d => patch(d, 'lesson-20.html', 'lesson-20.html" aria-current="page"', 'lesson-20.html"')],
  ['aria-current 指错页', d => patch(d, 'lesson-20.html', '<a href="lesson-20.html" aria-current="page">20</a>', '<a href="lesson-19.html" aria-current="page">19</a>')],
  ['sitemap 漏一条', d => patch(d, 'sitemap.xml', '<url><loc>https://medianigray.github.io/harmonyos-notes/lesson-25.html</loc></url>', '')],
  ['sitemap 塞幽灵页', d => patch(d, 'sitemap.xml', '</urlset>', '  <url><loc>https://medianigray.github.io/harmonyos-notes/lesson-99.html</loc></url>\n</urlset>')],
  ['内部链接指向不存在的文件', d => patch(d, 'lesson-21.html', '</main>', '<p><a href="source/Nope.ets">x</a></p></main>')],
  ['h1 被改成 div', d => { patch(d, 'lesson-22.html', '<h1>', '<div class="h1">'); patch(d, 'lesson-22.html', '</h1>', '</div>'); }],
  ['删掉一页的 description', d => patch(d, 'lesson-23.html', '<meta name="description"', '<meta name="x-description"')],
];

for (const [name, mutate] of cases) {
  const d = copySite();
  try {
    mutate(d);
    const r = run(d);
    const bad = r.status !== 1;
    if (bad) { fail++; console.log(`FAIL  ${name} —— 改坏了却 exit=${r.status}`); }
    else {
      const why = (r.stdout.match(/^\s*FAIL (.+)$/m) || [])[1] || '(无具体条目)';
      pass++; console.log(`PASS  ${name} -> ${why.trim()}`);
    }
  } catch (e) {
    fail++; console.log(`FAIL  ${name} —— 反证脚本自身出错: ${e.message}`);
  } finally {
    fs.rmSync(d, { recursive: true, force: true });
  }
}

// 反向护栏：未改动的拷贝必须 exit 0，否则"必红"没有意义
const clean = copySite();
const rc = run(clean);
fs.rmSync(clean, { recursive: true, force: true });
if (rc.status === 0) { pass++; console.log('PASS  未改动拷贝 exit 0（对照组）'); }
else { fail++; console.log(`FAIL  未改动拷贝就报错 exit=${rc.status}: ${rc.stdout.trim().split('\n').slice(-2).join(' | ')}`); }

console.log(`site-check-neg: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
