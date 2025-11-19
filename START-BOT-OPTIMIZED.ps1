# ============================================================================
# 🚀 OPTIMIZED BOT STARTUP SCRIPT
# With Full Resource Allocation Implementation
# ============================================================================
# This script starts the Puppeteer bot backend with maximum resource allocation
# Features:
#   - 12GB heap memory allocation (Level 1)
#   - 20+ Chrome performance flags (Level 2)
#   - Manual garbage collection (Level 4)
#   - Real-time memory monitoring
#   - Resource statistics API endpoints
# ============================================================================

param(
    [ValidateSet('aggressive', 'balanced', 'stable')]
    [string]$Mode = 'balanced',
    [switch]$NoMonitor
)

# Color output
$colors = @{
    success = 'Green'
    warning = 'Yellow'
    error   = 'Red'
    info    = 'Cyan'
}

function Write-Status {
    param([string]$Message, [string]$Type = 'info')
    $color = $colors[$Type] ?? 'White'
    Write-Host "[$Type.ToUpper()]" -ForegroundColor $color -NoNewline
    Write-Host " $Message"
}

# Banner
Write-Host ""
Write-Host "╔════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║        🚀 PUPPETEER BOT - OPTIMIZED STARTUP 🚀         ║" -ForegroundColor Cyan
Write-Host "║     Resource Allocation Implementation Complete        ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

# Determine heap size based on mode
$heapConfig = @{
    aggressive = @{ size = 12288; description = "12GB (⚡ Maximum Performance)" }
    balanced   = @{ size = 12288; description = "12GB (⚡ Recommended)" }
    stable     = @{ size = 8192; description = "8GB (Conservative)" }
}

$config = $heapConfig[$Mode]
Write-Status "Mode: $Mode - Heap: $($config.description)" success

Write-Host ""
Write-Host "📋 Configuration:" -ForegroundColor Yellow
Write-Host "  Heap Size:           $($config.size)MB"
Write-Host "  Semi-space Size:     3072MB"
Write-Host "  Initial Heap:        6144MB"
Write-Host "  GC Interval:         5000ms"
Write-Host "  Memory Monitoring:   Enabled"
Write-Host "  Chrome Optimized:    Enabled (20+ flags)"
Write-Host ""

# Navigate to backend directory
$backendPath = Join-Path $PSScriptRoot "backend"
if (-not (Test-Path $backendPath)) {
    Write-Status "Backend directory not found at: $backendPath" error
    exit 1
}

Write-Status "Navigating to backend directory..." info
Push-Location $backendPath

# Check if package.json exists
if (-not (Test-Path "package.json")) {
    Write-Status "package.json not found in $backendPath" error
    exit 1
}

# Check if node_modules exists
if (-not (Test-Path "node_modules")) {
    Write-Status "Dependencies not installed. Running npm install..." warning
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Status "npm install failed" error
        exit 1
    }
}

Write-Host ""
Write-Host "🚀 STARTING BOT..." -ForegroundColor Green

# Build Node.js command with resource allocation flags
$nodeFlags = @(
    "--max-old-space-size=$($config.size)"
    "--max-semi-space-size=3072"
    "--initial-heap-size=6144"
    "--expose-gc"
    "--gc-interval=5000"
)

$nodeCommand = "node $($nodeFlags -join ' ') server.js"

Write-Host ""
Write-Host "📝 Executing:" -ForegroundColor Cyan
Write-Host "  $nodeCommand"
Write-Host ""

# Run the server
try {
    Invoke-Expression $nodeCommand
} catch {
    Write-Status "Bot startup failed: $_" error
    exit 1
} finally {
    Pop-Location
}