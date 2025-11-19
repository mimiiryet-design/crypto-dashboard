@echo off
REM ============================================================================
REM 🚀 OPTIMIZED BOT STARTUP SCRIPT (Batch Version)
REM With Full Resource Allocation Implementation
REM ============================================================================
REM This script starts the Puppeteer bot backend with maximum resource allocation
REM Features:
REM   - 12GB heap memory allocation (Level 1)
REM   - 20+ Chrome performance flags (Level 2)
REM   - Manual garbage collection (Level 4)
REM   - Real-time memory monitoring
REM   - Resource statistics API endpoints
REM ============================================================================

setlocal enabledelayedexpansion

echo.
echo ╔════════════════════════════════════════════════════════╗
echo ║        🚀 PUPPETEER BOT - OPTIMIZED STARTUP 🚀         ║
echo ║     Resource Allocation Implementation Complete        ║
echo ╚════════════════════════════════════════════════════════╝
echo.

REM Default to balanced mode
set MODE=balanced
if not "%~1"=="" set MODE=%~1

REM Set heap size based on mode
if /i "%MODE%"=="aggressive" (
    set HEAP_SIZE=12288
    set DESC=12GB (Maximum Performance)
) else if /i "%MODE%"=="stable" (
    set HEAP_SIZE=8192
    set DESC=8GB (Conservative)
) else (
    set HEAP_SIZE=12288
    set DESC=12GB (Recommended)
)

echo [SUCCESS] Mode: %MODE% - Heap: %DESC%
echo.
echo 📋 Configuration:
echo   Heap Size:           %HEAP_SIZE%MB
echo   Semi-space Size:     3072MB
echo   Initial Heap:        6144MB
echo   GC Interval:         5000ms
echo   Memory Monitoring:   Enabled
echo   Chrome Optimized:    Enabled (20+ flags)
echo.

REM Check if backend directory exists
cd /d "%~dp0backend" || (
    echo [ERROR] Backend directory not found
    exit /b 1
)

REM Check if package.json exists
if not exist "package.json" (
    echo [ERROR] package.json not found
    exit /b 1
)

REM Check if node_modules exists and install if needed
if not exist "node_modules" (
    echo [WARNING] Dependencies not installed. Running npm install...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed
        exit /b 1
    )
)

echo.
echo 🚀 STARTING BOT...
echo.
echo 📝 Executing:
echo   node --max-old-space-size=%HEAP_SIZE% --max-semi-space-size=3072 --initial-heap-size=6144 --expose-gc --gc-interval=5000 server.js
echo.

REM Run the server with resource allocation flags
node --max-old-space-size=%HEAP_SIZE% --max-semi-space-size=3072 --initial-heap-size=6144 --expose-gc --gc-interval=5000 server.js

if errorlevel 1 (
    echo [ERROR] Bot startup failed
    exit /b 1
)

endlocal