@echo off
REM Auto-start Frontend Dev Server + Puppeteer Bot
REM Double-click this file to start everything

cls
echo.
echo ╔════════════════════════════════════════════════════════════════╗
echo ║  🚀 CRYPTO DASHBOARD + PUPPETEER BOT LAUNCHER                 ║
echo ╚════════════════════════════════════════════════════════════════╝
echo.
echo Starting both services:
echo   1. React Dev Server (Vite) ^→ http://localhost:5173
echo   2. Puppeteer Bot Server   ^→ http://localhost:3001
echo.
echo The bot will initialize automatically and open a new browser window.
echo.
timeout /t 2 /nobreak
echo.

REM Check if concurrently is installed globally
npm list -g concurrently >nul 2>&1
if %errorlevel% neq 0 (
    echo ⚠️  Installing concurrently globally...
    call npm install -g concurrently
    echo ✅ concurrently installed!
    echo.
)

REM Run both services
call npm run dev:auto-bot

REM Keep window open
echo.
echo Stopped. Press any key to exit...
pause >nul