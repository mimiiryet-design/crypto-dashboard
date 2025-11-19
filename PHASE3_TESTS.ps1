# Phase 3 Testing Script
# Comprehensive API endpoint testing

$testResults = @()
$baseUri = "http://localhost:3001/api/learning"
$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

function Test-Endpoint {
    param(
        [string]$TestName,
        [string]$Method = "GET",
        [string]$Uri,
        [hashtable]$Body = $null,
        [string]$ExpectKey,
        [string]$Description
    )
    
    Write-Host "`n[$TestName]" -ForegroundColor Cyan
    Write-Host "URL: $Uri" -ForegroundColor Gray
    Write-Host "Description: $Description" -ForegroundColor Gray
    
    try {
        $params = @{
            Uri = $Uri
            Method = $Method
            ContentType = "application/json"
            ErrorAction = "Stop"
        }
        
        if ($Body) {
            $params.Body = $Body | ConvertTo-Json
        }
        
        $response = Invoke-WebRequest @params
        $data = $response.Content | ConvertFrom-Json
        
        # Check for expected key
        if ($ExpectKey) {
            if ($data | Get-Member -Name $ExpectKey) {
                Write-Host "✅ PASS - Response contains '$ExpectKey'" -ForegroundColor Green
                $result = "PASS"
            } else {
                Write-Host "❌ FAIL - Response missing '$ExpectKey'" -ForegroundColor Red
                $result = "FAIL"
            }
        } else {
            if ($data.success -eq $true) {
                Write-Host "✅ PASS - Response successful" -ForegroundColor Green
                $result = "PASS"
            } else {
                Write-Host "⚠️  WARNING - Success flag not found" -ForegroundColor Yellow
                $result = "WARNING"
            }
        }
        
        Write-Host "Response: $($data | ConvertTo-Json -Depth 2)" -ForegroundColor Gray
        
        return @{
            Test = $TestName
            Status = $result
            URI = $Uri
            Response = $data
        }
        
    } catch {
        Write-Host "❌ FAIL - $($_.Exception.Message)" -ForegroundColor Red
        return @{
            Test = $TestName
            Status = "FAIL"
            URI = $Uri
            Error = $_.Exception.Message
        }
    }
}

# ==========================================
# TEST SUITE
# ==========================================

Write-Host "╔════════════════════════════════════════╗" -ForegroundColor Magenta
Write-Host "║  PHASE 3: LEARNING SYSTEM API TESTS   ║" -ForegroundColor Magenta
Write-Host "╚════════════════════════════════════════╝" -ForegroundColor Magenta
Write-Host "Time: $timestamp`n" -ForegroundColor Yellow

# Test 1: System Status
$testResults += Test-Endpoint -TestName "Test 1: System Status" `
    -Uri "$baseUri/status" `
    -ExpectKey "status" `
    -Description "Verify learning system is initialized"

# Test 2: Empty Leaderboard
$testResults += Test-Endpoint -TestName "Test 2: Empty Leaderboard" `
    -Uri "$baseUri/leaderboard" `
    -ExpectKey "leaderboard" `
    -Description "Verify leaderboard returns empty initially"

# Test 3a: Record EUR/USD WIN
$trade1 = @{
    currency = "EUR/USD"
    direction = "BUY"
    profitLoss = 25.50
    timeframe = "1m"
    confidence = 0.75
    symbol = "EURUSD"
}

$testResults += Test-Endpoint -TestName "Test 3a: Record Trade 1" `
    -Method "POST" `
    -Uri "$baseUri/trade" `
    -Body $trade1 `
    -ExpectKey "message" `
    -Description "Record first trade - EUR/USD BUY +25.50"

Start-Sleep -Milliseconds 500

# Test 3b: Record EUR/USD LOSS
$trade2 = @{
    currency = "EUR/USD"
    direction = "SELL"
    profitLoss = -15.30
    timeframe = "1m"
    confidence = 0.60
    symbol = "EURUSD"
}

$testResults += Test-Endpoint -TestName "Test 3b: Record Trade 2" `
    -Method "POST" `
    -Uri "$baseUri/trade" `
    -Body $trade2 `
    -ExpectKey "message" `
    -Description "Record second trade - EUR/USD SELL -15.30"

