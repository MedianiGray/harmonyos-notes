#!/usr/bin/env python3
"""上架前自检：把本工程踩过的配置坑做成可复跑的检查项。
用法：python3 tools/preflight.py [工程根目录]
"""
import json, os, re, subprocess, sys, datetime

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else
                       os.path.join(os.path.dirname(__file__), '..', '..', 'hvigor-project'))
results = []

def add(level, name, detail, code=''):
    results.append((level, name, detail, code))

def load_json5(path):
    if not os.path.exists(path):
        return None
    txt = open(path, encoding='utf-8').read()
    txt = re.sub(r'^\s*//.*$', '', txt, flags=re.M)
    return json.loads(txt)

# 1) bundleName 三处一致：app.json5 / 已打出的 HAP / 签名脚本
app = load_json5(os.path.join(ROOT, 'AppScope', 'app.json5')) or {}
bundle = app.get('app', {}).get('bundleName', '')
add('PASS' if bundle else 'FAIL', 'bundleName 存在', bundle or '读不到 AppScope/app.json5')

hap = os.path.join(ROOT, 'entry/build/default/outputs/default/entry-default-unsigned.hap')
if os.path.exists(hap):
    out = subprocess.run(['unzip', '-p', hap, 'module.json'], capture_output=True, text=True)
    try:
        m = json.loads(out.stdout)
        in_hap = m.get('app', {}).get('bundleName', '')
        add('PASS' if in_hap == bundle else 'FAIL', 'HAP 内 bundleName 与 app.json5 一致',
            f'{in_hap}', '')
        perms = [p['name'] for p in m.get('module', {}).get('requestPermissions', [])]
        add('PASS', 'HAP 内权限清单', ', '.join(p.replace('ohos.permission.', '') for p in perms))
        types = m.get('module', {}).get('deviceTypes', [])
        add('WARN' if 'phone' in types else 'PASS', 'deviceTypes 不含 phone（OpenHarmony SDK 无 phone）',
            str(types), '00303060')
    except Exception as e:
        add('FAIL', 'HAP module.json 解析', str(e))
else:
    add('WARN', 'HAP 产物', '未找到未签名 HAP，先 ./build.sh')

signsh = os.path.join(os.path.dirname(__file__), 'sign', 'sign.sh')
if os.path.exists(signsh):
    txt = open(signsh, encoding='utf-8').read()
    m = re.search(r"bundle-name'\]\s*=\s*'([^']+)'", txt)
    hard = m.group(1) if m else ''
    add('PASS' if hard == bundle else 'FAIL', '签名脚本 bundle 名与 app.json5 一致', hard or '找不到硬编码')

# 2) 版本号必须是字符串
bp = load_json5(os.path.join(ROOT, 'build-profile.json5')) or {}
ver = bp.get('app', {}).get('products', [{}])[0].get('compileSdkVersion')
add('PASS' if isinstance(ver, str) else 'FAIL', 'compileSdkVersion 是字符串', repr(ver), '00306042')

# 3) SDK 目录必须是平台版本号
sdk = os.path.join(ROOT, '.toolchain', 'sdk')
if os.path.isdir(sdk):
    names = sorted(os.listdir(sdk))
    ok = '26.0.0' in names
    add('PASS' if ok else 'FAIL', 'SDK 目录名为 26.0.0', ', '.join(names), '00308018')
else:
    add('FAIL', 'SDK 目录存在', sdk, '00303208')

# 4) 工程路径必须纯 ASCII
add('PASS' if all(ord(c) < 128 for c in ROOT) else 'FAIL', '工程路径纯 ASCII',
    'OK' if all(ord(c) < 128 for c in ROOT) else ROOT, '00306003')

# 5) HAR 模块 apiType
lb = load_json5(os.path.join(ROOT, 'libcommon', 'build-profile.json5')) or {}
at = lb.get('apiType')
add('PASS' if at in ('faMode', 'stageMode') else 'FAIL', 'HAR apiType 只用 faMode/stageMode', str(at), '00303038')

# 6) 签名证书剩余天数
pem = os.path.join(ROOT, '.toolchain', 'sdk', '26.0.0', 'toolchains', 'lib', 'OpenHarmonyProfileRelease.pem')
if os.path.exists(pem):
    out = subprocess.run(['openssl', 'x509', '-in', pem, '-noout', '-enddate'], capture_output=True, text=True).stdout
    m = re.search(r'notAfter=(.+)', out)
    if m:
        end = datetime.datetime.strptime(m.group(1).strip(), '%b %d %H:%M:%S %Y %Z')
        days = (end - datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)).days
        add('PASS' if days > 30 else 'WARN', '签名证书剩余天数', f'{days} 天（至 {end.date()}）', '11013004')
else:
    add('WARN', '签名证书', '找不到 profile 证书')

# 7) 发布包不应带 sourceMaps
rel = os.path.join(ROOT, 'entry/build/default/outputs/default/entry-default-unsigned.hap')
if os.path.exists(rel):
    out = subprocess.run(['unzip', '-l', rel], capture_output=True, text=True).stdout
    has_map = 'sourceMaps.map' in out
    mode = 'debug'
    mout = subprocess.run(['unzip', '-p', rel, 'module.json'], capture_output=True, text=True).stdout
    if '"buildMode":"release"' in mout:
        mode = 'release'
    if mode == 'release':
        add('PASS' if not has_map else 'FAIL', '发布包不含 sourceMaps', 'release' if not has_map else '仍带 map')
    else:
        add('WARN', '当前产物是 debug 包', '含 sourceMaps，属正常；上架前用 buildMode=release')

# 8) 权限声明与代码用途
ets_dir = os.path.join(ROOT, 'libcommon', 'src', 'main', 'ets')
code = ''
for dp, _, fs in os.walk(ets_dir):
    for f in fs:
        if f.endswith('.ets'):
            code += open(os.path.join(dp, f), encoding='utf-8').read()
pair = [('PUBLISH_AGENT_REMINDER', 'publishReminder'), ('KEEP_BACKGROUND_RUNNING', 'startBackgroundRunning')]
for perm, api in pair:
    add('PASS' if api in code else 'WARN', f'权限 {perm} 有对应调用', api)

# 9) 设备连接
hdc = os.path.join(ROOT, '.toolchain', 'sdk', '26.0.0', 'toolchains', 'hdc')
if os.path.exists(hdc):
    out = subprocess.run([hdc, 'list', 'targets'], capture_output=True, text=True, timeout=10)
    targets = [l.strip() for l in out.stdout.splitlines() if l.strip() and l.strip() != '[Empty]']
    add('PASS' if targets else 'WARN', 'hdc 可见设备', ', '.join(targets) or '未连接设备（安装前需插设备并开调试）')
else:
    add('WARN', 'hdc', 'SDK 里没有 hdc')

print(f'工程：{ROOT}\n')
print(f"{'结果':<5} {'检查项':<38} {'详情':<44} 错误码")
for lv, name, detail, code in results:
    print(f'{lv:<5} {name:<38} {str(detail)[:44]:<44} {code}')
fails = [r for r in results if r[0] == 'FAIL']
print(f'\n合计 {len(results)} 项：PASS {sum(1 for r in results if r[0]=="PASS")} · '
      f'WARN {sum(1 for r in results if r[0]=="WARN")} · FAIL {len(fails)}')
sys.exit(1 if fails else 0)
