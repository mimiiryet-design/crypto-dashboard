# IQCent Time Dropdown Selection Fix

## Problem
The bot was **skipping the time dropdown selection** and jumping straight to clicking the UP/DOWN button. This meant trades always executed with whatever time was already selected, ignoring the adaptive duration calculation.

## Solution Implemented

### New Flow (Correct)
```
Step 1: Select currency
Step 1.75: ✅ NEW - Select time duration from dropdown
Step 2: Click UP/DOWN button
Step 3: Verify trade execution
```

### Architecture

#### Frontend (BotControlService.js)
1. **Duration Calculation** (already existed)
   - `calculateFallbackDuration(confidence)` - converts confidence to base duration
   - Returns: 5s (low), 10s (medium), or 30s (high)

2. **Duration Snapping** (already existed)
   - `snapToAvailableDuration(seconds)` - snaps to closest IQCent option
   - Available: [5, 10, 15, 30]

3. **Signal Handlers** (FIXED)
   - Both `handleIQCentSignal()` and `handleInfiniteMonitorSignal()` now ensure snapping
   - Send `durationSeconds` in request body to backend

#### Backend API (server.js)
- Receives `durationSeconds` from request body
- Passes to `botController.executeTrade()` as `expirySeconds` parameter

#### Puppeteer Bot (PuppeteerBotController.js)
1. **NEW METHOD: `selectTimeFromDropdown(expirySeconds)`**
   - Located at line 1366
   - Snaps duration to [5, 10, 15, 30]
   - Finds time dropdown using multiple selector strategies
   - Clicks to open
   - Finds matching option by pattern matching:
     - "5", "5S", "5 SECONDS", "5 S"
     - "10", "10S", "10 SECONDS", etc.
   - Clicks the matching option
   - Fallback: clicks first available option

2. **Integration: Step 1.75 in `executeTrade()`**
   - Added at line 752
   - Called between trade type validation and UP/DOWN button click
   - Includes error handling: continues even if selection fails

## Console Output Example

```
1️⃣.7️⃣5️⃣  Selecting time duration...
  [Time] Snapping 24s to available option: 15s
  [Time] Found dropdown with selector: [class*="dropdown"]
  [Time] Clicking dropdown to open options...
  [Time] Found 6 time options, looking for 15s...
  [Time] ✅ Found matching option: "15 SECONDS"
  ✅ Time duration selected successfully
```

## Snapping Examples

| Input | Snapped To | Reason |
|-------|-----------|--------|
| 8s | 10s | Closest available |
| 24s | 15s | Closer than 30s |
| 39s | 30s | Closest available |
| 5s | 5s | Already exact |
| 6s | 5s | Closer than 10s |

## Code Changes Summary

### File: `backend/PuppeteerBotController.js`
- **NEW METHOD** (lines 1361-1474): `selectTimeFromDropdown(expirySeconds)`
  - Snaps duration to available options
  - Multi-strategy dropdown detection
  - Pattern-matching for time options
  - Fallback handling

- **MODIFIED** (lines 752-768): `executeTrade()` method
  - Added Step 1.75 between validation and button click
  - Calls `selectTimeFromDropdown(expirySeconds)`
  - Includes error handling

- **DEPRECATED** (lines 1476+): `handleTradeConfirmationModal()` 
  - This method is no longer needed
  - IQCent has no modal after BUY/SELL click
  - Can be removed in future cleanup

### File: `src/services/BotControlService.js`
- **FIXED** (lines 348-351): `handleIQCentSignal()`
  - Now snaps fallback calculated duration
  - Changed from direct assignment to snapped value

## Testing Checklist

- [ ] Bot selects currency correctly
- [ ] Bot finds time dropdown element
- [ ] Dropdown opens when clicked
- [ ] Bot finds correct time option (5s/10s/15s/30s)
- [ ] Time option is clicked and selected
- [ ] UP/DOWN button clicked after time selection
- [ ] Trade executes with correct duration

## Duration Calculation Flow

```
Signal Confidence
      ↓
calculateFallbackDuration()  →  Base duration (5/10/30)
      ↓
snapToAvailableDuration()    →  Snapped to [5,10,15,30]
      ↓
Send to backend as durationSeconds
      ↓
Backend passes to executeTrade(expirySeconds)
      ↓
selectTimeFromDropdown(expirySeconds)
      ↓
Find and click matching option
      ↓
Click UP/DOWN button
```

## Error Handling

- If dropdown not found: warning logged, trade proceeds with whatever time is already selected
- If matching option not found: logs warning, tries first available option
- If all methods fail: returns false but trade still proceeds (may execute with default)
- Console logging at each step for debugging

## Future Enhancements

1. Add screenshot capture on failure for debugging
2. Add retry logic if dropdown click fails
3. Add XPath-based selectors if CSS selectors fail
4. Store successful selector patterns for faster future matches
5. Add customizable timeout values

## Files Modified

1. ✅ `backend/PuppeteerBotController.js` - Added dropdown selection method and integration
2. ✅ `src/services/BotControlService.js` - Fixed duration snapping in fallback case

## Related Files (No Changes Needed)

- `backend/server.js` - Already receives and passes durationSeconds correctly
- `src/services/ComprehensiveScalpSystem.js` - Already calculates durations correctly