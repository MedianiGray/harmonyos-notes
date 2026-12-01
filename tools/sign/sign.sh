#!/usr/bin/env bash
# 用 OpenHarmony SDK 自带的证书与 hap-sign-tool 给 HAP 签名，并做验签 + 篡改反证
# 用法：SDK=/path/to/sdk/26.0.0 ./sign.sh <unsigned.hap> <signed.hap>
set -euo pipefail
SDK="${SDK:?请给出 SDK 根目录，如 SDK=/tmp/clt/sdk/26.0.0}"
IN="${1:?unsigned hap}"
OUT="${2:?signed hap}"
LIB="$SDK/toolchains/lib"
J="java -jar $LIB/hap-sign-tool.jar"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# 1. 应用发布证书取 profile 模板里那张（与 keystore 私钥配对）。
#    直接用 keytool 导出 alias 的自签证书会验签失败（11013002 Signature does not match）。
python3 - "$LIB/UnsgnedReleasedProfileTemplate.json" "$TMP/app.pem" <<'EXTRACT'
import json,sys
t=json.load(open(sys.argv[1]))
open(sys.argv[2],'w').write(t['bundle-info']['distribution-certificate'])
EXTRACT
# 应用 CA 从 keystore 导出，与上面那张拼成链（签名工具要求证书链，单证书报 11013004）
keytool -exportcert -alias "openharmony application ca" -keystore "$LIB/OpenHarmony.p12" \
  -storetype PKCS12 -storepass 123456 -rfc -file "$TMP/ca.pem"
cat "$TMP/app.pem" "$TMP/ca.pem" > "$TMP/chain.pem"

# 2. profile：换成本工程的 bundle 名，并把有效期改到当下（模板里的有效期早已过期）
python3 - "$LIB/UnsgnedReleasedProfileTemplate.json" "$TMP/profile.json" <<'PY'
import json,sys,time,uuid
t=json.load(open(sys.argv[1]))
t['bundle-info']['bundle-name']='com.medianigray.harmonylearn'
t['version-name']='1.0.0'; t['version-code']=100
t['uuid']=str(uuid.uuid4())
t['validity']={'not-before':int(time.time())-86400,'not-after':int(time.time())+10*365*86400}
json.dump(t,open(sys.argv[2],'w'),ensure_ascii=False)
PY

# 3. 签 profile（.p7b）
$J sign-profile -keyAlias "openharmony application profile release" -signAlg SHA256withECDSA \
  -mode localSign -profileCertFile "$LIB/OpenHarmonyProfileRelease.pem" \
  -inFile "$TMP/profile.json" -keystoreFile "$LIB/OpenHarmony.p12" \
  -outFile "$TMP/profile.p7b" -keyPwd 123456 -keystorePwd 123456

# 4. 签 HAP
$J sign-app -keyAlias "openharmony application release" -signAlg SHA256withECDSA \
  -mode localSign -appCertFile "$TMP/chain.pem" -profileFile "$TMP/profile.p7b" \
  -inFile "$IN" -keystoreFile "$LIB/OpenHarmony.p12" \
  -outFile "$OUT" -keyPwd 123456 -keystorePwd 123456

# 5. 验签（输出后缀必须 .cer，否则报 11012005 Not support file）
$J verify-app -inFile "$OUT" -outCertChain "$TMP/v.cer" -outProfile "$TMP/v.p7b"

# 6. 篡改反证：翻一个字节，签名必须验不过
python3 - "$OUT" "$TMP/bad.hap" <<'PY'
import sys
d=bytearray(open(sys.argv[1],'rb').read())
d[len(d)//2]^=0xFF
open(sys.argv[2],'wb').write(d)
PY
if $J verify-app -inFile "$TMP/bad.hap" -outCertChain "$TMP/b.cer" -outProfile "$TMP/b.p7b" >/dev/null 2>&1; then
  echo "篡改后仍验签通过 —— 签名没覆盖内容，异常"
  exit 1
else
  echo "篡改后验签失败 —— 符合预期"
fi
