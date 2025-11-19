# Crypto Dashboard Quick Start Script
# Launches both backend server and frontend dev server in separate windows

Write-Host "🚀 Starting Crypto Dashboard..." -ForegroundColor Green
Write-Host ""

# Check if backend dependencies are installed
$backendNodeModules = "f:\crypto-dashboard\backend\node_modules"
if (-not (Test-Path $backendNodeModules)) {
    Write-Host "📦 Backend dependencies not found. Installing..." -ForegroundColor Yellow
    Set-Location "f:\crypto-dashboard\backend"
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Failed to install backend dependencies" -ForegroundColor Red
        exit 1
    }
}

# Check if frontend dependencies are installed
$frontendNodeModules = "f:\crypto-dashboard\node_modules"
if (-not (Test-Path $frontendNodeModules)) {
    Write-Host "📦 Frontend dependencies not found. Installing..." -ForegroundColor Yellow
    Set-Location "f:\crypto-dashboard"
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Failed to install frontend dependencies" -ForegroundColor Red
        exit 1
    }
}

Write-Host ""
Write-Host "✅ Dependencies ready" -ForegroundColor Green
Write-Host ""
Write-Host "🔧 Starting services..." -ForegroundColor Cyan
Write-Host ""

# Start backend server in a new window
Write-Host "📡 Launching Backend Server (port 3001)..." -ForegroundColor Blue
Start-Process powershell -ArgumentList "-NoExit -Command {Set-Location 'f:\crypto-dashboard\backend'; Write-Host '🤖 Backend Server Starting...' -ForegroundColor Cyan; npm start}" -WindowStyle Normal

# Wait a moment for backend to start
Start-Sleep -Seconds 3

# Start frontend dev server in a new window
Write-Host "🎨 Launching Frontend Dev Server (port 5173)..." -ForegroundColor Blue
Start-Process powershell -ArgumentList "-NoExit -Command {Set-Location 'f:\crypto-dashboard'; Write-Host '💻 Frontend Dev Server Starting...' -ForegroundColor Cyan; npm run dev}" -WindowStyle Normal

Write-Host ""
Write-Host "✅ Services launched!" -ForegroundColor Green
Write-Host ""
Write-Host "📍 Access your dashboard at: http://localhost:5173" -ForegroundColor Yellow
Write-Host "📡 Backend API at: http://localhost:3001" -ForegroundColor Yellow
Write-Host ""
Write-Host "⏳ Both windows will open automatically. Keep them running while using the bot." -ForegroundColor Magenta
Write-Host "🤖 The Puppeteer browser will open when you enable the bot in the dashboard." -ForegroundColor Magenta
Write-Host ""
Write-Host "Press Ctrl+C in either window to stop that service" -ForegroundColor Gray