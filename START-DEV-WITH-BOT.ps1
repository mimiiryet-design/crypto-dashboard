# Auto-start Frontend Dev Server + Puppeteer Bot
# Usage: .\START-DEV-WITH-BOT.ps1

Write-Host "╔════════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  🚀 CRYPTO DASHBOARD + PUPPETEER BOT LAUNCHER                 ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""
Write-Host "Starting both services:" -ForegroundColor Yellow
Write-Host "  1. React Dev Server (Vite) → http://localhost:5173" -ForegroundColor Green
Write-Host "  2. Puppeteer Bot Server   → http://localhost:3001" -ForegroundColor Green
Write-Host ""
Write-Host "The bot will initialize automatically and open a new browser window." -ForegroundColor Yellow
Write-Host ""
Start-Sleep -Seconds 2

# Run both services using npm
npm run dev:auto-bot

# Keep window open if it closes
Write-Host ""
Write-Host "Services stopped. Press any key to exit..." -ForegroundColor Yellow
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")