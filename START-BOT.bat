@echo off
REM Crypto Dashboard Quick Start - Batch Version
REM Double-click this file to start the bot

setlocal enabledelayedexpansion

echo.
echo ============================================
echo   CRYPTO DASHBOARD QUICK START
echo ============================================
echo.

REM Check backend dependencies
if not exist "f:\crypto-dashboard\backend\node_modules" (
    echo [*] Installing backend dependencies...
    cd /d "f:\crypto-dashboard\backend"
    call npm install
    if errorlevel 1 (
        echo [ERROR] Failed to install backend dependencies
        pause
        exit /b 1
    )
)

REM Check frontend dependencies
if not exist "f:\crypto-dashboard\node_modules" (
    echo [*] Installing frontend dependencies...
    cd /d "f:\crypto-dashboard"
    call npm install
    if errorlevel 1 (
        echo [ERROR] Failed to install frontend dependencies
        pause
        exit /b 1
    )
)

echo [OK] Dependencies ready
echo.
echo Starting services...
echo.

REM Start backend server
echo [*] Starting Backend Server on port 3001...
start "Crypto Dashboard - Backend Server" cmd /k cd /d "f:\crypto-dashboard\backend" && npm start

REM Wait for backend to start
timeout /t 3 /nobreak

REM Start frontend dev server
echo [*] Starting Frontend Dev Server on port 5173...
start "Crypto Dashboard - Frontend" cmd /k cd /d "f:\crypto-dashboard" && npm run dev

echo.
echo ============================================
echo   SERVICES STARTED!
echo ============================================
echo.
echo Dashboard: http://localhost:5173
echo Backend API: http://localhost:3001
echo.
echo Keep both windows open while using the bot.
echo ============================================
echo.
pause