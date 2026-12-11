# Stops the English Workspace API (port 8000) and web (port 5173) servers started by start.ps1,
# including their uv/npm launcher process trees. Safe to run repeatedly.
# Processes are matched by this project's paths and launch arguments, never by name alone, so
# other Python/Node programs and the disposable smoke-test servers are left alone.
param([int]$GraceSeconds = 10)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$ports = 8000, 5173
$venv = [regex]::Escape((Join-Path $root 'backend\.venv\'))
$nodeModules = [regex]::Escape((Join-Path $root 'frontend\node_modules\'))

function Test-Server($p) {
  $cmd = [string]$p.CommandLine
  ($cmd -match $venv -and $cmd -match 'uvicorn' -and $cmd -match 'app\.main:app' -and $cmd -match '--port 8000\b') -or
  ($cmd -match "$nodeModules.*vite" -and $cmd -notmatch '--mode smoke')
}

# Launchers that start.ps1 creates above a server: uv run, npm.cmd/npm-cli and the cmd shims.
function Test-Launcher($p) {
  $cmd = [string]$p.CommandLine
  ($p.Name -eq 'uv.exe' -and $cmd -match 'run --project backend uvicorn app\.main:app') -or
  ($p.Name -eq 'node.exe' -and $cmd -match 'npm-cli\.js.*--prefix frontend run dev') -or
  ($p.Name -eq 'cmd.exe' -and ($cmd -match 'npm\.cmd.*--prefix frontend run dev' -or $cmd -match '/c vite\b'))
}

function Get-ServerTrees {
  $all = @(Get-CimInstance Win32_Process)
  $byId = @{}; foreach ($p in $all) { $byId[[int]$p.ProcessId] = $p }
  $trees = @{}
  foreach ($server in ($all | Where-Object { Test-Server $_ })) {
    $top = $server
    while ($true) {
      $parent = $byId[[int]$top.ParentProcessId]
      # A parent must predate its child; otherwise the parent PID was reused by another process.
      if (-not $parent -or $parent.CreationDate -gt $top.CreationDate) { break }
      if (-not ((Test-Server $parent) -or (Test-Launcher $parent))) { break }
      $top = $parent
    }
    $trees[[int]$top.ProcessId] = $top
  }
  foreach ($top in $trees.Values) {
    $members = [System.Collections.Generic.List[object]]::new(); $members.Add($top)
    for ($i = 0; $i -lt $members.Count; $i++) {
      foreach ($child in ($all | Where-Object { $_.ParentProcessId -eq $members[$i].ProcessId -and $_.CreationDate -ge $members[$i].CreationDate })) { $members.Add($child) }
    }
    [pscustomobject]@{ Root = $top; Members = $members.ToArray() }
  }
}

function Test-Alive($ids) { @($ids | Where-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue }).Count -gt 0 }

function Wait-Exit($ids, [int]$seconds) {
  $deadline = (Get-Date).AddSeconds($seconds)
  while ((Test-Alive $ids) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 250 }
  -not (Test-Alive $ids)
}

$trees = @(Get-ServerTrees)
$helper = Join-Path $PSScriptRoot 'console_break.py'
$python = Join-Path $root 'backend\.venv\Scripts\python.exe'
$graceful = 0; $forced = 0
foreach ($tree in $trees) {
  $ids = @($tree.Members | ForEach-Object { [int]$_.ProcessId })
  # Ctrl+Break only when the tree owns its hidden console (start.ps1 launches it in a new one),
  # so an interactive terminal that happens to run the same command is never signalled.
  $ownsConsole = @($tree.Members | Where-Object { $_.Name -eq 'conhost.exe' -and $_.ParentProcessId -eq $tree.Root.ProcessId }).Count -gt 0
  if ($ownsConsole -and (Test-Path $python)) {
    $server = $tree.Members | Where-Object { Test-Server $_ } | Select-Object -Last 1
    $signal = Start-Process -FilePath $python -ArgumentList @("`"$helper`"", $server.ProcessId) -WindowStyle Hidden -PassThru
    [void]$signal.WaitForExit(5000)
  }
  if (Wait-Exit $ids $GraceSeconds) { $graceful++; continue }
  foreach ($id in ($ids | Sort-Object -Descending)) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }
  if (-not (Wait-Exit $ids 5)) { Write-Error "Could not stop process tree $($tree.Root.ProcessId)." }
  $forced++
}

# Report success only when both ports are actually free.
$deadline = (Get-Date).AddSeconds(5)
do {
  $busy = @(Get-NetTCPConnection -LocalPort $ports -State Listen -ErrorAction SilentlyContinue)
  if ($busy.Count -eq 0) { break }
  Start-Sleep -Milliseconds 250
} while ((Get-Date) -lt $deadline)
if ($busy.Count -gt 0) {
  $owners = ($busy | ForEach-Object { $p = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue; "port $($_.LocalPort): $($p.ProcessName) PID $($_.OwningProcess)" }) -join '; '
  Write-Error "Ports are still in use by processes that are not English Workspace servers started by start.ps1 ($owners). Nothing else was stopped."
}
if ($trees.Count -eq 0) { Write-Host 'English Workspace is not running; ports 8000 and 5173 are free.' }
else { Write-Host "Stopped $($trees.Count) English Workspace server tree(s): $graceful graceful, $forced forced. Ports 8000 and 5173 are free." }
