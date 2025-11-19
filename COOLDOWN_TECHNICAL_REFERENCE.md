# 5-Second Cooldown - Technical Reference

## Architecture Overview

### Data Structure
```javascript
// Cooldown tracking Map
this.currencyClickCooldowns = new Map()

// Structure per currency:
{
  'EUR/USD': {
    lastClickTime: 1703089234567,  // Unix timestamp in milliseconds
    lastDirection: 'buy'           // 'buy' or 'sell'
  },
  'GBP/USD': {
    lastClickTime: 1703089239845,
    lastDirection: 'sell'
  }
}
```

### Key Variables
```javascript
this.currencyClickCooldowns    // Map to store cooldown data
this.COOLDOWN_DURATION         // 5000ms (5 seconds)
```

---

## Execution Flow

### Trade Execution Path
```
executeTrade(symbol, direction)
  ↓
selectCurrency(iqcentSymbol)
  ↓
selectTradeType(direction, iqcentSymbol)  ← Cooldown logic here
  ├─ Check if cooldown data exists for currency
  ├─ Calculate time since last click
  ├─ Detect if opposite direction
  ├─ Wait if needed (blocking call)
  ├─ Click button
  ├─ Record click data
  └─ Return result
  ↓
verifyTradeExecution()
```

### Detailed Flow Chart

```
┌─────────────────────────────────────────┐
│ selectTradeType(direction, currency)   │
└────────┬────────────────────────────────┘
         │
         ↓
    ┌────────────────────────┐
    │ Retrieve cooldown data │
    │ from Map               │
    └────┬───────────────────┘
         │
         ├─ No data found? → Continue (first trade)
         │
         └─ Data found?
             │
             ↓
         ┌──────────────────────────────────┐
         │ Calculate elapsed time:          │
         │ now - lastClickTime              │
         └────┬─────────────────────────────┘
              │
              ├─ Same direction? → Continue (no cooldown)
              │
              └─ Opposite direction?
                  │
                  ├─ Time < 5000ms?
                  │  │
                  │  └─ YES → WAIT (blocking sleep)
                  │         Calculate remaining: 5000 - elapsed
                  │         Log warning messages
                  │         Sleep for remaining time + 100ms buffer
                  │
                  └─ Time >= 5000ms?
                     │
                     └─ Continue (cooldown expired)
         │
         ↓
    ┌────────────────────────────┐
    │ Click button at coordinates│
    └────┬───────────────────────┘
         │
         ├─ Click failed? → Return false
         │
         └─ Click succeeded?
             │
             ↓
         ┌─────────────────────────────────┐
         │ Update cooldown data:           │
         │ Set new timestamp + direction  │
         └────┬────────────────────────────┘
              │
              ↓
         Return true
```

---

## Code Implementation Details

### 1. Constructor Initialization (Line 163-167)
```javascript
// Initialize cooldown tracking
this.currencyClickCooldowns = new Map();
this.COOLDOWN_DURATION = 5000; // 5 seconds in milliseconds
```

### 2. Method Call Enhancement (Line 754)
```javascript
// Pass currency symbol to selectTradeType
const typeSelected = await this.selectTradeType(direction, iqcentSymbol);
```

### 3. Cooldown Check Logic (Line 1268-1286)
```javascript
if (currencySymbol) {
  const cooldownData = this.currencyClickCooldowns.get(currencySymbol);
  if (cooldownData) {
    // Calculate elapsed time
    const timeSinceLastClick = Date.now() - cooldownData.lastClickTime;
    
    // Check if opposite direction
    const wasOppositeDirection = 
      (isBuy && cooldownData.lastDirection === 'sell') || 
      (!isBuy && cooldownData.lastDirection === 'buy');

    // Enforce cooldown if needed
    if (wasOppositeDirection && timeSinceLastClick < this.COOLDOWN_DURATION) {
      // Calculate remaining wait
      const remainingWait = Math.ceil((this.COOLDOWN_DURATION - timeSinceLastClick) / 1000);
      
      // Log warnings
      console.warn(`    ⏳ COOLDOWN ACTIVE: Cannot click ${buttonLabel} yet`);
      console.warn(`    ⏳ Last ${...} was ${Math.ceil(timeSinceLastClick / 1000)}s ago`);
      console.warn(`    ⏳ Must wait ${remainingWait} more second(s)...`);
      
      // Wait for cooldown to expire
      await this.sleep(this.COOLDOWN_DURATION - timeSinceLastClick + 100);
    }
  }
}
```

### 4. Click Recording Logic (Line 1331-1338)
```javascript
if (currencySymbol) {
  this.currencyClickCooldowns.set(currencySymbol, {
    lastClickTime: Date.now(),
    lastDirection: direction
  });
  console.log(`    🔥 Cooldown started for ${currencySymbol}: Next ${...} in 5 seconds`);
}
```

---

## Time Calculations

### Elapsed Time Calculation
```javascript
const timeSinceLastClick = Date.now() - cooldownData.lastClickTime;
```
- `Date.now()`: Current timestamp in milliseconds
- Subtraction gives milliseconds elapsed
- Example: 1703089239845 - 1703089234567 = 5278ms

### Remaining Wait Calculation
```javascript
const remainingWait = Math.ceil((this.COOLDOWN_DURATION - timeSinceLastClick) / 1000);
```
- `this.COOLDOWN_DURATION`: 5000ms
- `timeSinceLastClick`: Elapsed time in ms
- Division by 1000 converts to seconds
- `Math.ceil()` rounds up to show user-friendly seconds
- Example: (5000 - 2500) / 1000 = 2.5 → ceil = 3 seconds

