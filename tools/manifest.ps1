<#
  产物清单（Windows 版）：字节数 + sha256 + 构建模式 + 版本
  用法：powershell -File tools\manifest.ps1 -Src D:\out -Out D:\out
#>
param(
  [string]$Src = '',
  [string]$Out = $null
)
$ErrorActionPreference = 'Stop'
if (-not $Src) { $Src = Join-Path $PSScriptRoot '..\project\artifact' }
if (-not $Out) { $Out = $Src }
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Get-HapMeta([string]$Path) {
  $zip = [System.IO.Compression.ZipFile]::OpenRead($Path)
  try {
    $e = $zip.Entries | Where-Object { $_.FullName -eq 'module.json' } | Select-Object -First 1
    if (-not $e) { return @{} }
    $sr = New-Object System.IO.StreamReader($e.Open())
    $json = $sr.ReadToEnd(); $sr.Dispose()
    $app = ($json | ConvertFrom-Json).app
    return @{ bundleName = $app.bundleName; versionName = $app.versionName; versionCode = $app.versionCode
              buildMode = $app.buildMode; compileSdk = $app.compileSdkVersion }
  } finally { $zip.Dispose() }
}

$files = Get-ChildItem $Src -File | Where-Object { $_.Extension -in @('.hap', '.har') } | Sort-Object Name
$items = @()
foreach ($f in $files) {
  $rec = [ordered]@{ file = $f.Name; bytes = $f.Length; sha256 = (Get-FileHash $f.FullName -Algorithm SHA256).Hash.ToLower() }
  if ($f.Extension -eq '.hap') { $rec += Get-HapMeta $f.FullName; $rec.signed = $f.Name -match 'signed' }
  $items += [pscustomobject]$rec
}

$doc = [ordered]@{ generatedAt = (Get-Date).ToString('o'); artifacts = $items }
New-Item -ItemType Directory -Force -Path $Out | Out-Null
$doc | ConvertTo-Json -Depth 6 | Set-Content -Path (Join-Path $Out 'MANIFEST.json') -Encoding UTF8

$md = @('# 产物清单', '', "生成时间：$($doc.generatedAt)", '',
        '| 文件 | 字节 | 模式 | 版本 | sha256（前 16 位） |', '|---|---:|---|---|---|')
foreach ($r in $items) {
  $md += "| ``$($r.file)`` | $('{0:N0}' -f $r.bytes) | $($r.buildMode) | $($r.versionName)($($r.versionCode)) | ``$($r.sha256.Substring(0,16))`` |"
}
$md -join "`n" | Set-Content -Path (Join-Path $Out 'MANIFEST.md') -Encoding UTF8

$items | Format-Table -AutoSize file, bytes, buildMode, sha256
Write-Output "$($items.Count) 个产物 → $Out\MANIFEST.json, MANIFEST.md"
