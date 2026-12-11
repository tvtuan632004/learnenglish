$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$env:UV_CACHE_DIR = Join-Path $root '.uv-cache'
$run = Join-Path $root 'backend\runtime'
New-Item -ItemType Directory -Force -Path $run | Out-Null
$busy = @(Get-NetTCPConnection -LocalPort 8000, 5173 -State Listen -ErrorAction SilentlyContinue)
if ($busy.Count -gt 0) { throw "Port $(($busy.LocalPort | Sort-Object -Unique) -join ' and ') is already in use. If English Workspace is running, run scripts/stop.ps1 first." }
Push-Location $root
try {
  Push-Location (Join-Path $root 'backend')
  try {
    uv run python -m app.storage_cli migrate
    if ($LASTEXITCODE -ne 0) { throw 'Database is unavailable, still in use by a running server, or the safety backup failed; server was not started. Run scripts/stop.ps1, then try again.' }
    # Idempotent: adds the approved demo lessons once; later runs report them unchanged.
    uv run python -m app.content_cli import-demo | Out-Null
    if ($LASTEXITCODE -ne 0) { Write-Warning 'Demo lessons were not imported; Grammar may be empty. See the error above.' }
  } finally {
    Pop-Location
  }
  $api = Start-Process -FilePath (Get-Command uv).Source -ArgumentList @('run','--project','backend','uvicorn','app.main:app','--app-dir','backend','--host','127.0.0.1','--port','8000') -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $run 'api.out.log') -RedirectStandardError (Join-Path $run 'api.err.log') -PassThru
  $web = Start-Process -FilePath (Get-Command npm.cmd).Source -ArgumentList @('--prefix','frontend','run','dev','--','--host','127.0.0.1') -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $run 'web.out.log') -RedirectStandardError (Join-Path $run 'web.err.log') -PassThru
  Write-Host "API PID: $($api.Id)  http://127.0.0.1:8000/api/health"
  Write-Host "Web PID: $($web.Id)  http://127.0.0.1:5173"
  Write-Host "Logs: $run"
} finally {
  Pop-Location
}
