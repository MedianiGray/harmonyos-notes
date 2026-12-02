#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""HAP 包体静态验：在没有设备的前提下，判"这包能不能装进去、装进去会不会静默缺能力"。
只读，不改被测对象（第 34 课事故的教训）。
"""
import json
import os
import re
import sys
import zipfile

FAIL, WARN, PASS = [], [], []
def ok(m): PASS.append(m)
def bad(m): FAIL.append(m)
def warn(m): WARN.append(m)

KNOWN_DEVICE = {"default", "tablet", "phone", "2in1", "wearable", "car", "tv"}

# 代码用到某个系统能力 → 必须在 module.json 声明对应权限，否则装上后调用直接失败（且多半是静默的）
CAP_PERM = [
    (r"@ohos\.net\.http|http\.createHttp\s*\(|@ohos\.net\.socket|socket\.constructTCPSocket",
     "ohos.permission.INTERNET", "HTTP/套接字"),
    (r"reminderAgentManager\.|@ohos\.reminderAgentManager",
     "ohos.permission.PUBLISH_AGENT_REMINDER", "代理提醒"),
    (r"backgroundTaskManager\.|@ohos\.backgroundTaskManager",
     "ohos.permission.KEEP_BACKGROUND_RUNNING", "长时任务"),
    (r"@ohos\.multimedia\.camera|camera\.getCameraManager",
     "ohos.permission.CAMERA", "相机"),
    (r"@ohos\.geoLocationManager|geoLocationManager\.getCurrentLocation",
     "ohos.permission.LOCATION", "定位"),
]

REQUIRED_ENTRIES = ["module.json", "pack.info", "resources.index", "ets/modules.abc"]


def read_sources(src):
    text = []
    for dirpath, _, files in os.walk(src):
        for f in files:
            if f.endswith(".ets") or f.endswith(".ts"):
                with open(os.path.join(dirpath, f), encoding="utf8", errors="ignore") as fh:
                    text.append(fh.read())
    return "\n".join(text)


def main():
    hap = sys.argv[1]
    srcs = sys.argv[2:]  # 可传多个源码根：entry 与 libcommon 分开存放
    if not os.path.exists(hap):
        print("ERROR 找不到 HAP：%s" % hap); return 2

    # 1) zip 完整性
    with zipfile.ZipFile(hap) as z:
        first_bad = z.testzip()
        if first_bad is None:
            ok("zip CRC 全通（%d 个条目）" % len(z.namelist()))
        else:
            bad("zip 损坏，首个坏条目：%s" % first_bad)
        names = set(z.namelist())

        # 2) 必需条目
        missing = [e for e in REQUIRED_ENTRIES if e not in names]
        if missing:
            bad("缺必需条目：%s" % "、".join(missing))
        else:
            ok("必需条目齐（module.json / pack.info / resources.index / ets/modules.abc）")

        # 3) 包内体积：abc 太小说明源码没进去
        try:
            abc = z.getinfo("ets/modules.abc").file_size
            if abc < 100 * 1024:
                bad("ets/modules.abc 只有 %d B，源码大概率没进包" % abc)
            else:
                ok("ets/modules.abc %.1f KB" % (abc / 1024))
        except KeyError:
            pass  # 已在必需条目里报过

        # 4) module.json
        try:
            mj = json.loads(z.read("module.json"))
        except Exception as e:
            bad("module.json 解析失败：%s" % e); mj = None
        if mj:
            app = mj.get("app", {})
            mod = mj.get("module", {})
            bundle = app.get("bundleName", "")
            if not re.match(r"^[a-z][a-z0-9]*(\.[a-z][a-z0-9_-]*){2,}$", bundle or ""):
                bad("bundleName 不合规：%r（须反向域名、小写、至少三段）" % bundle)
            else:
                ok("bundleName %s" % bundle)
            vc = app.get("versionCode")
            if not isinstance(vc, int) or vc <= 0:
                bad("versionCode 非法：%r" % vc)
            else:
                ok("versionCode %d / versionName %s" % (vc, app.get("versionName")))
            min_api = app.get("minAPIVersion")
            if not isinstance(min_api, int) or min_api < 9:
                bad("minAPIVersion 非法：%r" % min_api)
            else:
                ok("minAPIVersion %d / targetAPIVersion %s" % (min_api, app.get("targetAPIVersion")))

            if mod.get("type") != "entry":
                bad("module.type = %r，可安装的入口包必须是 entry" % mod.get("type"))
            else:
                ok("module.type = entry")
            dev = mod.get("deviceTypes") or []
            if not dev:
                bad("deviceTypes 为空：装不上任何形态")
            elif set(dev) - KNOWN_DEVICE:
                bad("deviceTypes 含未知形态：%s" % (set(dev) - KNOWN_DEVICE))
            else:
                ok("deviceTypes %s" % dev)
            abil = mod.get("abilities") or []
            main_el = mod.get("mainElement")
            if not abil:
                bad("abilities 为空：没有可启动的入口")
            elif main_el not in [a.get("name") for a in abil]:
                bad("mainElement %r 不在 abilities 里" % main_el)
            else:
                ok("mainElement %s（abilities %d 个）" % (main_el, len(abil)))

            # 5) pages 指向的 profile 必须在包里
            pages = mod.get("pages")
            if isinstance(pages, str) and pages.startswith("$profile:"):
                p = "resources/base/profile/%s.json" % pages.split(":", 1)[1]
                if p in names:
                    try:
                        pj = json.loads(z.read(p))
                        if not pj.get("src"):
                            bad("%s 里 src 为空" % p)
                        else:
                            ok("pages 清单 %s（%d 条）" % (p, len(pj["src"])))
                    except Exception as e:
                        bad("%s 解析失败：%s" % (p, e))
                else:
                    bad("pages 指向的 %s 不在包里" % p)

            # 6) 声明权限 vs 代码实际用到的能力（这条最能判"装上就缺能力"）
            declared = {p.get("name") for p in (mod.get("requestPermissions") or [])}
            if srcs:
                code = "\n".join(read_sources(p) for p in srcs)
                need = []
                for pat, perm, human in CAP_PERM:
                    if re.search(pat, code):
                        need.append((perm, human))
                miss = [(p, h) for p, h in need if p not in declared]
                if miss:
                    bad("代码用到 %s，但 module.json 没声明：%s"
                        % ("、".join(h for _, h in miss), "、".join(p for p, _ in miss)))
                else:
                    ok("声明权限覆盖代码所需（代码需 %d 项，声明 %d 项）" % (len(need), len(declared)))
            else:
                warn("未给源码目录，跳过权限与能力对账")

    # 7) 签名状态（unsigned 不算错，但上架前必须签）
    base = os.path.basename(hap)
    if "unsigned" in base:
        warn("包名含 unsigned：可安装需重签名，上架前必须签")
    else:
        with zipfile.ZipFile(hap) as z:
            sig = [n for n in z.namelist() if n.startswith("META-INF/") and n.endswith((".RSA", ".EC", ".SF"))]
        if not sig:
            warn("无签名块（META-INF/*.RSA|EC|SF）")
        else:
            ok("签名块 %s" % sig)

    # 8) 体积与条目
    size = os.path.getsize(hap)
    if size < 500 * 1024:
        bad("整包仅 %.1f KB，明显不完整" % (size / 1024))
    else:
        ok("整包 %.2f MB" % (size / 1024 / 1024))

    for m in PASS: print("PASS  " + m)
    for m in WARN: print("WARN  " + m)
    for m in FAIL: print("FAIL  " + m)
    print("\n%d PASS · %d WARN · %d FAIL" % (len(PASS), len(WARN), len(FAIL)))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
