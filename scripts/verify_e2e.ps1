$ErrorActionPreference = "Stop"

$Root = "C:\New folder\Projects\CITYOS"
$BackendDir = Join-Path $Root "backend"
$FrontendDir = Join-Path $Root "frontend"
$PythonExe = Join-Path $BackendDir ".venv\Scripts\python.exe"
$ViteJs = Join-Path $FrontendDir "node_modules\vite\bin\vite.js"
$VerifyDb = Join-Path $BackendDir "cityos_verify.db"
$BackendLog = Join-Path $Root "verify_backend.log"
$BackendErr = Join-Path $Root "verify_backend.err.log"
$BackendRestartLog = Join-Path $Root "verify_backend_restart.log"
$BackendRestartErr = Join-Path $Root "verify_backend_restart.err.log"
$FrontendLog = Join-Path $Root "verify_frontend.log"
$FrontendErr = Join-Path $Root "verify_frontend.err.log"

Remove-Item $VerifyDb, "$VerifyDb-wal", "$VerifyDb-shm", $BackendLog, $BackendErr, $BackendRestartLog, $BackendRestartErr, $FrontendLog, $FrontendErr -ErrorAction SilentlyContinue

$env:DATABASE_URL = "sqlite:///./cityos_verify.db"
$backendProc = $null
$frontendProc = $null

try {
  Write-Host "1. Starting FastAPI backend on 127.0.0.1:8088..."
  $backendProc = Start-Process -FilePath $PythonExe `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8088" `
    -WorkingDirectory $BackendDir `
    -RedirectStandardOutput $BackendLog `
    -RedirectStandardError $BackendErr `
    -PassThru -NoNewWindow

  $healthy = $false
  for ($i = 0; $i -lt 60; $i++) {
    try {
      $r = Invoke-RestMethod -Uri "http://127.0.0.1:8088/api/health" -TimeoutSec 2
      if ($r.status -eq "ok") { $healthy = $true; break }
    } catch {}
    Start-Sleep -Milliseconds 500
  }
  if (-not $healthy) { throw "Backend failed to become healthy" }
  Write-Host "   Backend healthy."

  Write-Host "2. Starting Vite preview server on 127.0.0.1:5195..."
  $frontendProc = Start-Process -FilePath "node.exe" `
    -ArgumentList "node_modules\vite\bin\vite.js", "preview", "--host", "127.0.0.1", "--port", "5195" `
    -WorkingDirectory $FrontendDir `
    -RedirectStandardOutput $FrontendLog `
    -RedirectStandardError $FrontendErr `
    -PassThru -NoNewWindow

  $feReady = $false
  for ($i = 0; $i -lt 60; $i++) {
    try {
      $resp = Invoke-WebRequest -Uri "http://127.0.0.1:5195" -UseBasicParsing -TimeoutSec 2
      if ($resp.StatusCode -eq 200) { $feReady = $true; break }
    } catch {}
    Start-Sleep -Milliseconds 500
  }
  if (-not $feReady) { throw "Frontend failed to serve HTTP 200" }
  Write-Host "   Frontend serving HTTP 200."

  Write-Host "3. Running Playwright E2E browser verification..."
  Push-Location $FrontendDir
  & npx playwright test
  $pwExit = $LASTEXITCODE
  Pop-Location
  if ($pwExit -ne 0) { throw "Playwright E2E tests failed with exit code $pwExit" }
  Write-Host "   Playwright E2E tests passed with 0 console/page errors."

  Write-Host "4. Restarting backend to verify SQLite persistence across process restart..."
  Stop-Process -Id $backendProc.Id -Force
  Start-Sleep -Seconds 1
  $backendProc = Start-Process -FilePath $PythonExe `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8088" `
    -WorkingDirectory $BackendDir `
    -RedirectStandardOutput $BackendRestartLog `
    -RedirectStandardError $BackendRestartErr `
    -PassThru -NoNewWindow

  $healthy2 = $false
  for ($i = 0; $i -lt 60; $i++) {
    try {
      $r2 = Invoke-RestMethod -Uri "http://127.0.0.1:8088/api/health" -TimeoutSec 2
      if ($r2.status -eq "ok") { $healthy2 = $true; break }
    } catch {}
    Start-Sleep -Milliseconds 500
  }
  if (-not $healthy2) { throw "Backend failed to restart cleanly" }

  $incidents = Invoke-RestMethod -Uri "http://127.0.0.1:8088/api/incidents"
  $simState = Invoke-RestMethod -Uri "http://127.0.0.1:8088/api/simulation/state"
  $scenarios = Invoke-RestMethod -Uri "http://127.0.0.1:8088/api/scenarios"

  $persistedInc = $incidents | Where-Object { $_.description -like "*E2E verified pipeline rupture on P04*" }
  if (-not $persistedInc) { throw "Incident did not persist across backend restart!" }
  if ($simState.roads_status.R23.status -ne "closed") { throw "Road closure R23 did not persist across backend restart!" }
  if ($scenarios.Count -lt 5) { throw "Scenarios did not persist across backend restart!" }

  Write-Host "   RESTART PERSISTENCE VERIFIED: Incident $($persistedInc.id), Road R23=closed, $($scenarios.Count) scenarios intact."
  $r23Comp = Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8088/api/city/roads/R23/closure-comparison?steps=24"
  $scenComp = Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8088/api/scenarios/compare" -ContentType "application/json" -Body '{"baseline_scenario_id":"SCEN-A","target_scenario_id":"SCEN-B"}'
  Write-Host "   R23 CLOSURE METRICS: Congestion $($r23Comp.before_metrics.congestion_index)->$($r23Comp.after_metrics.congestion_index) (delta $($r23Comp.deltas.congestion_delta)), TravelTime $($r23Comp.before_metrics.average_travel_time_s)s->$($r23Comp.after_metrics.average_travel_time_s)s, ReroutedRoutes=$($r23Comp.changed_routes.Count)"
  $congRow = $scenComp.comparisons | Where-Object { $_.metric -eq "congestion_index" }
  $ttRow = $scenComp.comparisons | Where-Object { $_.metric -eq "average_travel_time_s" }
  Write-Host "   SCENARIO A vs B: Congestion $($congRow.baseline)->$($congRow.target) ($($congRow.pct_change)%), TravelTime $($ttRow.baseline)s->$($ttRow.target)s ($($ttRow.pct_change)%)"
  Write-Host "5. Checking backend error logs..."
  foreach ($logPath in @($BackendErr, $BackendRestartErr)) {
    if (Test-Path $logPath) {
      $errContent = Get-Content $logPath -Raw
      if ($errContent -match "Traceback") { throw "Unhandled Python Traceback detected in $logPath!`n$errContent" }
    }
  }
  Write-Host "ALL END-TO-END CHECKS PASSED!"
}
finally {
  if ($frontendProc -and -not $frontendProc.HasExited) { Stop-Process -Id $frontendProc.Id -Force -ErrorAction SilentlyContinue }
  if ($backendProc -and -not $backendProc.HasExited) { Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 400
  Remove-Item $VerifyDb, "$VerifyDb-wal", "$VerifyDb-shm", $BackendLog, $BackendErr, $BackendRestartLog, $BackendRestartErr, $FrontendLog, $FrontendErr -ErrorAction SilentlyContinue
}
