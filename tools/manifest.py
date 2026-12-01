#!/usr/bin/env python3
"""产物清单：每个 HAP/HAR 记字节数、sha256、构建模式、版本号，生成 MANIFEST.json + MANIFEST.md。
用法：python3 tools/manifest.py [产物目录] [输出目录]
"""
import hashlib, json, os, sys, zipfile, datetime

SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'project', 'artifact')
OUT = sys.argv[2] if len(sys.argv) > 2 else SRC

def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()

def hap_meta(p):
    try:
        with zipfile.ZipFile(p) as z:
            m = json.loads(z.read('module.json'))
        app = m.get('app', {})
        return dict(bundleName=app.get('bundleName'), versionName=app.get('versionName'),
                    versionCode=app.get('versionCode'), buildMode=app.get('buildMode'),
                    compileSdk=app.get('compileSdkVersion'),
                    compressed=any(n.endswith('.abc') for n in z.namelist()))
    except Exception:
        return {}

items = []
for f in sorted(os.listdir(SRC)):
    p = os.path.join(SRC, f)
    if not os.path.isfile(p) or not f.lower().endswith(('.hap', '.har', '.tgz')):
        continue
    rec = dict(file=f, bytes=os.path.getsize(p), sha256=sha256(p))
    if f.lower().endswith('.hap'):
        rec.update(hap_meta(p))
        rec['signed'] = ('signed' in f.lower())
    items.append(rec)

doc = dict(generatedAt=datetime.datetime.now(datetime.timezone.utc).astimezone().isoformat(timespec='seconds'),
           artifacts=items)
os.makedirs(OUT, exist_ok=True)
json.dump(doc, open(os.path.join(OUT, 'MANIFEST.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

lines = ['# 产物清单', '', f'生成时间：{doc["generatedAt"]}', '',
         '| 文件 | 字节 | 模式 | 版本 | sha256（前 16 位） |', '|---|---:|---|---|---|']
for r in items:
    lines.append(f'| `{r["file"]}` | {r["bytes"]:,} | {r.get("buildMode","-")} | '
                 f'{r.get("versionName","-")}({r.get("versionCode","-")}) | `{r["sha256"][:16]}` |')
open(os.path.join(OUT, 'MANIFEST.md'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')

for r in items:
    print(f'{r["file"]:<42} {r["bytes"]:>10,}  {str(r.get("buildMode","-")):<8} {r["sha256"][:16]}')
print(f'\n{len(items)} 个产物 → {OUT}/MANIFEST.json, MANIFEST.md')
