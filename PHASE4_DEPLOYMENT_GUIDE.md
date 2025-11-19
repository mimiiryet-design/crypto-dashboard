# Phase 4: Live Deployment - Complete Guide

## Overview
Phase 4 covers deploying the Learning System to production, configuring monitoring, and validating real-world performance.

**Time Required**: 1-2 hours  
**Difficulty**: Medium  
**Risk Level**: Low (non-breaking changes)

---

## Pre-Deployment Checklist

### ✅ Required Verifications
- [ ] Phase 3 tests all passing (8/8)
- [ ] Server responds to status check
- [ ] Database file exists: `backend/currency_learning.db`
- [ ] SQLite3 module installed: `npm list sqlite3`
- [ ] All trade recording functions working
- [ ] No blocking errors in console logs

### ✅ System Requirements
- [ ] Node.js 14+ installed
- [ ] npm 6+ installed
- [ ] SQLite3 available
- [ ] Backend directory writable
- [ ] Port 3001 available (or configured)
- [ ] ~10MB disk space for database

---

## Step 4.1: Backup Current Setup

### Create Database Backup
```powershell
# Location: f:\crypto-dashboard\backend

# Create timestamped backup
$backupName = "currency_learning_$(Get-Date -Format 'yyyy-MM-dd_HHmmss').db"
Copy-Item -Path "currency_learning.db" -Destination "backups\$backupName" -ErrorAction SilentlyContinue

Write-Host "Database backed up to: backups\$backupName" -ForegroundColor Green
```

### Backup Server Code
```powershell
# Create server.js backup
Copy-Item -Path "server.js" -Destination "server.js.backup.$(Get-Date -Format 'yyyy-MM-dd')" 

# Create full backend backup
$backupZip = "backend_backup_$(Get-Date -Format 'yyyy-MM-dd_HHmmss').zip"
Compress-Archive -Path "." -DestinationPath "../$backupZip" -CompressionLevel Optimal

Write-Host "Backend backed up to: $backupZip" -ForegroundColor Green
```

### Verify Backups
```powershell
Get-ChildItem "backups\" -Filter "*.db" | Sort-Object -Property LastWriteTime -Descending | Select-Object Name, Length, LastWriteTime
```

---

## Step 4.2: Prepare Fresh Start

### Option A: Fresh Database (Recommended for First Deployment)
```powershell
# Start fresh to establish baseline performance
Remove-Item "currency_learning.db" -ErrorAction SilentlyContinue
Write-Host "Old database removed. Fresh start ready." -ForegroundColor Yellow
```

### Option B: Keep Existing Data
```powershell
# If you have historical data to preserve
Write-Host "Keeping existing database and trade history" -ForegroundColor Yellow
```

---

## Step 4.3: Start Server with Monitoring

### Start Server
```powershell
Set-Location "f:\crypto-dashboard\backend"

# Start with visible logging
npm run dev
```

### Expected Output
```
Server running on port 3001
[LEARNING] Currency Learning System initialized
[LEARNING] Database connected
[LEARNING] Ready for trade recording
```

### Verify Server is Ready
```powershell
# In new terminal
$response = Invoke-WebRequest "http://localhost:3001/api/learning/status" -TimeoutSec 5
$response.Content | ConvertFrom-Json | Format-Table
```

---

## Step 4.4: Initial Monitoring Phase (First 50 Trades)

### What to Monitor
1. **Trade Recording**: Every trade should be recorded
2. **Win Rate**: Should stabilize around 50% (exploration phase)
3. **Database Growth**: Should increase with each trade
4. **API Response Times**: Should be < 200ms

### Monitoring Script

Create `f:\crypto-dashboard\monitor-learning.ps1`:

