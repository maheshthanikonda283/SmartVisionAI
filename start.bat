@echo off
title Smart Vision AI - Real-Time Vision & Monitoring Platform
color 0b
echo ========================================================
echo        SMART VISION AI - REAL-TIME VISION PLATFORM       
echo ========================================================
echo.
echo [1/3] Verifying Python runtime...
python --version
if errorlevel 1 (
    echo [ERROR] Python is not installed or not available in PATH.
    pause
    exit /b 1
)

echo.
echo [2/3] Checking Frontend Distribution...
if exist "frontend\dist\index.html" (
    echo [OK] Production SPA bundle found in frontend\dist\
) else (
    echo [WARN] frontend\dist\ not found. Attempting build...
    cd frontend && call npm.cmd run build && cd ..
)

echo.
echo [3/3] Launching FastAPI backend server at http://127.0.0.1:8000 ...
echo System will open in your default browser.
echo Press Ctrl+C in this console to stop the platform.
echo.

start http://127.0.0.1:8000
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000

pause
