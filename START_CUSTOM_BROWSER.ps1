#!/usr/bin/env pwsh

<#
.SYNOPSIS
    Start Custom Browser Controller with Dashboard
.DESCRIPTION
    Launches the React dashboard and Node.js backend with Custom Browser support
.EXAMPLE
    .\START_CUSTOM_BROWSER.ps1
#>

$RootPath = "f:\crypto-dashboard"
$BackendPath = "$RootPath\backend"

Write-Host "`n$('=' * 70)" -ForegroundColor Cyan
Write-Host "🎯 Custom Browser Controller - Full System Access Mode" -ForegroundColor Green
Write-Host "   🌐 React Dashboard + 🤖 Automated IQCent Trading" -ForegroundColor Cyan
Write-Host "$('=' * 70)`n" -ForegroundColor Cyan

# Check if in correct directory
if (-not (Test-Path "$RootPath\package.json")) {
    Write-Host "❌ Error: Not in crypto-dashboard root directory" -ForegroundColor Red
    Write-Host "   Current path: $(Get-Location)" -ForegroundColor Yellow
    Write-Host "   Expected path: $RootPath" -ForegroundColor Yellow
    exit 1
}

# Check .env file
Write-Host "✅ Step 1: Checking Configuration" -ForegroundColor Green
$envFile = "$RootPath\.env"

if (-not (Test-Path $envFile)) {
    Write-Host "   ⚠️  .env file not found. Creating..." -ForegroundColor Yellow
    @"
# Custom Browser Configuration
USE_CUSTOM_BROWSER=true
BROWSER_PERFORMANCE=balanced
PORT=3001
NODE_ENV=development
"@ | Out-File -FilePath $envFile -Encoding UTF8
    Write-Host "   ✅ Created .env file with Custom Browser enabled" -ForegroundColor Green
} else {
    $envContent = Get-Content $envFile -Raw
    if ($envContent -match "USE_CUSTOM_BROWSER\s*=\s*false") {
        Write-Host "   ⚠️  USE_CUSTOM_BROWSER=false detected!" -ForegroundColor Yellow
        Write-Host "   💡 Updating to USE_CUSTOM_BROWSER=true..." -ForegroundColor Cyan
        $envContent = $envContent -replace "USE_CUSTOM_BROWSER\s*=\s*false", "USE_CUSTOM_BROWSER=true"
        $envContent | Out-File -FilePath $envFile -Encoding UTF8
        Write-Host "   ✅ Updated .env file" -ForegroundColor Green
    } elseif ($envContent -match "USE_CUSTOM_BROWSER\s*=\s*true") {
        Write-Host "   ✅ USE_CUSTOM_BROWSER=true is set" -ForegroundColor Green
    } else {
        Write-Host "   ℹ️  Adding USE_CUSTOM_BROWSER=true to .env" -ForegroundColor Cyan
        Add-Content -Path $envFile -Value "`nUSE_CUSTOM_BROWSER=true"
        Write-Host "   ✅ Added Custom Browser configuration" -ForegroundColor Green
    }
}

# Check Node modules
Write-Host "`n✅ Step 2: Checking Dependencies" -ForegroundColor Green
if (-not (Test-Path "$RootPath\node_modules")) {
    Write-Host "   ℹ️  Installing npm dependencies..." -ForegroundColor Cyan
    Write-Host "   ⏳ This may take a few minutes..." -ForegroundColor Yellow
    Set-Location $RootPath
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "   ❌ npm install failed" -ForegroundColor Red
        exit 1
    }
    Write-Host "   ✅ Dependencies installed" -ForegroundColor Green
} else {
    Write-Host "   ✅ Node modules already installed" -ForegroundColor Green
}

# Check for WebSocket module
if (-not (Test-Path "$RootPath\node_modules\ws")) {
    Write-Host "   ℹ️  Installing ws (WebSocket module)..." -ForegroundColor Cyan
    npm install ws
    Write-Host "   ✅ WebSocket module installed" -ForegroundColor Green
}

# Run verification
Write-Host "`n✅ Step 3: Verifying Custom Browser Setup" -ForegroundColor Green
Write-Host "   ⏳ Running verification checks..." -ForegroundColor Yellow
node "$BackendPath\verify-custom-browser.js"

# Start servers
Write-Host "`n✅ Step 4: Starting Services" -ForegroundColor Green
Write-Host "   Starting Backend Server..." -ForegroundColor Cyan

# Backend in new window
$backendProcess = Start-Process powershell -ArgumentList `
    "-NoExit", "-Command", "Set-Location '$RootPath'; Write-Host '🚀 Backend starting...' -ForegroundColor Green; node backend/server.js" `
    -PassThru -WindowStyle Normal

Write-Host "   ✅ Backend started (PID: $($backendProcess.Id))" -ForegroundColor Green

# Wait for backend to start
Write-Host "   ⏳ Waiting for backend to be ready..." -ForegroundColor Yellow
Start-Sleep -Seconds 3

# Frontend
Write-Host "   Starting React Dashboard..." -ForegroundColor Cyan
$frontendProcess = Start-Process powershell -ArgumentList `
    "-NoExit", "-Command", "Set-Location '$RootPath'; npm run dev" `
    -PassThru -WindowStyle Normal

Write-Host "   ✅ Dashboard started (PID: $($frontendProcess.Id))" -ForegroundColor Green

# Show summary
Write-Host "`n$('=' * 70)" -ForegroundColor Cyan
Write-Host "✨ Services Started Successfully!" -ForegroundColor Green
Write-Host "$('=' * 70)" -ForegroundColor Cyan

Write-Host @"

📊 DASHBOARD INFORMATION:

   🌐 Frontend URL: http://localhost:5173 (or shown in terminal)
   📡 Backend API:  http://localhost:3001
   🎯 Mode:         Custom Browser Controller (FULL SYSTEM ACCESS)

🎮 NEXT STEPS:

   1. Open React Dashboard in your browser
   2. Verify Chrome/Edge is installed on your system
   3. Click "START BOT" button in the dashboard
   4. A Chrome browser window will open with IQCent loaded
   5. Trading signals will execute automatically

📌 IMPORTANT NOTES:

   ✅ The browser window is VISIBLE (you can see all trades)
   ✅ Full system access enabled (no sandboxing)
   ✅ Chrome debugging port: 9222
   ✅ Chrome profile saved: C:\temp\chrome-iqcent\

🛑 TO STOP:

   - Press Ctrl+C in either terminal window
   - Or close the terminal windows

📱 BROWSER PROCESSES:

   Backend Process ID:  $($backendProcess.Id)
   Frontend Process ID: $($frontendProcess.Id)

" -ForegroundColor White

Write-Host "$('=' * 70)`n" -ForegroundColor Cyan

Write-Host "💡 Troubleshooting Tips:" -ForegroundColor Yellow
Write-Host "   • Chrome must be installed (detected automatically)" -ForegroundColor Gray
Write-Host "   • Port 9222 must be available (debugging protocol)" -ForegroundColor Gray
Write-Host "   • Check .env file for configuration issues" -ForegroundColor Gray
Write-Host "   • View logs in terminal windows for debugging" -ForegroundColor Gray

Write-Host "`n🎉 Custom Browser is ready! Enjoy automated trading!`n" -ForegroundColor Green