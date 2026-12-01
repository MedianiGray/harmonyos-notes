<#
  上架前自检（Windows 版）。与 tools/preflight.py 同一套判据。
  用法：pwsh -File tools\preflight.ps1 -Root D:\harmony\hvigor-project
#>
param([string]$Root = '')
if (-not $Root) { $Root = Join-Path $PSScriptRoot '..\..\hvigor-project' }

$ErrorActionPreference = 'Continue'
$script:rows = @()
function Add-Check([string]$Level, [string]$Name, [string]$Detail, [string]$Code = '') {
  $script:rows += [pscustomobject]@{ Level = $Level; Name = $Name; Detail = $Detail; Code = $Code }
}
function Read-Json5([string]$Path) {
  if (-not (Test-Path $Path)) { return $null }
  $txt = Get-Content -Path $Path -Raw -Encoding UTF8
  $txt = [regex]::Replace($txt, '(?m)^\s*//.*$', '')
  return $txt | ConvertFrom-Json
}
function Get-HapEntry([string]$Hap, [string]$Entry) {
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = [System.IO.Compression.ZipFile]::OpenRead($Hap)
  try {
    $e = $zip.Entries | Where-Object { $_.FullName -eq $Entry } | Select-Object -First 1
    if (-not $e) { return $null }
    $sr = New-Object System.IO.StreamReader($e.Open())
    try { return $sr.ReadToEnd() } finally { $sr.Dispose() }
  } finally { $zip.Dispose() }
}

$Root = (Resolve-Path $Root).Path

# 1 bundleName
$app = Read-Json5 (Join-Path $Root 'AppScope\app.json5')
$bundle = if ($app) { $app.app.bundleName } else { '' }
Add-Check ($(if ($bundle) { 'PASS' } else { 'FAIL' })) 'bundleName 存在' $(if ($bundle) { $bundle } else { '读不到 AppScope\app.json5' })

$hap = Join-Path $Root 'entry\build\default\outputs\default\entry-default-unsigned.hap'
if (Test-Path $hap) {
  $m = $null
  try { $m = (Get-HapEntry $hap 'module.json') | ConvertFrom-Json } catch { }
  if ($m) {
    $inHap = $m.app.bundleName
    Add-Check ($(if ($inHap -eq $bundle) { 'PASS' } else { 'FAIL' })) 'HAP 内 bundleName 与 app.json5 一致' $inHap
    $perms = ($m.module.requestPermissions | ForEach-Object { $_.name -replace 'ohos.permission.', '' }) -join ', '
    Add-Check 'PASS' 'HAP 内权限清单' $perms
    $types = ($m.module.deviceTypes -join ',')
    Add-Check ($(if ($types -match 'phone') { 'WARN' } else { 'PASS' })) 'deviceTypes 不含 phone' $types '00303060'
    $mode = if ("$($m.app.buildMode)" -eq 'release') { 'release' } else { 'debug' }
    Add-Check 'INFO' '产物构建模式' $mode
  } else {
    Add-Check 'FAIL' 'HAP module.json 解析' '读不出 module.json'
  }
} else {
  Add-Check 'WARN' 'HAP 产物' '未找到未签名 HAP，先 build.sh / build.ps1'
}

# 2 签名脚本 bundle 名
$signsh = @((Join-Path $Root 'tools\sign\sign.ps1'), (Join-Path $Root 'tools\sign\sign.sh'),
             (Join-Path $PSScriptRoot 'sign.ps1')) | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($signsh) {
  $t = Get-Content $signsh -Raw
  $mm = [regex]::Match($t, "bundle-name'\]\s*=\s*'([^']+)'")
  $hard = if ($mm.Success) { $mm.Groups[1].Value } else { '' }
  Add-Check ($(if ($hard -eq $bundle) { 'PASS' } else { 'FAIL' })) '签名脚本 bundle 名与 app.json5 一致' $hard
} else {
  Add-Check 'WARN' '签名脚本' '未找到 sign.ps1 / sign.sh'
}

# 3 版本号字符串
$bp = Read-Json5 (Join-Path $Root 'build-profile.json5')
$ver = if ($bp) { $bp.app.products[0].compileSdkVersion } else { $null }
$isStr = $ver -is [string]
Add-Check ($(if ($isStr) { 'PASS' } else { 'FAIL' })) 'compileSdkVersion 是字符串' "$ver" '00306042'

