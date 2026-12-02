#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""反证：包体守门必须能红。复制真包，逐条植入缺陷，每条都必须 FAIL；
再植入一条无关改动，必须仍绿（防误杀）。
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
TOOL = os.path.join(HERE, "inspect.py")
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
HAP = os.path.join(ROOT, "hvigor-project", "entry", "build", "default", "outputs", "default",
                   "entry-default-unsigned.hap")
SRC = [os.path.join(ROOT, "hvigor-project", "entry", "src"),
       os.path.join(ROOT, "hvigor-project", "libcommon", "src")]

pass_n = fail_n = 0
def check(name, cond, detail=""):
    global pass_n, fail_n
    if cond:
        pass_n += 1; print("PASS  " + name)
    else:
        fail_n += 1; print("FAIL  " + name + ("  → " + detail if detail else ""))


def repack(dst, mutate_module=None, drop=None):
    """按原顺序重写 zip，替换 module.json / 删掉某个条目。"""
    with zipfile.ZipFile(HAP) as zin, zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as zout:
        for it in zin.infolist():
            if drop and it.filename == drop:
                continue
            data = zin.read(it.filename)
            if mutate_module and it.filename == "module.json":
                mj = json.loads(data)
                mutate_module(mj)
                data = json.dumps(mj, ensure_ascii=False).encode("utf8")
            zout.writestr(it, data)


def run(hap):
    r = subprocess.run([sys.executable, TOOL, hap] + SRC, capture_output=True, text=True)
    return r.returncode, r.stdout


tmp = tempfile.mkdtemp(prefix="hap-neg-")
try:
    # 0) 基线：真包必须 0 FAIL
    rc, out = run(HAP)
    check("真包基线 0 FAIL", rc == 0 and "0 FAIL" in out, out.strip().splitlines()[-1] if out else "无输出")

    cases = []
    cases.append(("deviceTypes 清空", lambda m: m["module"].update(deviceTypes=[])))
    cases.append(("deviceTypes 含未知形态", lambda m: m["module"].update(deviceTypes=["default", "pad"])))
    cases.append(("bundleName 不合规", lambda m: m["app"].update(bundleName="harmony")))
    cases.append(("module.type 非 entry", lambda m: m["module"].update(type="service")))
    cases.append(("mainElement 对不上", lambda m: m["module"].update(mainElement="GhostAbility")))
    cases.append(("versionCode 归零", lambda m: m["app"].update(versionCode=0)))

    for name, fn in cases:
        p = os.path.join(tmp, "bad.hap")
        repack(p, mutate_module=fn)
        rc, out = run(p)
        check(name + " 判 FAIL", rc != 0 and "FAIL" in out, out.strip().splitlines()[-1] if out else "无输出")
        os.remove(p)

    # 删掉 abc：缺必需条目
    p = os.path.join(tmp, "bad.hap")
    repack(p, drop="ets/modules.abc")
    rc, out = run(p)
    check("缺 ets/modules.abc 判 FAIL", rc != 0, out.strip().splitlines()[-1] if out else "无输出")
    os.remove(p)

    # 权限：删掉 PUBLISH_AGENT_REMINDER，但代码仍在用 reminderAgentManager
    p = os.path.join(tmp, "bad.hap")
    def drop_perm(m):
        m["module"]["requestPermissions"] = [
            x for x in m["module"]["requestPermissions"]
            if x.get("name") != "ohos.permission.PUBLISH_AGENT_REMINDER"
        ]
    repack(p, mutate_module=drop_perm)
    rc, out = run(p)
    check("少声明代理提醒权限 判 FAIL", rc != 0 and "没声明" in out, out.strip().splitlines()[-1] if out else "无输出")
    os.remove(p)

    # 防误杀：只改 versionName，必须仍 0 FAIL
    p = os.path.join(tmp, "ok.hap")
    repack(p, mutate_module=lambda m: m["app"].update(versionName="1.0.2"))
    rc, out = run(p)
    check("无关改动仍绿（防误杀）", rc == 0 and "0 FAIL" in out, out.strip().splitlines()[-1] if out else "无输出")
    os.remove(p)
finally:
    shutil.rmtree(tmp, ignore_errors=True)

print("\n%d PASS · %d FAIL" % (pass_n, fail_n))
sys.exit(1 if fail_n else 0)