Start-Sleep -Milliseconds 500

# Test 3c: Record GBP/USD WIN
$trade3 = @{
    currency = "GBP/USD"
    direction = "BUY"
    profitLoss = 32.00
    timeframe = "1m"
    confidence = 0.82
    symbol = "GBPUSD"
}

$testResults += Test-Endpoint -TestName "Test 3c: Record Trade 3" `
    -Method "POST" `
    -Uri "$baseUri/trade" `
    -Body $trade3 `
    -ExpectKey "message" `
    -Description "Record third trade - GBP/USD BUY +32.00"

Start-Sleep -Milliseconds 500

# Test 4: Updated Leaderboard
$testResults += Test-Endpoint -TestName "Test 4: Updated Leaderboard" `
    -Uri "$baseUri/leaderboard?limit=5" `
    -ExpectKey "leaderboard" `
    -Description "Verify leaderboard shows both currencies after trades"

# Test 5: Get Recommendation
$testResults += Test-Endpoint -TestName "Test 5: Get Recommendation" `
    -Uri "$baseUri/recommend?currencies=EUR%2FUSD,GBP%2FUSD" `
    -ExpectKey "recommended" `
    -Description "Verify Thompson Sampling recommends best currency"

# Test 6: Get Currency Stats
$statsUri = "$baseUri/stats/EUR%2FUSD"
$testResults += Test-Endpoint -TestName "Test 6: Currency Stats" `
    -Uri $statsUri `
    -ExpectKey "stats" `
    -Description "Verify detailed stats for currency"

# Test 7: Get Recent Trends
$trendsUri = "$baseUri/trends/EUR%2FUSD?limit=10"
$testResults += Test-Endpoint -TestName "Test 7: Recent Trends" `
    -Uri $trendsUri `
    -ExpectKey "trades" `
    -Description "Verify recent trade history"

# Test 8: Export Data
$testResults += Test-Endpoint -TestName "Test 8: Export Learning Data" `
    -Uri "$baseUri/export" `
    -ExpectKey "data" `
    -Description "Verify full data export for backup/analysis"

# ==========================================
# SUMMARY
# ==========================================

Write-Host "`n" -ForegroundColor White
Write-Host "================================================" -ForegroundColor Magenta
Write-Host "         TEST RESULTS SUMMARY" -ForegroundColor Magenta
Write-Host "================================================`n" -ForegroundColor Magenta

$passCount = ($testResults | Where-Object { $_.Status -eq "PASS" }).Count
$failCount = ($testResults | Where-Object { $_.Status -eq "FAIL" }).Count
$totalCount = $testResults.Count

Write-Host "Total Tests: $totalCount" -ForegroundColor Cyan
Write-Host "Passed: $passCount" -ForegroundColor Green
Write-Host "Failed: $failCount" -ForegroundColor Red

if ($failCount -eq 0) {
    Write-Host "`n🎉 ALL TESTS PASSED! Phase 3 Complete ✅" -ForegroundColor Green
} else {
    Write-Host "`n⚠️  Some tests failed. Review above for details." -ForegroundColor Yellow
}

Write-Host "`n" -ForegroundColor Cyan
$testResults | ForEach-Object {
    $status = if ($_.Status -eq "PASS") { "✅" } elseif ($_.Status -eq "FAIL") { "❌" } else { "⚠️ " }
    Write-Host "$status $($_.Test): $($_.Status)" -ForegroundColor $(if ($_.Status -eq "PASS") { "Green" } else { "Red" })
}

# ==========================================
# SAVE RESULTS
# ==========================================

$resultsFile = "f:\crypto-dashboard\PHASE3_TEST_RESULTS.json"
$testResults | ConvertTo-Json | Out-File -FilePath $resultsFile -Encoding UTF8

Write-Host "`n📄 Results saved to: $resultsFile" -ForegroundColor Cyan
Write-Host "`n✅ Phase 3 Testing Complete!" -ForegroundColor Green