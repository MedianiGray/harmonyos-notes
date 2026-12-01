#!/usr/bin/env python3
"""版本一致性检查：versionName 推出的 versionCode 必须与 app.json5 一致，且与构建出的 HAP 一致。"""
import json, os, re, sys, zipfile

ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..', 'hvigor-project')
AP = os.path.join(ROOT, 'AppScope', 'app.json5')
txt = re.sub(r'^\s*//.*$', '', open(AP, encoding='utf-8').read(), flags=re.M)
app = json.loads(txt)['app']
name, code = app['versionName'], app['versionCode']
a, b, c = map(int, name.split('.'))
expect = a * 1000000 + b * 10000 + c * 100

rows = [('versionName 合法（主.次.补）', True, name),
        ('versionCode 与 versionName 匹配', code == expect, f'{code} vs 应为 {expect}')]

hap = os.path.join(ROOT, 'entry/build/default/outputs/default/entry-default-unsigned.hap')
if os.path.exists(hap):
    with zipfile.ZipFile(hap) as z:
        h = json.loads(z.read('module.json'))['app']
    rows.append(('HAP 内版本 = 源码版本', (h['versionName'], h['versionCode']) == (name, code),
                 f'{h["versionName"]}({h["versionCode"]})'))
else:
    rows.append(('HAP 产物', None, '未构建，跳过'))

fail = 0
for label, ok, detail in rows:
    mark = 'PASS' if ok else ('SKIP' if ok is None else 'FAIL')
    if ok is False: fail += 1
    print(f'{mark:<5} {label:<28} {detail}')
sys.exit(1 if fail else 0)
