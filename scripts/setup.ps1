param([switch]$NewInstallation)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$env:UV_CACHE_DIR = Join-Path $root '.uv-cache'
$env:npm_config_cache = Join-Path $root '.npm-cache'
Push-Location $root
try {
  uv sync --project backend
  if ($LASTEXITCODE -ne 0) { throw 'Backend dependency setup failed.' }
  npm.cmd --prefix frontend install --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) { throw 'Frontend dependency setup failed.' }
  Push-Location (Join-Path $root 'backend')
  try {
    if ($NewInstallation) {
      uv run python -m app.storage_cli initialize
    } else {
      uv run python -m app.storage_cli migrate
    }
    if ($LASTEXITCODE -ne 0) { throw 'Database initialization or safe migration failed.' }
  } finally {
    Pop-Location
  }
  Write-Host 'Setup complete. Run scripts/start.ps1.'
} finally {
  Pop-Location
}
