# تشغيل NetworkGuard AI محلياً بدون Docker
# Usage: .\start-local.ps1

$Root = $PSScriptRoot
$Backend = Join-Path $Root "backend"
$Frontend = Join-Path $Root "frontend"

if (-not (Test-Path (Join-Path $Backend ".env"))) {
    Copy-Item (Join-Path $Backend ".env.example") (Join-Path $Backend ".env")
    (Get-Content (Join-Path $Backend ".env")) -replace "NETWORKGUARD_COOKIE_SECURE=true", "NETWORKGUARD_COOKIE_SECURE=false" | Set-Content (Join-Path $Backend ".env")
}

if (-not (Test-Path (Join-Path $Frontend ".env"))) {
    Copy-Item (Join-Path $Frontend ".env.example") (Join-Path $Frontend ".env")
}

Write-Host ""
Write-Host "=== NetworkGuard AI - Local Mode (no Docker) ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "Opening 2 terminals:" -ForegroundColor Yellow
Write-Host "  1) Backend  -> http://127.0.0.1:8000"
Write-Host "  2) Frontend -> http://localhost:3000"
Write-Host ""

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Backend'; .\venv\Scripts\uvicorn.exe main:app --reload --host 127.0.0.1 --port 8000"
Start-Sleep -Seconds 2
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Frontend'; npm start"

Write-Host "Done. Wait ~30 seconds then open http://localhost:3000" -ForegroundColor Green
Write-Host "Login: manager@pme-alger.dz / pme123" -ForegroundColor Green
