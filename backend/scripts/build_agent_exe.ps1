
# NetworkGuard AI Agent Build Script for Windows
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  NETWORKGUARD AI - AGENT BUILDER" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if Python is installed
$pythonCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $pythonCmd) {
    Write-Host "❌ Python not found! Please install Python 3.9+" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Python found at $($pythonCmd.Source)" -ForegroundColor Green

# Create a temp directory for build
$buildDir = "agent_build"
if (-not (Test-Path $buildDir)) {
    New-Item -ItemType Directory -Path $buildDir -Force | Out-Null
}

Set-Location $buildDir

# Copy files
Copy-Item ..\standalone_agent.py -Destination .
Copy-Item ..\agent_requirements.txt -Destination .

# Install dependencies
Write-Host "`n📦 Installing dependencies..." -ForegroundColor Yellow
python -m pip install -r agent_requirements.txt

# Build with PyInstaller
Write-Host "`n🔨 Building agent..." -ForegroundColor Yellow
python -m PyInstaller --onefile --name="NetworkGuard-Agent" --console standalone_agent.py

# Check output
if (Test-Path "dist\NetworkGuard-Agent.exe") {
    Write-Host "`n✅ BUILD SUCCESSFUL!" -ForegroundColor Green
    Write-Host "📦 Executable: $(Resolve-Path "dist\NetworkGuard-Agent.exe")" -ForegroundColor Green
    Write-Host ""
    Write-Host "Copy the executable to your target Windows machines and run as Administrator!" -ForegroundColor Cyan
} else {
    Write-Host "`n❌ Build failed!" -ForegroundColor Red
    exit 1
}

Set-Location ..
Write-Host "Done!" -ForegroundColor Green