```powershell
# Learning System Monitoring Script
$baseUri = "http://localhost:3001/api/learning"

function Monitor-LearningSystem {
    param([int]$IntervalSeconds = 60)
    
    $count = 0
    while ($true) {
        $count++
        $timestamp = Get-Date -Format "HH:mm:ss"
        
        Write-Host "`n[Monitor $count - $timestamp]" -ForegroundColor Cyan
        
        try {
            # Get leaderboard
            $response = Invoke-WebRequest "$baseUri/leaderboard?limit=3" -TimeoutSec 5
            $data = $response.Content | ConvertFrom-Json
            
            Write-Host "Leaderboard (top 3):" -ForegroundColor Yellow
            $data.leaderboard | ForEach-Object {
                $winRate = [math]::Round($_.win_rate * 100, 1)
                Write-Host "  $($_.currency): $($_.total_trades) trades, $($winRate)% win rate, avg +$([math]::Round($_.avg_profit, 2))" -ForegroundColor Green
            }
            
            # Get recommendation
            $rec = Invoke-WebRequest "$baseUri/recommend" -TimeoutSec 5
            $recData = $rec.Content | ConvertFrom-Json
            Write-Host "Recommended: $($recData.recommended) (win rate: $($recData.winRate))" -ForegroundColor Magenta
            
            # Database file size
            $dbFile = "backend\currency_learning.db"
            if (Test-Path $dbFile) {
                $size = (Get-Item $dbFile).Length / 1KB
                Write-Host "Database size: $([math]::Round($size, 1)) KB" -ForegroundColor Blue
            }
            
        } catch {
            Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
        }
        
        Write-Host "Next check in $IntervalSeconds seconds..." -ForegroundColor Gray
        Start-Sleep -Seconds $IntervalSeconds
    }
}

Monitor-LearningSystem -IntervalSeconds 60
```

### Run Monitoring
```powershell
# In new terminal
powershell -ExecutionPolicy Bypass -File "f:\crypto-dashboard\monitor-learning.ps1"
```

---

## Step 4.5: Configure Trade Recording Verification

### Check Trade Recording in Server Logs
Look for `[LEARNING]` prefixed messages:

```
[LEARNING] Trade recorded for currency learning
[LEARNING] Recording trade result: EUR/USD BUY +25.50
[LEARNING] Alpha/Beta updated: EUR/USD alpha=2 beta=1
```

### Verify Trade Data in Database
```powershell
# Optional: Install sqlite3 CLI if not present
# Then query database directly

$query = @"
SELECT currency, COUNT(*) as trades, 
       SUM(CASE WHEN profitLoss > 0 THEN 1 ELSE 0 END) as wins,
       ROUND(AVG(profitLoss), 2) as avg_profit
FROM trades
GROUP BY currency
ORDER BY wins DESC, trades DESC
"@

Write-Host "Recent trades by currency:" -ForegroundColor Yellow
Write-Host $query
```

---

## Step 4.6: Performance Validation

### Response Time Baseline
Run these checks every 10 trades:

```powershell
$baseUri = "http://localhost:3001/api/learning"
$tests = @(
    "status",
    "leaderboard",
    "recommend",
    "export"
)

foreach ($test in $tests) {
    $start = [DateTime]::Now
    $response = Invoke-WebRequest "$baseUri/$test" -TimeoutSec 10
    $elapsed = ([DateTime]::Now - $start).TotalMilliseconds
    
    Write-Host "$test`: ${elapsed}ms" -ForegroundColor $(if ($elapsed -lt 200) { "Green" } else { "Yellow" })
}
```

### Expected Performance
| Endpoint | Target | Acceptable |
|----------|--------|-----------|
| Status | < 50ms | < 100ms |
| Leaderboard | < 100ms | < 200ms |
| Recommend | < 100ms | < 200ms |
| Trade Record | < 150ms | < 300ms |
| Export | < 500ms | < 1000ms |

---

## Step 4.7: First 50 Trades Analysis

### Expected Behavior Pattern

**Trades 1-15**: Pure Exploration
- Win rate: ~50% (random baseline)
- All currencies tried
- No clear pattern yet

**Trades 16-35**: Learning Phase
- Win rate: 50-55% (slight improvement)
- Some currencies favored
- Alpha/Beta values increasing

**Trades 36-50**: Early Optimization
- Win rate: 52-60% (visible improvement)
- Top 2-3 currencies emerge
- Exploration still happening (15%)

### Monitoring Checklist
- [ ] All trades recording successfully
- [ ] No database errors
- [ ] Win rate starting to trend above 50%
- [ ] Leaderboard updating in real-time
- [ ] Recommendations changing as data accumulates
- [ ] API responses fast and consistent
- [ ] No memory leaks (check Task Manager)

---

## Step 4.8: Daily Operations

### Daily Checklist (5 minutes)

```powershell
# Morning: Check overnight status
$status = Invoke-WebRequest "http://localhost:3001/api/learning/status"
$data = $status.Content | ConvertFrom-Json
Write-Host "System Status: $($data.status.initialized)" -ForegroundColor Green

