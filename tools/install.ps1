<#
  装机（Windows 版）：查设备 → 装 HAP → 反查 bundle
  用法：pwsh -File tools\install.ps1 -Hap D:\out\app-signed.hap -Root D:\harmony\hvigor-project
#>
param(
  [Parameter(Mandatory = $true)][string]$Hap,
  [string]$Root = ''
)
$ErrorActionPreference = 'Stop'
if (-not $Root) { $Root = Join-Path $PSScriptRoot '..\..\hvigor-project' }
if (-not (Test-Path $Hap)) { Write-Output "找不到 HAP：$Hap"; exit 4 }
$hdc = Join-Path $Root '.toolchain\sdk\26.0.0\toolchains\hdc.exe'
if (-not (Test-Path $hdc)) { Write-Output "找不到 hdc.exe：$hdc"; exit 3 }

Write-Output '1/3 查设备'
$out = (& $hdc list targets | Out-String)
$targets = @($out -split "`r?`n" | Where-Object { $_.Trim() -and $_ -notmatch '\[Empty\]' })
if ($targets.Count -eq 0) {
  Write-Output @'
没有可见设备。需要：
  - USB 连上手机/平板，开发者模式 + USB 调试已开（部分机型还要"允许安装未知应用"）
  - 或在设备上开无线调试后用 hdc tconn <ip>:<port>
检查完再跑一次。
'@
  exit 2
}
$t0 = $targets[0].Trim()
Write-Output "设备：$t0"

Write-Output '2/3 安装（覆盖安装 -r）'
$res = (& $hdc -t $t0 install -r $Hap 2>&1 | Out-String)
Write-Output $res
if ($res -notmatch 'successfully|Success') { Write-Output '安装失败，错误码含义见 lesson-12 的表'; exit 5 }

Write-Output '3/3 反查 bundle'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead((Resolve-Path $Hap).Path)
try {
  $e = $zip.Entries | Where-Object { $_.FullName -eq 'module.json' } | Select-Object -First 1
  $sr = New-Object System.IO.StreamReader($e.Open())
  $json = $sr.ReadToEnd(); $sr.Dispose()
  $bundle = ($json | ConvertFrom-Json).app.bundleName
} finally { $zip.Dispose() }
Write-Output "bundleName=$bundle"
& $hdc -t $t0 shell bm dump -n $bundle | Select-Object -First 5
Write-Output '装完先看 Launcher 有没有图标，再点进去走一遍登录 → 同步 → 踢设备'
