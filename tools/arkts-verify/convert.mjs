// 把 ArkTS(.ets) 降级为等价 TS，用于用真实 SDK 声明做 tsc 类型检查。
// 只处理语法层：装饰器、struct、UI 尾块 Column(){...}。语义不通的地方由 __ui 兜住。
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'

const stripAt = (s) => {
  // 行首装饰器（可能带参数，参数里没有嵌套括号）
  s = s.replace(/^([ \t]*)@[A-Za-z_][A-Za-z0-9_]*(\s*\([^()]*\))?[ \t]*/gm, '$1')
  // 行内装饰器（属性、方法前）
  s = s.replace(/(^|[{\n;])([ \t]*)@[A-Za-z_][A-Za-z0-9_]*(\s*\([^()]*\))?[ \t]+/g, '$1$2')
  return s
}

const skipWsAndComments = (src, i) => {
  while (i < src.length) {
    const c = src[i]
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') { i++; continue }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue }
    if (c === '/' && src[i + 1] === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue }
    break
  }
  return i
}

// 从开括号位置找到配对闭括号，跳过字符串/模板串/注释
const matchBracket = (src, open) => {
  const pairs = { '(': ')', '{': '}', '[': ']' }
  const openCh = src[open]
  const closeCh = pairs[openCh]
  let depth = 0
  for (let i = open; i < src.length; i++) {
    const c = src[i]
    if (c === '"' || c === "'" || c === '`') {
      const q = c
      i++
      while (i < src.length) {
        if (src[i] === '\\') { i += 2; continue }
        if (src[i] === q) break
        i++
      }
      continue
    }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue }
    if (c === '/' && src[i + 1] === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 1; continue }
    if (c === openCh) depth++
    else if (c === closeCh) { depth--; if (depth === 0) return i }
  }
  return -1
}

// 形如 (name: Type) 的参数表是“方法声明”而不是组件调用
const isDeclParams = (args) => /^\(\s*[A-Za-z_$][A-Za-z0-9_$]*\s*[?:]\s*[A-Za-z_$<[\s]/.test(args)

const IDENT_CALL = /^[A-Z][A-Za-z0-9_$]*\s*\(/

const transform = (src) => {
  let out = ''
  let i = 0
  while (i < src.length) {
    const rest = src.slice(i)
    const m = IDENT_CALL.exec(rest)
    if (m) {
      const prev = i > 0 ? src[i - 1] : ''
      const prevOk = !/[A-Za-z0-9_$.]/.test(prev)
      if (prevOk) {
        const parenStart = i + m[0].length - 1
        const parenEnd = matchBracket(src, parenStart)
        if (parenEnd > 0) {
          const after = skipWsAndComments(src, parenEnd + 1)
          if (src[after] === '{' && !isDeclParams(src.slice(parenStart, parenEnd + 1))) {
            const braceEnd = matchBracket(src, after)
            if (braceEnd > 0) {
              const name = m[0].slice(0, m[0].indexOf('(')).trim()
              const args = src.slice(parenStart, parenEnd + 1)
              const body = transform(src.slice(after + 1, braceEnd))
              out += `__ui(${name}${args}, (() => {${body}}))`
              i = braceEnd + 1
              continue
            }
          }
        }
      }
    }
    out += src[i]
    i++
  }
  return out
}

const STRUCTS = (process.env.STRUCTS || '').split(',').filter(Boolean).map(s => s.trim())

const convert = (code) => {
  let s = stripAt(code)
  // struct 是 ArkTS 的“可调用组件类”：这里变成 class + 构造器，
  // 再把对它的调用改写成 new，模拟“按值调用即实例化”。
  s = s.replace(/\bstruct\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\{/g, (m, name) =>
      `class ${name} {\n  constructor(..._args: any[]) {}\n  // ArkTS 组件基类自带的上下文入口，普通 class 里补一个同名桩\n  getUIContext(): any { return null }`)
  if (STRUCTS.length) {
    const re = new RegExp(`(?<![.\\w$])(${STRUCTS.join('|')})\\(`, 'g')
    s = s.replace(re, 'new $1(')
  }
  s = transform(s)
  return s
}

// CLI: convert.mjs <inDir|file> <outDir>
const [inPath, outDir] = process.argv.slice(2)
mkdirSync(outDir, { recursive: true })
const files = statSync(inPath).isDirectory()
  ? readdirSync(inPath).filter(f => f.endsWith('.ets')).map(f => join(inPath, f))
  : [inPath]
for (const f of files) {
  const code = readFileSync(f, 'utf8')
  const out = join(outDir, basename(f).replace(/\.ets$/, '.ts'))
  writeFileSync(out, convert(code))
  console.log('converted', basename(f), '->', out)
}
