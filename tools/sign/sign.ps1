<#
  用 OpenHarmony SDK 自带证书与 hap-sign-tool 给 HAP 签名，并验签 + 篡改反证（Windows 版）。
  用法：powershell -File tools\sign\sign.ps1 -Hap D:\out\entry-default-unsigned.hap -Out D:\out\app-signed.hap
       -DryRun  只生成证书链与 profile（不调 java），用来验证参数与字段
#>
param(
  [Parameter(Mandatory = $true)][string]$Hap,
  [Parameter(Mandatory = $true)][string]$Out,
  [string]$Sdk = '',
  [string]$BundleName = '',
  [switch]$DryRun
)
$ErrorActionPreference = 'Continue'
if (-not $Sdk) { $Sdk = Join-Path $PSScriptRoot '..\..\hvigor-project\.toolchain\sdk\26.0.0' }
$Lib = Join-Path $Sdk 'toolchains\lib'
$Jar = Join-Path $Lib 'hap-sign-tool.jar'
$Ks  = Join-Path $Lib 'OpenHarmony.p12'
$Tpl = Join-Path $Lib 'UnsgnedReleasedProfileTemplate.json'
$ProfPem = Join-Path $Lib 'OpenHarmonyProfileRelease.pem'

$assets = @($Ks, $Tpl, $ProfPem)
if (-not $DryRun) { $assets += $Jar }
foreach ($p in $assets) {
  if (-not (Test-Path $p)) { Write-Output "缺签名资产：$p"; exit 4 }
}
if (-not (Test-Path $Hap)) { Write-Output "找不到 HAP：$Hap"; exit 4 }

function Write-Text([string]$Path, [string]$Text) {
  [System.IO.File]::WriteAllText($Path, $Text, (New-Object System.Text.UTF8Encoding($false)))
}

# bundle 名：默认取工程 app.json5
if (-not $BundleName) {
  $cands = @((Join-Path $PSScriptRoot '..\..\hvigor-project\AppScope\app.json5'),
             (Join-Path $PSScriptRoot '..\AppScope\app.json5'),
             (Join-Path $PSScriptRoot '..\..\AppScope\app.json5'),
             (Join-Path $PSScriptRoot '..\..\..\AppScope\app.json5'))
  $appFile = $cands | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($appFile) {
    $t = ((Get-Content $appFile -Raw) -replace '(?m)^\s*//.*$', '') | ConvertFrom-Json
    $BundleName = $t.app.bundleName
  }
  if (-not $BundleName) { Write-Output '拿不到 bundleName，请用 -BundleName 指定'; exit 4 }
}
Write-Output "bundleName=$BundleName"

$Tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("sign-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $Tmp | Out-Null
try {
  # 1 应用证书：取 profile 模板里那张（与 keystore 私钥配对；keytool 直导 alias 会 11013002）
  $tpl = (Get-Content $Tpl -Raw) | ConvertFrom-Json
  $appPem = $tpl.'bundle-info'.'distribution-certificate'
  Write-Text (Join-Path $Tmp 'app.pem') $appPem

  # 2 应用 CA 从 keystore 导出，拼证书链（单证书报 11013004）
  $kt = Get-Command keytool -ErrorAction SilentlyContinue
  if (-not $kt) {
    if ($DryRun) { Write-Output '注意：没有 keytool，跳过 CA 导出与拼链（DryRun 可继续）' }
    else { Write-Output '缺 keytool（JDK）。装 JDK 或把 DevEco 自带 jbr\bin 加进 PATH'; exit 2 }
  } else {
    & keytool -exportcert -alias "openharmony application ca" -keystore $Ks -storetype PKCS12 -storepass 123456 -rfc -file (Join-Path $Tmp 'ca.pem')
    if ($LASTEXITCODE -ne 0) { Write-Output 'CA 导出失败'; exit 5 }
    $chain = (Get-Content (Join-Path $Tmp 'app.pem') -Raw) + (Get-Content (Join-Path $Tmp 'ca.pem') -Raw)
    Write-Text (Join-Path $Tmp 'chain.pem') $chain
  }

  # 3 profile：换 bundle 名、版本、uuid、有效期（模板有效期早已过期）
  $tpl.'bundle-info'.'bundle-name' = $BundleName
  $tpl.'version-name' = '1.0.0'
  $tpl.'version-code' = 100
  $tpl.uuid = [guid]::NewGuid().ToString()
  $now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
  $tpl.validity = [pscustomobject]@{ 'not-before' = ($now - 86400); 'not-after' = ($now + 10 * 365 * 86400) }
  Write-Text (Join-Path $Tmp 'profile.json') ($tpl | ConvertTo-Json -Depth 12)

  $profileJson = Get-Content (Join-Path $Tmp 'profile.json') -Raw | ConvertFrom-Json
  Write-Output ("profile：bundle={0} version={1}({2}) uuid={3}" -f `
      $profileJson.'bundle-info'.'bundle-name', $profileJson.'version-name', $profileJson.'version-code', $profileJson.uuid)
  Write-Output ("有效期：{0} → {1}" -f `
      ([DateTimeOffset]::FromUnixTimeSeconds($profileJson.validity.'not-before').ToString('yyyy-MM-dd')), `
      ([DateTimeOffset]::FromUnixTimeSeconds($profileJson.validity.'not-after').ToString('yyyy-MM-dd')))

  if ($DryRun) { Write-Output "DryRun 完成，产物在 $Tmp"; exit 0 }

  $java = Get-Command java -ErrorAction SilentlyContinue
  if (-not $java) { Write-Output '缺 java（JDK）。装 JDK 或把 DevEco 自带 jbr\bin 加进 PATH'; exit 2 }

  # 4 签 profile
  Write-Output '1/4 签 profile'
  & java -jar $Jar sign-profile -keyAlias "openharmony application profile release" -signAlg SHA256withECDSA `
    -mode localSign -profileCertFile $ProfPem -inFile (Join-Path $Tmp 'profile.json') `
    -keystoreFile $Ks -outFile (Join-Path $Tmp 'profile.p7b') -keyPwd 123456 -keystorePwd 123456
  if ($LASTEXITCODE -ne 0) { Write-Output 'sign-profile 失败'; exit 5 }

  # 5 签 HAP
  Write-Output '2/4 签 HAP'
  & java -jar $Jar sign-app -keyAlias "openharmony application release" -signAlg SHA256withECDSA `
    -mode localSign -appCertFile (Join-Path $Tmp 'chain.pem') -profileFile (Join-Path $Tmp 'profile.p7b') `
    -inFile $Hap -keystoreFile $Ks -outFile $Out -keyPwd 123456 -keystorePwd 123456
  if ($LASTEXITCODE -ne 0) { Write-Output 'sign-app 失败'; exit 6 }

  # 6 验签（outCertChain 后缀必须 .cer，否则 11012005）
  Write-Output '3/4 验签'
  & java -jar $Jar verify-app -inFile $Out -outCertChain (Join-Path $Tmp 'v.cer') -outProfile (Join-Path $Tmp 'v.p7b')
  if ($LASTEXITCODE -ne 0) { Write-Output 'verify-app 失败'; exit 7 }

  # 7 篡改反证
  Write-Output '4/4 篡改反证'
  $bytes = [System.IO.File]::ReadAllBytes($Out)
  $mid = [int]($bytes.Length / 2)
  $bytes[$mid] = $bytes[$mid] -bxor 0xFF
  $bad = Join-Path $Tmp 'bad.hap'
  [System.IO.File]::WriteAllBytes($bad, $bytes)
  & java -jar $Jar verify-app -inFile $bad -outCertChain (Join-Path $Tmp 'b.cer') -outProfile (Join-Path $Tmp 'b.p7b') 2>&1 | Out-Null
  if ($LASTEXITCODE -eq 0) { Write-Output '篡改后仍验签通过 —— 签名没覆盖内容，异常'; exit 8 }
  Write-Output '篡改后验签失败 —— 符合预期'
  Write-Output "签名产物：$Out ($((Get-Item $Out).Length) 字节)"
}
finally {
  if (-not $DryRun) { Remove-Item $Tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