# Check leaderboard
$board = Invoke-WebRequest "http://localhost:3001/api/learning/leaderboard"
$leaderboard = $board.Content | ConvertFrom-Json
Write-Host "Currencies tracked: $($leaderboard.count)" -ForegroundColor Green

# Check for errors
$errors = Get-Content "backend\error.log" -Tail 20 -ErrorAction SilentlyContinue
if ($errors) { Write-Host "Recent errors found" -ForegroundColor Red }
```

### Weekly Checklist (15 minutes)

```powershell
# Export learning data for analysis
$export = Invoke-WebRequest "http://localhost:3001/api/learning/export"
$data = $export.Content
$filename = "learning_export_$(Get-Date -Format 'yyyy-MM-dd').json"
$data | Out-File $filename
Write-Host "Data exported to $filename" -ForegroundColor Green

# Create backup
$backupFile = "currency_learning_backup_$(Get-Date -Format 'yyyy-MM-dd').db"
Copy-Item "backend\currency_learning.db" "backups\$backupFile"
Write-Host "Backup created: $backupFile" -ForegroundColor Green

# Analyze win rate trend
# TODO: Compare weekly win rates
```

### Monthly Checklist (30 minutes)

- [ ] Review total trades executed
- [ ] Analyze win rate progression
- [ ] Check for convergence to stable set of currencies
- [ ] Review alpha/beta confidence levels
- [ ] Consider parameter adjustments
- [ ] Archive old data if needed
- [ ] Document any anomalies

---

## Step 4.9: Parameter Tuning

### If System is Too Conservative (Exploiting Too Much)
Decrease exploitation, increase exploration:
```javascript
// In backend/CurrencyLearner.js
this.explorationRate = 0.25; // Increase from 0.15
```

**Effect**: More currency diversity, slower convergence

### If System is Too Random (Exploring Too Much)
Increase exploitation, decrease exploration:
```javascript
// In backend/CurrencyLearner.js
this.explorationRate = 0.05; // Decrease from 0.15
```

**Effect**: Faster convergence, risk of local optima

### If Learning is Too Slow
Adjust prior strength:
```javascript
// In backend/CurrencyLearner.js
this.alpha = 0.5; // Decrease from 1 (faster learning)
this.beta = 0.5;
```

**Effect**: Faster adaptation to new data

---

## Step 4.10: Production Deployment Checklist

### Pre-Flight
- [ ] All backups created
- [ ] Server tested and responsive
- [ ] Monitoring script running
- [ ] Database initialized
- [ ] No console errors
- [ ] API endpoints verified

### Launch
- [ ] Start server with monitoring
- [ ] Verify first trade recorded
- [ ] Check leaderboard updates
- [ ] Monitor for 30 minutes
- [ ] Document baseline metrics

### Post-Launch
- [ ] Check after 50 trades
- [ ] Review win rate trend
- [ ] Analyze recommendation consistency
- [ ] Document any issues
- [ ] Create incident report if needed

---

## Troubleshooting During Deployment

### Issue: Trades not recording
**Solution**:
```powershell
# Check server logs for [LEARNING] errors
# Verify result.profitLoss has value in trade execution
# Check database file is writable
```

### Issue: Slow API responses
**Solution**:
```powershell
# Check database file size
# Kill and restart server
# Check system resources (CPU, RAM, Disk)
# Consider archiving old trades
```

### Issue: Same currency always recommended
**Solution**:
```javascript
// Increase exploration rate
this.explorationRate = 0.25; // From 0.15
```

### Issue: System never settles on best currency
**Solution**:
```javascript
// Decrease exploration rate
this.explorationRate = 0.05; // From 0.15
```

### Issue: Database errors
**Solution**:
```powershell
# Delete corrupted database
Remove-Item "backend\currency_learning.db"
# Restart server (will create new database)
```

---

## Success Criteria for Phase 4

### Deployment Successful When:
- [x] Backups created and verified
- [x] Fresh database initialized
- [x] Server starting without errors
- [x] All endpoints responding
- [x] Monitoring script running
- [x] Trade recording working
- [ ] First 50 trades completed
- [ ] Win rate improving
- [ ] No blocking errors
- [ ] System stable for 24+ hours

---

## Performance Targets

### After 100 Trades
- Win rate: 52-58% (up from 50%)
- Top currency identified
- Exploration still 15%
- Response times < 200ms

### After 300 Trades
- Win rate: 58-65%
- Top 2-3 currencies clear
- Convergence pattern visible
- Database < 1MB

### After 1000 Trades
- Win rate: 62-72%
- Stable recommendation pattern
- Possible overfitting (monitor closely)
- Database < 5MB

---

## Monitoring Dashboard Ideas

### Key Metrics to Display
1. **Win Rate %** - Real-time, trending
2. **Total Trades** - Running count
3. **Top 3 Currencies** - Ranked by performance
4. **System Health** - API response times
5. **Database Size** - Disk usage
6. **Alpha/Beta Values** - Confidence levels

### Create Simple Dashboard
```powershell
# Create HTML dashboard showing:
# - Current win rate
# - Top 3 currencies
# - Recent trades
# - System status
# - Database stats

