param(
  [int]$Port = 3000
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$nextBin = Join-Path $projectRoot "node_modules\next\dist\bin\next"
$logRoot = Join-Path $projectRoot ".hebbian-watchdog"
$watchdogLog = Join-Path $logRoot "watchdog.log"
$serverOutLog = Join-Path $logRoot "server-out.log"
$serverErrorLog = Join-Path $logRoot "server-error.log"

New-Item -ItemType Directory -Force -Path $logRoot | Out-Null

function Write-WatchdogLog {
  param([string]$Message)

  $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  Add-Content -LiteralPath $watchdogLog -Value "[$timestamp] $Message"
}

function Test-HebbianDashboard {
  try {
    $response = Invoke-WebRequest `
      -Uri "http://127.0.0.1:$Port/teacher/dashboard" `
      -UseBasicParsing `
      -TimeoutSec 5
    return $response.StatusCode -eq 200
  } catch {
    return $false
  }
}

if (-not (Test-Path -LiteralPath $nextBin)) {
  Write-WatchdogLog "Next.js executable is missing. Run npm install in $projectRoot."
  exit 1
}

$nodeExe = (Get-Command node.exe -ErrorAction Stop).Source
Set-Location -LiteralPath $projectRoot
Write-WatchdogLog "Watchdog started for port $Port."

while ($true) {
  $listener = Get-NetTCPConnection `
    -State Listen `
    -LocalPort $Port `
    -ErrorAction SilentlyContinue | Select-Object -First 1

  if ($listener) {
    if (Test-HebbianDashboard) {
      Start-Sleep -Seconds 5
      continue
    }

    Write-WatchdogLog "Port $Port is occupied but the dashboard is unhealthy; waiting."
    Start-Sleep -Seconds 5
    continue
  }

  Write-WatchdogLog "Starting Next.js development server."
  $server = Start-Process `
    -FilePath $nodeExe `
    -ArgumentList @($nextBin, "dev", "-p", "$Port") `
    -WorkingDirectory $projectRoot `
    -WindowStyle Hidden `
    -RedirectStandardOutput $serverOutLog `
    -RedirectStandardError $serverErrorLog `
    -PassThru

  $unhealthyChecks = 0

  while (-not $server.HasExited) {
    Start-Sleep -Seconds 5

    if (Test-HebbianDashboard) {
      $unhealthyChecks = 0
      continue
    }

    $unhealthyChecks += 1
    if ($unhealthyChecks -ge 6) {
      Write-WatchdogLog "Server stayed unhealthy for 30 seconds; restarting PID $($server.Id)."
      Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
      break
    }
  }

  if ($server.HasExited) {
    Write-WatchdogLog "Server PID $($server.Id) exited with code $($server.ExitCode)."
  }

  Start-Sleep -Seconds 3
}
