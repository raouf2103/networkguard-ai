# Build NetworkGuard Agent as Windows EXE (PyInstaller)
# Usage: cd backend && .\scripts\build_agent_exe.ps1

$ErrorActionPreference = "Stop"
$BackendRoot = Split-Path -Parent $PSScriptRoot
Set-Location $BackendRoot

if (-not (Test-Path ".\venv\Scripts\python.exe")) {
    Write-Host "Creating virtual environment..."
    python -m venv venv
}

Write-Host "Installing dependencies..."
.\venv\Scripts\pip.exe install -r requirements.txt pyinstaller

Write-Host "Building NetworkGuardAgent.exe..."
.\venv\Scripts\pyinstaller.exe `
    --noconfirm `
    --onefile `
    --name NetworkGuardAgent `
    --console `
    --hidden-import=psutil `
    --hidden-import=requests `
    --hidden-import=cryptography `
    --hidden-import=argon2 `
    agent.py

Write-Host ""
Write-Host "Done! EXE location:"
Write-Host "  $BackendRoot\dist\NetworkGuardAgent.exe"
Write-Host ""
Write-Host "First run: set enrollment token or use dashboard token at prompt."