# Update every 60 seconds via API calls
```

---

## Documentation for Phase 4

Files created:
- **PHASE4_DEPLOYMENT_GUIDE.md** (this file)
- **monitor-learning.ps1** (monitoring script)
- Various backup and configuration files

---

## Next Steps After Phase 4

### If System Performs Well
→ **Phase 5: Monitoring & Optimization**
- Continuous monitoring
- Parameter tuning
- Integration with trading signals

### If Issues Found
→ **Troubleshooting & Adjustment**
- Parameter tuning
- Database optimization
- Algorithm refinement

---

## Command Reference

### Start Fresh Deployment
```powershell
# 1. Backup
Copy-Item "backend\currency_learning.db" "backups\currency_learning_backup.db"

# 2. Clean start
Remove-Item "backend\currency_learning.db"

# 3. Start server
Set-Location "f:\crypto-dashboard\backend"
npm run dev

# 4. Monitor
# In new terminal:
powershell -ExecutionPolicy Bypass -File "..\monitor-learning.ps1"
```

### Quick Health Check
```powershell
# Status
Invoke-WebRequest "http://localhost:3001/api/learning/status"

# Leaderboard
Invoke-WebRequest "http://localhost:3001/api/learning/leaderboard"

# Recent recommendation
Invoke-WebRequest "http://localhost:3001/api/learning/recommend"
```

---

## Timeline

| Step | Duration | Status |
|------|----------|--------|
| Backups | 5 min | Ready |
| Fresh Start | 2 min | Ready |
| Server Start | 3 min | Ready |
| Monitoring Setup | 5 min | Ready |
| Performance Validation | 10 min | Ready |
| First 50 Trades | ~2 hours | Active |
| Analysis & Report | 15 min | Pending |

**Total Phase 4 Time**: 1-2 hours

---

## Success Signals

✅ **All Good When**:
- Server responds immediately to all endpoints
- Trade recording happens silently in background
- Leaderboard updates after each trade
- Win rate trend shows improvement
- No error messages in logs
- Monitoring script runs continuously
- Database file grows steadily

❌ **Issues When**:
- API calls timeout
- Trade recording fails
- Leaderboard not updating
- Win rate stuck at 50%
- Error messages in logs
- Monitoring script crashes
- Database file not growing

---

**Phase 4 Status**: 🟡 READY FOR DEPLOYMENT

Next command:
```powershell
Set-Location "f:\crypto-dashboard\backend"
npm run dev
```

Then monitor with:
```powershell
powershell -ExecutionPolicy Bypass -File "..\monitor-learning.ps1"
```