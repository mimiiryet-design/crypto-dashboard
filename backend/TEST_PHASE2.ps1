# Phase 2 Testing Script
# Tests learning system integration

Write-Host "═══════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host "Phase 2: Server Integration - TESTING" -ForegroundColor Yellow
Write-Host "═══════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host ""

# Wait for server to start
Write-Host "⏳ Starting server and waiting for initialization..." -ForegroundColor Yellow
Start-Process -NoNewWindow -FilePath "node" -ArgumentList "server.js" -WorkingDirectory "." 
Start-Sleep 8

$tests = @(
    @{
        Name = "Test 1: Check Status"
        URL = "http://localhost:3001/api/learning/status"
        Method = "GET"
    },
    @{
        Name = "Test 2: Empty Leaderboard"
        URL = "http://localhost:3001/api/learning/leaderboard"
        Method = "GET"
    },
    @{
        Name = "Test 3: Recommend Currency"
        URL = "http://localhost:3001/api/learning/recommend"
        Method = "GET"
    }
)

$passed = 0
$failed = 0

foreach ($test in $tests) {
    Write-Host ""
    Write-Host "Running: $($test.Name)" -ForegroundColor Cyan
    try {
        $response = Invoke-WebRequest -Uri $test.URL -Method $test.Method -UseBasicParsing -ErrorAction Stop
        Write-Host "✅ PASS - Response Code: $($response.StatusCode)" -ForegroundColor Green
        Write-Host "Response: $($response.Content)" -ForegroundColor Gray
        $passed++
    } catch {
        Write-Host "❌ FAIL - $($_.Exception.Message)" -ForegroundColor Red
        $failed++
    }
}

Write-Host ""
Write-Host "═══════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host "Test Results: $passed Passed, $failed Failed" -ForegroundColor Yellow
Write-Host "═══════════════════════════════════════════════════════" -ForegroundColor Cyan

if ($failed -eq 0) {
    Write-Host "✅ All Phase 2 tests passed!" -ForegroundColor Green
} else {
    Write-Host "❌ Some tests failed. Check server logs." -ForegroundColor Red
}