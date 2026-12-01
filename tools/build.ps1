<#
  Windows 一键构建：查工具链 → hvigorw 编 → 产物清单 → 自检
  用法：powershell -File tools\build.ps1 -Mode debug -Root D:\harmony\hvigor-project
#>
param(
  [ValidateSet('debug', 'release')][string]$Mode = 'debug',
  [string]$Root = '',
  [switch]$SkipChecks
)
$ErrorActionPreference = 'Continue'
if (-not $Root) { $Root = Join-Path $PSScriptRoot '..\hvigor-project' }

$need = @(
  @{ Path = Join-Path $Root '.toolchain';        Name = '.toolchain 工具链目录';  Fix = '先跑一遍 fetch-toolchain（Linux）或把 HarmonyOS 命令行工具解到 .toolchain' },
  @{ Path = Join-Path $Root '.toolchain\tool\node.exe'; Name = 'Windows 版 node.exe'; Fix = 'Windows 工具链要 node.exe（Linux 的 node 是 ELF，不能跑）：装 DevEco Studio 或下载 nodejs 的 win-x64 zip 解到 .toolchain\tool' },
  @{ Path = Join-Path $Root '.toolchain\sdk\26.0.0';    Name = 'SDK 26.0.0';        Fix = '从 repo.huaweicloud.com/openharmony/os/7.0-Release 取 windows 侧 SDK，目录必须叫 26.0.0' },
  @{ Path = Join-Path $Root '.toolchain\hvigor\bin\hvigorw.bat'; Name = 'hvigorw.bat'; Fix = 'hvigor 命令行工具里的 bin\hvigorw.bat' }
)
$missing = @()
foreach ($n in $need) { if (-not (Test-Path $n.Path)) { $missing += $n } }
if ($missing.Count -gt 0) {
  Write-Output "缺 $($missing.Count) 项，不能编："
  foreach ($m in $missing) { Write-Output ("  - {0}`n    怎么办：{1}" -f $m.Name, $m.Fix) }
  exit 3
}

$env:OHOS_BASE_SDK_HOME = Join-Path $Root '.toolchain\sdk'
$env:DEVECO_SDK_HOME = Join-Path $Root '.toolchain\sdk'
$env:PATH = (Join-Path $Root '.toolchain\tool') + ';' + (Join-Path $Root '.toolchain\hvigor\bin') + ';' + $env:PATH

Write-Output "1/3 编译（$Mode）"
$sw = [Diagnostics.Stopwatch]::StartNew()
& (Join-Path $Root '.toolchain\hvigor\bin\hvigorw.bat') --mode module -p product=default -p buildMode=$Mode assembleHap --no-daemon
$code = $LASTEXITCODE
$sw.Stop()
Write-Output "退出码 $code，耗时 $([math]::Round($sw.Elapsed.TotalSeconds,1)) 秒"
if ($code -ne 0) { exit $code }

$outDir = Join-Path $Root 'entry\build\default\outputs\default'
Write-Output '2/3 产物清单'
& (Join-Path $PSScriptRoot 'manifest.ps1') -Src $outDir -Out $outDir

if (-not $SkipChecks) {
  Write-Output '3/3 自检'
  & (Join-Path $PSScriptRoot 'preflight.ps1') -Root $Root
}
Write-Output '接下来：签名（hap-sign-tool 需 JDK 的 java/keytool）、install.ps1 装机'