### Sleep Duration
```javascript
await this.sleep(this.COOLDOWN_DURATION - timeSinceLastClick + 100);
```
- `this.COOLDOWN_DURATION - timeSinceLastClick`: Remaining milliseconds
- `+ 100`: 100ms buffer to ensure cooldown fully expires
- Example: 5000 - 2500 + 100 = 2600ms wait

---

## Behavior Matrix

| Scenario | Direction Change | Time < 5s | Time ≥ 5s | Behavior |
|----------|------------------|-----------|-----------|----------|
| First trade | N/A | N/A | N/A | Execute immediately |
| Same direction | No | Any | Any | Execute immediately |
| Opposite | Yes | Yes | N/A | Wait + Execute |
| Opposite | Yes | No | Yes | Execute immediately |

---

## Error Handling

### Missing Currency Symbol
If `currencySymbol` is undefined or null:
```javascript
if (currencySymbol) {
  // Cooldown logic skipped
  // Trade executes without cooldown protection
}
```
**Impact**: No cooldown enforced, but trade still executes

### Missing Cooldown Data
If first trade on a currency:
```javascript
const cooldownData = this.currencyClickCooldowns.get(currencySymbol);
if (cooldownData) {
  // Only executes if data exists
}
```
**Impact**: No wait, cooldown data created after first click

### Exception Handling
```javascript
try {
  // Cooldown logic
} catch (error) {
  console.warn(`⚠️  Error selecting trade type: ${error.message}`);
  return false;
}
```

---

## Performance Considerations

### Memory Usage
- **Per Currency**: ~150 bytes (2 properties)
- **100 currencies**: ~15 KB
- **1000 currencies**: ~150 KB
- **No cleanup needed**: Map overwrites previous data

### CPU Usage
- **Lookup**: O(1) - Map has constant time access
- **Comparison**: 2 string comparisons + 1 timestamp math
- **Impact**: Negligible (<1ms per trade)

### Timing Precision
- Uses JavaScript `Date.now()` - millisecond precision
- Sufficient for 5-second cooldown
- Small 100ms buffer accounts for execution variance

---

## Configuration Options

### Modifying Cooldown Duration
**File**: `f:\crypto-dashboard\backend\PuppeteerBotController.js`
**Line**: 167
**Current**: 5000ms (5 seconds)

```javascript
this.COOLDOWN_DURATION = 5000; // Adjust this value
```

**Examples**:
- 2000 = 2 seconds (aggressive)
- 3000 = 3 seconds (moderate)
- 5000 = 5 seconds (default)
- 10000 = 10 seconds (conservative)

### Disabling Cooldown Completely
```javascript
if (currencySymbol && this.COOLDOWN_DURATION > 0) {
  // Cooldown check...
}
```

---

## Debugging Tips

### Log Output Interpretation

**Successful BUY:**
```
✅ Trade executed successfully!
🔥 Cooldown started for EUR/USD: Next SELL in 5 seconds
```
- Cooldown created for EUR/USD
- Next SELL must wait 5 seconds

**Waiting for Cooldown:**
```
⏳ COOLDOWN ACTIVE: Cannot click SELL yet
⏳ Last BUY was 2s ago
⏳ Must wait 3 more second(s) before clicking SELL
⏳ Waiting 3s to respect cooldown...
```
- Previous BUY was 2 seconds ago
- Must wait 3 more seconds
- Now sleeping for 3000ms

**After Cooldown Expires:**
```
✅ Trade executed successfully!
🔥 Cooldown started for EUR/USD: Next BUY in 5 seconds
```
- No waiting occurred (cooldown expired)
- New cooldown created

### Checking Cooldown State Programmatically
```javascript
// In console or debug code:
console.log(this.currencyClickCooldowns);

// Output:
Map(2) {
  'EUR/USD' => { lastClickTime: 1703089239845, lastDirection: 'buy' },
  'GBP/USD' => { lastClickTime: 1703089235123, lastDirection: 'sell' }
}
```

---

## Testing Edge Cases

### Edge Case 1: Very Rapid Clicks
```
Time 0ms:  BUY EUR/USD ✅
Time 50ms: SELL EUR/USD ⏳ (waits 4950ms)
Time 5000ms: SELL EUR/USD ✅
```

### Edge Case 2: Network Delay
```
Request at 0ms
Arrives at 100ms
Cooldown check still works (uses server time)
```

### Edge Case 3: Browser Tab Inactive
```
JavaScript execution pauses, but Date.now() is accurate
Cooldown resumes when tab becomes active
```

### Edge Case 4: Server Restart
```
Cooldown data is in-memory
Lost on server restart
First trade after restart has no cooldown data
```

---

## Future Enhancements

### Persistent Cooldowns
Store cooldown data in database:
```javascript
// Save to DB on click
await db.saveCooldown(currencySymbol, { lastClickTime, lastDirection });

// Load on startup
const cooldownData = await db.loadCooldown(currencySymbol);
```

### Configurable Per-Currency Cooldowns
```javascript
this.currencyCooldownDurations = {
  'EUR/USD': 5000,
  'GBP/USD': 3000,
  'USD/JPY': 10000
};
```

### Cooldown Notifications
```javascript
// Notify UI when cooldown is active
this.emit('cooldownActive', {
  currency: currencySymbol,
  remainingSeconds: 3
});
```

### Analytics
```javascript
// Track cooldown triggers
this.cooldownStats = {
  'EUR/USD': { triggers: 5, totalWaitTime: 15000 }
};
```

---

## Related Code References

- **Method**: `selectTradeType()` - Line 1263
- **Caller**: `executeTrade()` - Line 754
- **Constructor**: Line 83-168
- **Sleep function**: Used for delays (defined elsewhere in controller)
- **Console output**: Multiple console.log/warn statements for logging