# 4 SDK 目录名
$sdk = Join-Path $Root '.toolchain\sdk'
if (Test-Path $sdk) {
  $names = (Get-ChildItem $sdk -Directory | Select-Object -ExpandProperty Name) -join ','
  Add-Check ($(if ($names -match '26\.0\.0') { 'PASS' } else { 'FAIL' })) 'SDK 目录名为 26.0.0' $names '00308018'
} else {
  Add-Check 'FAIL' 'SDK 目录存在' $sdk '00303208'
}

# 5 路径 ASCII
$ascii = ($Root.ToCharArray() | Where-Object { [int]$_ -gt 127 }).Count -eq 0
Add-Check ($(if ($ascii) { 'PASS' } else { 'FAIL' })) '工程路径纯 ASCII' $(if ($ascii) { 'OK' } else { $Root }) '00306003'

# 6 HAR apiType
$lb = Read-Json5 (Join-Path $Root 'libcommon\build-profile.json5')
$at = if ($lb) { $lb.apiType } else { $null }
Add-Check ($(if ($at -in @('faMode', 'stageMode')) { 'PASS' } else { 'FAIL' })) 'HAR apiType 只用 faMode/stageMode' "$at" '00303038'

# 7 证书有效期（用 .NET 解析 X509，不依赖 openssl）
$pem = Join-Path $Root '.toolchain\sdk\26.0.0\toolchains\lib\OpenHarmonyProfileRelease.pem'
if (Test-Path $pem) {
  try {
    $cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($pem)
    $days = [int](($cert.NotAfter.ToUniversalTime() - [DateTime]::UtcNow).TotalDays)
    Add-Check ($(if ($days -gt 30) { 'PASS' } else { 'WARN' })) '签名证书剩余天数' "$days 天（至 $($cert.NotAfter.ToString('yyyy-MM-dd'))）" '11013004'
  } catch {
    Add-Check 'WARN' '签名证书解析' $_.Exception.Message
  }
} else {
  Add-Check 'WARN' '签名证书' '找不到 profile 证书'
}

# 8 权限声明 vs 代码调用
$etsDir = Join-Path $Root 'libcommon\src\main\ets'
$code = ''
if (Test-Path $etsDir) {
  $code = (Get-ChildItem $etsDir -Recurse -Filter *.ets | Get-Content -Raw) -join "`n"
}
foreach ($pair in @(@('PUBLISH_AGENT_REMINDER', 'publishReminder'), @('KEEP_BACKGROUND_RUNNING', 'startBackgroundRunning'))) {
  Add-Check ($(if ($code -match $pair[1]) { 'PASS' } else { 'WARN' })) "权限 $($pair[0]) 有对应调用" $pair[1]
}

# 9 设备
$hdc = Join-Path $Root '.toolchain\sdk\26.0.0\toolchains\hdc.exe'
if (-not (Test-Path $hdc)) { $hdc = Join-Path $Root '.toolchain\sdk\26.0.0\toolchains\hdc' }
if (Test-Path $hdc) {
  $out = (& $hdc list targets 2>$null | Out-String)
  $targets = ($out -split "`r?`n" | Where-Object { $_.Trim() -and $_ -notmatch '\[Empty\]' }) -join ','
  Add-Check ($(if ($targets) { 'PASS' } else { 'WARN' })) 'hdc 可见设备' $(if ($targets) { $targets } else { '未连接设备（安装前需插设备并开调试）' })
} else {
  Add-Check 'WARN' 'hdc' 'SDK 里没有 hdc.exe，先装 DevEco 或解出 toolchains'
}

Write-Output "工程：$Root`n"
$script:rows | Format-Table -AutoSize Level, Name, Detail, Code
$fails = @($script:rows | Where-Object { $_.Level -eq 'FAIL' }).Count
$pass = @($script:rows | Where-Object { $_.Level -eq 'PASS' }).Count
$warn = @($script:rows | Where-Object { $_.Level -eq 'WARN' }).Count
Write-Output "合计 $($script:rows.Count) 项：PASS $pass · WARN $warn · FAIL $fails"
if ($fails -gt 0) { exit 1 }
