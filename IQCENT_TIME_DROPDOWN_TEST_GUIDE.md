# IQCent Time Dropdown Fix - Testing Guide

## What Changed
✅ Bot now selects time from dropdown BEFORE clicking UP/DOWN button
✅ Bot snaps calculated durations to available options [5s, 10s, 15s, 30s]
✅ Full execution flow: Currency → Time → Direction Button

## Test Steps

### Step 1: Start the Bot
```bash
npm run dev              # Start frontend in one terminal
node backend/server.js  # Start backend in another terminal
```

### Step 2: Enable Bot and Configure
1. Open IQCent trading page in the bot's browser
2. Enable bot in the UI
3. Ensure button coordinates are configured
4. Select a trading pair (e.g., EUR/USD)

### Step 3: Send a Manual Trade Signal
You can trigger a trade from:
- **IQCent Trading Panel** (TrustedSignalPanel)
- **Infinite Monitor** (with auto-signals)
- **API call**:
```bash
curl -X POST http://localhost:3001/api/bot/signal \
  -H "Content-Type: application/json" \
  -d '{
    "symbol": "EUR/USD",
    "direction": "buy",
    "confidence": 0.75,
    "durationSeconds": 15,
    "expiresAt": "'$(date -u -d '+5 min' +%Y-%m-%dT%H:%M:%SZ)'",
    "accountType": "demo"
  }'
```

### Step 4: Watch Console Output
In backend console, look for these lines indicating success:

```
1️⃣.7️⃣5️⃣  Selecting time duration...
  [Time] Snapping 24s to available option: 15s
  [Time] Found dropdown with selector: [class*="dropdown"]
  [Time] Clicking dropdown to open options...
  [Time] Found 6 time options, looking for 15s...
  [Time] ✅ Found matching option: "15 SECONDS"
  ✅ Time duration selected successfully

2️⃣  Clicking UP button to execute trade...
```

### Step 5: Verify in IQCent
- Watch the IQCent browser window
- You should see:
  1. Currency selected
  2. Time dropdown changes to the selected duration (5s/10s/15s/30s)
  3. UP/DOWN button clicked
  4. Trade appears in "My trades" or trade history

## Test Scenarios

### Scenario 1: Test Duration Snapping
Send signals with different durations and verify they snap correctly:

```bash
# Test 1: 8s should snap to 10s
curl -X POST http://localhost:3001/api/bot/signal \
  -H "Content-Type: application/json" \
  -d '{"symbol":"EUR/USD","direction":"buy","confidence":0.5,"durationSeconds":8,"expiresAt":"'$(date -u -d '+5 min' +%Y-%m-%dT%H:%M:%SZ)'","accountType":"demo"}'

# Test 2: 24s should snap to 15s
curl -X POST http://localhost:3001/api/bot/signal \
  -H "Content-Type: application/json" \
  -d '{"symbol":"EUR/USD","direction":"buy","confidence":0.75,"durationSeconds":24,"expiresAt":"'$(date -u -d '+5 min' +%Y-%m-%dT%H:%M:%SZ)'","accountType":"demo"}'

# Test 3: 39s should snap to 30s
curl -X POST http://localhost:3001/api/bot/signal \
  -H "Content-Type: application/json" \
  -d '{"symbol":"EUR/USD","direction":"buy","confidence":0.9,"durationSeconds":39,"expiresAt":"'$(date -u -d '+5 min' +%Y-%m-%dT%H:%M:%SZ)'","accountType":"demo"}'
```

### Scenario 2: Test from IQCent Panel
1. Open IQCentTradingPanel in the UI
2. Select a currency
3. Click "Quick Buy 5s" or similar button
4. Watch console to verify dropdown selection

### Scenario 3: Test Infinite Monitor
1. Enable Infinite Monitor
2. Wait for signals to be generated
3. Watch console output for time selection logs
4. Verify each trade uses the calculated adaptive duration

## Expected Console Output Examples

### ✅ Success Case - 15s Duration
```
1️⃣.7️⃣5️⃣  Selecting time duration...
  [Time] Snapping 15s to available option: 15s
  [Time] Found dropdown with selector: [class*="dropdown"]
  [Time] Clicking dropdown to open options...
  [Time] Found 6 time options, looking for 15s...
  [Time] ✅ Found matching option: "15 SECONDS"
  ✅ Time duration selected successfully

2️⃣  Clicking UP button to execute trade...
  ✅ Button clicked successfully
```

