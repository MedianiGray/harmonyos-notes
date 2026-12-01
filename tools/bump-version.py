#!/usr/bin/env python3
"""按规则改版本号：versionName a.b.c，versionCode = a*1000000 + b*10000 + c*100。
用法：python3 tools/bump-version.py --patch|--minor|--major [工程根]
"""
import argparse, os, re, sys

DEFAULT_ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'hvigor-project')

ap = argparse.ArgumentParser()
g = ap.add_mutually_exclusive_group(required=True)
g.add_argument('--patch', action='store_true')
g.add_argument('--minor', action='store_true')
g.add_argument('--major', action='store_true')
ap.add_argument('root', nargs='?', default=DEFAULT_ROOT)
args = ap.parse_args()

ROOT = args.root
AP = os.path.join(ROOT, 'AppScope', 'app.json5')
txt = open(AP, encoding='utf-8').read()
name = re.search(r'"versionName"\s*:\s*"(\d+)\.(\d+)\.(\d+)"', txt)
code = re.search(r'"versionCode"\s*:\s*(\d+)', txt)
if not (name and code):
    sys.exit('app.json5 里找不到 versionName/versionCode')

a, b, c = map(int, name.groups())
old_code = int(code.group(1))

if args.patch: c += 1
elif args.minor: b += 1; c = 0
else: a += 1; b = 0; c = 0

new_name = f'{a}.{b}.{c}'
new_code = a * 1000000 + b * 10000 + c * 100

if new_code <= old_code:
    sys.exit(f'versionCode 没有递增：{old_code} -> {new_code}')

txt = txt.replace(f'"versionName": "{name.group(1)}.{name.group(2)}.{name.group(3)}"',
                  f'"versionName": "{new_name}"', 1)
txt = txt.replace(f'"versionCode": {old_code}', f'"versionCode": {new_code}', 1)
open(AP, 'w', encoding='utf-8').write(txt)
print(f'versionName {name.group(0).split(":")[1].strip().strip("\"")} -> {new_name}')
print(f'versionCode {old_code} -> {new_code}')
