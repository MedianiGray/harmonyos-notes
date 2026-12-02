// 颜色对比度守门：把“看着还行”换成 WCAG 相对亮度比值。
// 判据来源：WCAG 2.1 — 1.4.3 正文 ≥4.5:1，1.4.11 非文本图形 ≥3:1。
// 用法：node tools/ui-audit/color-contrast.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.env.COLOR_PROJECT
  ? path.resolve(process.env.COLOR_PROJECT)
  : path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../project');
const BASE = path.join(ROOT, 'entry/src/main/resources/base/element/color.json');
const DARK = path.join(ROOT, 'entry/src/main/resources/dark/element/color.json');

const TEXT = 4.5;      // 正文与小字
const GRAPHIC = 3.0;   // 进度条、图标、边界
const DIVIDER = 1.5;   // 分隔线：1.4.11 对纯装饰分隔符豁免，仅要求可辨

// 角色 × 背景的实际组合：只列代码里真实存在的落位，不穷举
const TEXT_ON = ['page_bg', 'card_bg', 'card_bg_alt', 'brand_soft', 'tint_neutral', 'track'];
const PAIRS = [
  ...['text_primary', 'text_body', 'text_soft', 'text_muted', 'text_faint'].flatMap(fg =>
    TEXT_ON.map(bg => [fg, bg, TEXT])),
  ...['brand_text', 'danger_text', 'warn_strong'].flatMap(fg =>
    TEXT_ON.map(bg => [fg, bg, TEXT])),
  ...['danger_bg', 'card_bg', 'page_bg'].map(bg => ['danger_text', bg, TEXT]),
  ['warn', 'card_bg', TEXT], ['warn', 'page_bg', TEXT],
  ['ok', 'card_bg', TEXT], ['ok', 'page_bg', TEXT], ['ok', 'card_bg_alt', TEXT],
  ['text_on_brand', 'brand', TEXT], ['text_on_brand', 'danger', TEXT],
  ['accent', 'card_bg', GRAPHIC], ['accent', 'track', GRAPHIC],
  ['ok', 'track', GRAPHIC], ['brand', 'card_bg', GRAPHIC],
  ['divider', 'card_bg', DIVIDER],
];

const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const lum = hex => {
  const h = hex.replace('#', '');
  return 0.2126 * lin(parseInt(h.slice(0, 2), 16)) + 0.7152 * lin(parseInt(h.slice(2, 4), 16)) + 0.0722 * lin(parseInt(h.slice(4, 6), 16));
};
const ratio = (a, b) => { const la = lum(a), lb = lum(b); const hi = Math.max(la, lb), lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05); };
const load = f => Object.fromEntries(JSON.parse(fs.readFileSync(f, 'utf8')).color.map(c => [c.name, c.value]));

const pal = { base: load(BASE), dark: load(DARK) };
let pass = 0, fail = 0;
const fails = [];

// 1) 两套色板角色名必须一致，否则深色落位会静默取浅色值
const bkeys = Object.keys(pal.base).sort().join(',');
const dkeys = Object.keys(pal.dark).sort().join(',');
if (bkeys !== dkeys) { fail++; fails.push(`角色不一致: ${bkeys} vs ${dkeys}`); } else pass++;

// 2) 逐个真实落位算比值
for (const [fg, bg, min] of PAIRS) {
  for (const theme of ['base', 'dark']) {
    const p = pal[theme];
    if (!p[fg] || !p[bg]) { fail++; fails.push(`${theme}: 缺角色 ${fg} 或 ${bg}`); continue; }
    const r = ratio(p[fg], p[bg]);
    const ok = r >= min - 1e-9;
    const line = `${theme.padEnd(4)} ${fg.padEnd(13)} on ${bg.padEnd(13)} ${r.toFixed(2)} ${ok ? '>=' : '< '} ${min}`;
    if (ok) pass++; else { fail++; fails.push(line); }
    if (process.argv.includes('-v')) console.log(line);
  }
}

console.log(`color-contrast: ${pass} PASS / ${fail} FAIL (${PAIRS.length} 对 × 2 主题)`);
if (fail) { fails.forEach(l => console.log('  FAIL ' + l)); process.exit(1); }