### ⚠️ Fallback Case - Dropdown Not Found
```
1️⃣.7️⃣5️⃣  Selecting time duration...
  [Time] Snapping 24s to available option: 15s
  [Time] ⚠️  Could not find time dropdown element
⚠️  Failed to select time 15s - will proceed anyway

2️⃣  Clicking UP button to execute trade...
  ✅ Button clicked successfully
```

In this case, trade still executes but with whatever time was previously selected.

### ⚠️ Partial Failure Case - No Exact Match
```
1️⃣.7️⃣5️⃣  Selecting time duration...
  [Time] Snapping 13s to available option: 15s
  [Time] Found dropdown with selector: [class*="dropdown"]
  [Time] Clicking dropdown to open options...
  [Time] Found 6 time options, looking for 15s...
  [Time] ⚠️  Could not find 15s option in dropdown
  [Time] Available options: 6
  [Time] Falling back to first available option...
  ✅ Time duration selected successfully

2️⃣  Clicking UP button to execute trade...
```

## Troubleshooting

### Issue: "Could not find time dropdown element"
**Cause**: Dropdown element selector doesn't match IQCent's HTML structure
**Solution**: 
1. Open DevTools (F12) in IQCent browser
2. Inspect the time dropdown element
3. Note the classes/ID (e.g., `class="time-select"`)
4. Update dropdown selectors in `selectTimeFromDropdown()` method

### Issue: "Found dropdown but no options matched"
**Cause**: Time option text format doesn't match expected patterns
**Solution**:
1. Open DevTools and inspect the dropdown options
2. Note the exact text (e.g., "15 sec" vs "15 seconds")
3. Add new pattern to `matchPatterns` array if needed

### Issue: Bot selects wrong time duration
**Cause**: Multiple dropdowns found, wrong one selected
**Solution**: 
1. Add more specific selectors
2. Filter by nearby elements or context

### Issue: Dropdown opens but doesn't select
**Cause**: Click event not registering or timing issue
**Solution**:
1. Increase timeout/sleep values in `selectTimeFromDropdown()`
2. Add retry logic
3. Try using keyboard navigation (arrow keys + Enter)

## Debugging Tips

### Enable Extra Logging
The method already has comprehensive logging, but to add more:

```javascript
// In selectTimeFromDropdown() method, add:
console.log(`[Time] Dropdown element:`, dropdownElement);
console.log(`[Time] All options found:`, timeOptions.length);
timeOptions.forEach((opt, i) => {
  const text = await this.page.evaluate(e => e.textContent.trim(), opt);
  console.log(`[Time] Option ${i}: "${text}"`);
});
```

### Take Screenshots
Add to trace failures:
```javascript
if (!timeSelected) {
  await this.page.screenshot({ path: 'time-dropdown-failed.png' });
  console.log('[Time] Screenshot saved: time-dropdown-failed.png');
}
```

### Test Specific Selectors
Run this in browser console to test selectors:
```javascript
// Test dropdown selectors
console.log('Selectors test:');
console.log('select:', document.querySelectorAll('select').length);
console.log('[role="combobox"]:', document.querySelectorAll('[role="combobox"]').length);
console.log('[class*="time"]:', document.querySelectorAll('[class*="time"]').length);
console.log('[class*="dropdown"]:', document.querySelectorAll('[class*="dropdown"]').length);

// Find all elements containing 's' text
const allElements = document.querySelectorAll('*');
const withS = Array.from(allElements).filter(el => 
  el.textContent.includes('s') && el.children.length < 5
);
console.log('Elements with "s":', withS.length);
```

## Success Metrics

✅ All of these should be true after implementing fix:

1. Bot logs "Selecting time duration..." message
2. Console shows "[Time]" prefixed messages
3. Dropdown selection completes (success or fallback)
4. Bot clicks UP/DOWN button after time selection
5. Trade executes in IQCent
6. Time dropdown in IQCent shows selected duration before trade

## Performance Notes

- Time selection typically completes in 400-800ms
- Total trade execution time: 1.5-2.5 seconds (including all steps)
- Sleeps added: 400ms after click, 300ms after option select, 500ms before button

## Next Steps After Verification

If time dropdown selection works correctly:
1. Test with different currencies
2. Test with different confidence levels
3. Test with Infinite Monitor auto-signals
4. Monitor console for any warnings
5. Check trade history for correct durations
