# Stops the local API (port 8000) and web (port 5173) servers started by start.ps1.
# The PIDs start.ps1 prints belong to the uv/npm launchers; the servers are their children.
$listeners = Get-NetTCPConnection -LocalPort 8000, 5173 -State Listen -ErrorAction SilentlyContinue
$stopped = 0
foreach ($id in ($listeners.OwningProcess | Sort-Object -Unique)) {
  $process = Get-Process -Id $id -ErrorAction SilentlyContinue
  if ($process -and $process.ProcessName -in @('python', 'node')) {
    Stop-Process -Id $id -Force
    $stopped++
  }
}
Write-Host "Stopped $stopped English Workspace server process(es)."
