$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$env:UV_CACHE_DIR = Join-Path $root '.uv-cache'
$run = Join-Path $root 'backend\runtime'
New-Item -ItemType Directory -Force -Path $run | Out-Null
Push-Location $root
try {
  Push-Location (Join-Path $root 'backend')
  try {
    $database = & '.\.venv\Scripts\python.exe' -c 'from app.config import get_settings; print(get_settings().resolved_database_path())'
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $database -PathType Leaf)) {
      throw 'Configured database is missing. Restore it or run setup only for a new installation.'
    }
  } finally {
    Pop-Location
  }
  uv run --project backend alembic -c backend/alembic.ini upgrade head
  if ($LASTEXITCODE -ne 0) { throw 'Database migration failed.' }
  $api = Start-Process -FilePath (Get-Command uv).Source -ArgumentList @('run','--project','backend','uvicorn','app.main:app','--app-dir','backend','--host','127.0.0.1','--port','8000') -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $run 'api.out.log') -RedirectStandardError (Join-Path $run 'api.err.log') -PassThru
  $web = Start-Process -FilePath (Get-Command npm.cmd).Source -ArgumentList @('--prefix','frontend','run','dev','--','--host','127.0.0.1') -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $run 'web.out.log') -RedirectStandardError (Join-Path $run 'web.err.log') -PassThru
  Write-Host "API PID: $($api.Id)  http://127.0.0.1:8000/api/health"
  Write-Host "Web PID: $($web.Id)  http://127.0.0.1:5173"
  Write-Host "Logs: $run"
} finally {
  Pop-Location
}
