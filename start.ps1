# Smart Vision AI - PowerShell Launch Script
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "       SMART VISION AI - REAL-TIME VISION PLATFORM      " -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""

# Check Python
$pythonVersion = python --version 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Python is not installed or not in PATH." -ForegroundColor Red
    exit 1
}
Write-Host "[OK] $pythonVersion detected." -ForegroundColor Green

# Check Frontend Dist
if (Test-Path "frontend/dist/index.html") {
    Write-Host "[OK] Production SPA bundle located in frontend/dist/" -ForegroundColor Green
} else {
    Write-Host "[WARN] frontend/dist/ missing. Compiling frontend bundle..." -ForegroundColor Yellow
    Set-Location frontend
    & cmd.exe /c "npm.cmd run build"
    Set-Location ..
}

Write-Host ""
Write-Host "[LAUNCH] Starting Uvicorn server on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process "http://127.0.0.1:8000"
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
