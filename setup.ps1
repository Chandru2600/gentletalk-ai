# GentleTalk Windows Setup Script
# Run from the gentletalk-ai directory: .\setup.ps1

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "`n=== GentleTalk Setup ===" -ForegroundColor DarkGreen

# 1. Verify Python
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Error "Python 3.11+ is required but was not found on PATH."
}
Write-Host "[OK] $(python --version)" -ForegroundColor Green

# 2. Verify Node.js / npm
if (-not (Get-Command node -ErrorAction SilentlyContinue) -or -not (Get-Command npm -ErrorAction SilentlyContinue)) {
    Write-Error "Node.js 18+ and npm are required but were not found on PATH."
}
Write-Host "[OK] Node $(node -v) / npm $(npm -v)" -ForegroundColor Green

# 3. Backend virtual environment & dependencies
$BackendDir = Join-Path $Root "backend"
$VenvDir = Join-Path $BackendDir ".venv"
if (-not (Test-Path $VenvDir)) {
    Write-Host "`nCreating Python virtual environment..."
    python -m venv $VenvDir
}
Write-Host "Installing backend dependencies..."
& "$VenvDir\Scripts\python.exe" -m pip install --upgrade pip --quiet
& "$VenvDir\Scripts\python.exe" -m pip install -r (Join-Path $BackendDir "requirements.txt") --quiet

# 4. Create backend .env from template if missing
$EnvFile = Join-Path $BackendDir ".env"
$EnvExample = Join-Path $BackendDir ".env.example"
if (-not (Test-Path $EnvFile)) {
    Copy-Item $EnvExample $EnvFile
    Write-Host "[INFO] Created backend\.env from .env.example." -ForegroundColor Yellow
    Write-Host "       Add your GEMINI_API_KEY in backend\.env for Live AI Mode," -ForegroundColor Yellow
    Write-Host "       or leave it empty to explore Local Demo Mode." -ForegroundColor Yellow
} else {
    Write-Host "[OK] backend\.env already exists." -ForegroundColor Green
}

# 5. Frontend dependencies
Write-Host "`nInstalling frontend dependencies..."
Push-Location (Join-Path $Root "frontend")
npm install --no-audit --no-fund
Pop-Location

Write-Host "`nSetup complete! Run .\start.ps1 to launch GentleTalk.`n" -ForegroundColor DarkGreen
