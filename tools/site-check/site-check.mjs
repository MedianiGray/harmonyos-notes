// 站点自身一致性守门：结构、导航、aria-current、sitemap、内部链接、元信息。
// 用法: node tools/site-check/site-check.mjs [--verbose]
// 判据只认文件里写的事实，不需要构建、不需要 SDK。体积单独算"债"，不混进结构 FAIL。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = process.env.SITE_ROOT ? path.resolve(process.env.SITE_ROOT) : path.resolve(HERE, '..', '..');
const verbose = process.argv.includes('--verbose');

// 精简范式从第 28 课起生效；此前页面按当时口径写，算历史债不算回归
const SLIM_FROM = 28;
const SLIM_MAX = 6500;

let pass = 0, fail = 0, warn = 0;
const fails = [], warns = [];
const ok = (name, cond, detail = '') => {
  if (cond) { pass++; if (verbose) console.log('PASS  ' + name); }
  else { fail++; fails.push(name + (detail ? '  ' + detail : '')); }
};
const debt = (name, detail) => { warn++; warns.push(name + (detail ? '  ' + detail : '')); };

const read = f => fs.readFileSync(path.join(SITE, f), 'utf8');
const exists = f => fs.existsSync(path.join(SITE, f));

// 1) 课程页连续
const lessons = fs.readdirSync(SITE)
  .map(f => (f.match(/^lesson-(\d+)\.html$/) || [])[1])
  .filter(Boolean).map(Number).sort((a, b) => a - b);
const maxLesson = Math.max(...lessons);
ok('课程页从 1 连续到最大号', lessons.length === maxLesson && lessons[0] === 1,
   `共 ${lessons.length} 页，最大 ${maxLesson}`);

const lessonFiles = lessons.map(n => `lesson-${n}.html`);
const pages = ['index.html', 'roadmap.html', ...lessonFiles];

// 2) 导航覆盖全部课程，无重复，含蓝图与源码
for (const p of pages) {
  const m = read(p).match(/<nav class="links">([\s\S]*?)<\/nav>/);
  if (!m) { ok(`${p} 有导航块`, false); continue; }
  const hrefs = [...m[1].matchAll(/href="([^"]+)"/g)].map(x => x[1]);
  const nums = hrefs.filter(h => /^lesson-\d+\.html$/.test(h)).map(h => Number(h.match(/\d+/)[0]));
  const missing = [];
  for (let n = 1; n <= maxLesson; n++) if (!nums.includes(n)) missing.push(n);
  ok(`${p} 导航覆盖 1..${maxLesson}`, missing.length === 0, missing.length ? '缺 ' + missing.join(',') : '');
  const dup = [...new Set(nums.filter((v, i) => nums.indexOf(v) !== i))];
  ok(`${p} 导航无重复课程链接`, dup.length === 0, dup.join(','));
  ok(`${p} 导航含蓝图与源码`, hrefs.includes('roadmap.html') && hrefs.includes('source/'));
}

// 3) aria-current：课程页恰好一处且指向自身；首页与蓝图不标课程高亮
for (const p of pages) {
  const html = read(p);
  const cur = [...html.matchAll(/<a[^>]*?aria-current="page"[^>]*?>/g)]
    .map(t => (t[0].match(/href="([^"]+)"/) || [])[1]).filter(Boolean);
  if (/^lesson-\d+\.html$/.test(p)) {
    ok(`${p} aria-current 恰好一处`, cur.length === 1, `实为 ${cur.length}`);
    if (cur.length === 1) ok(`${p} aria-current 指向自身`, cur[0] === p, `实为 ${cur[0]}`);
  } else {
    ok(`${p} 不标课程高亮`, cur.filter(h => /^lesson-\d+\.html$/.test(h)).length === 0, cur.join(','));
  }
}

// 4) sitemap：站点根即首页；source/ 是目录，允许存在但不计入页面数
const NON_PAGE = new Set(['source/']);
const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map(m => m[1].replace(/^https?:\/\/[^/]+\/harmonyos-notes\/?/, '') || 'index.html');
const pageLocs = locs.filter(l => !NON_PAGE.has(l));
const locSet = new Set(pageLocs);
ok('sitemap 页面条目数等于页面数', pageLocs.length === pages.length, `${pageLocs.length} vs ${pages.length}`);
const notIn = pages.filter(p => !locSet.has(p));
ok('每个页面都在 sitemap', notIn.length === 0, notIn.join(','));
ok('sitemap 无幽灵条目', locs.filter(l => !exists(l)).length === 0, locs.filter(l => !exists(l)).join(','));
ok('sitemap 无重复', new Set(locs).size === locs.length);

// 5) 首页卡片与课程一一对应
const cards = [...read('index.html').matchAll(/<a class="card" href="(lesson-\d+\.html)">/g)].map(m => m[1]);
const cardSet = new Set(cards);
ok('每课都有首页卡片', lessonFiles.every(f => cardSet.has(f)), lessonFiles.filter(f => !cardSet.has(f)).join(','));
ok('首页卡片无死链', cards.every(c => exists(c)), cards.filter(c => !exists(c)).join(','));
ok('首页卡片无重复', new Set(cards).size === cards.length);

// 6) 内部链接可解析
for (const p of pages) {
  const hrefs = [...read(p).matchAll(/href="([^"]+)"/g)].map(m => m[1])
    .filter(h => !/^(https?:|mailto:|#|javascript:)/.test(h))
    .map(h => h.split('#')[0]).filter(Boolean);
  const bad = [...new Set(hrefs.filter(h => !exists(h)))];
  ok(`${p} 内部链接全部可解析`, bad.length === 0, bad.slice(0, 5).join(','));
}

// 7) 元信息
for (const p of pages) {
  const html = read(p);
  ok(`${p} 有 title`, /<title>[^<]{4,}<\/title>/.test(html));
  ok(`${p} 有 description`, /<meta name="description" content="[^"]{10,}"/.test(html));
  ok(`${p} 有 h1`, /<h1>[\s\S]{2,}?<\/h1>/.test(html));
}

// 8) 体积：第 28 课起是硬判据，之前的记债
let slimOver = [];
for (const n of lessons) {
  const f = `lesson-${n}.html`;
  const size = fs.statSync(path.join(SITE, f)).size;
  if (n >= SLIM_FROM) ok(`${f} 体积 <= ${SLIM_MAX} B`, size <= SLIM_MAX, `${size} B`);
  else if (size > SLIM_MAX) slimOver.push(`${n}:${(size / 1024).toFixed(1)}KB`);
}
if (slimOver.length) debt('历史页体积待精简', slimOver.length + ' 页 —— ' + slimOver.join(' '));

console.log(`site-check: ${pass} PASS / ${fail} FAIL / ${warn} 债（${pages.length} 页）`);
warns.forEach(l => console.log('  WARN ' + l));
if (fail) { fails.forEach(l => console.log('  FAIL ' + l)); process.exit(1); }
