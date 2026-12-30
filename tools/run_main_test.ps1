# Phase 0.2 实测驱动：后台发起 engines.run_file main.js，同时抓拍授权弹窗画面
$ErrorActionPreference = 'Stop'
$adb = 'C:\Program Files\Netease\MuMu\nx_main\adb.exe'
$ev  = 'D:\botjs\rhino\evidence'
New-Item -ItemType Directory -Force $ev | Out-Null

$job = Start-Job -ArgumentList 'D:\botjs\verify\mcp.ps1', $ev -ScriptBlock {
    param($mcpPath, $evDir)
    . $mcpPath
    $sid = Mcp-Init -ClientName 'probe'
    $r = Mcp-Tool -Session $sid -Name 'engines' -Arguments @{ op = 'run_file'; path = 'main.js'; timeoutMs = 40000 } -TimeoutSec 70
    $raw = ($r.result.content | ForEach-Object { $_.text }) -join "`n"
    Set-Content -Path (Join-Path $evDir 'engines_run_main.raw.json') -Value $raw -Encoding UTF8
    return $raw
}

# 等待期间用 adb（root 屏幕采集，不触碰 MediaProjection）抓拍屏幕
$shots = @( @{ ms = 1800; name = 'run1_during_1800ms.png' }, @{ ms = 1200; name = 'run1_during_3000ms.png' }, @{ ms = 1500; name = 'run1_during_4500ms.png' } )
foreach ($s in $shots) {
    Start-Sleep -Milliseconds $s.ms
    & $adb -s 127.0.0.1:16384 exec-out screencap -p > (Join-Path $ev $s.name)
}

$done = Wait-Job $job -Timeout 75
if (-not $done) { Stop-Job $job; Write-Host 'JOB TIMEOUT' }
$out = Receive-Job $job
Remove-Job $job -Force
Write-Host '=== JOB OUTPUT ==='
Write-Host $out

Start-Sleep -Milliseconds 500
& $adb -s 127.0.0.1:16384 exec-out screencap -p > (Join-Path $ev 'run1_after.png')
Write-Host '=== AFTER SCREENSHOT SAVED ==='