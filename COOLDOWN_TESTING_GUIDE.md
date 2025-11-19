# 5-Second Cooldown Testing Guide

## How to Test the Implementation

### Setup
1. Start the Puppeteer bot with your normal startup command
2. Ensure you have credentials configured and the bot is initialized
3. Have the browser console open to monitor logs

### Test Case 1: Same Direction Clicks (Should Execute Immediately)
**Goal**: Verify that clicking the same direction twice doesn't trigger cooldown

**Steps**:
1. Generate a BUY signal for EUR/USD
2. Wait for trade to complete
3. Immediately generate another BUY signal for the same currency (EUR/USD)

**Expected Behavior**:
- Both BUY trades execute without delays
- No cooldown messages appear in logs
- Both trades should show in history within seconds

**Log Output**:
```
✅ Trade executed successfully!
✅ Trade executed successfully!
(No ⏳ COOLDOWN messages)
```

---

### Test Case 2: Opposite Direction Clicks (Should Enforce Cooldown)
**Goal**: Verify that clicking opposite directions triggers the 5-second wait

**Steps**:
1. Generate a BUY signal for EUR/USD
2. Wait ~2 seconds
3. Generate a SELL signal for the same currency (EUR/USD)

**Expected Behavior**:
- First BUY executes immediately with "🔥 Cooldown started" message
- SELL command waits ~3-4 seconds
- Multiple warning messages appear about remaining wait time
- SELL eventually executes after cooldown expires

**Log Output**:
```
[First Trade - BUY]
✅ Trade executed successfully!
🔥 Cooldown started for EUR/USD: Next SELL in 5 seconds

[Second Trade - SELL - waits]
⏳ COOLDOWN ACTIVE: Cannot click SELL yet
⏳ Last BUY was 2s ago
⏳ Must wait 3 more second(s) before clicking SELL
⏳ Waiting 3s to respect cooldown...

[After wait completes]
✅ Trade executed successfully!
🔥 Cooldown started for EUR/USD: Next BUY in 5 seconds
```

---

### Test Case 3: Different Currencies (Should Execute Immediately)
**Goal**: Verify that different currencies have independent cooldowns

**Steps**:
1. Generate a BUY signal for EUR/USD
2. Wait ~1 second
3. Generate a SELL signal for GBP/USD (different currency)

**Expected Behavior**:
- BUY on EUR/USD executes with cooldown started
- SELL on GBP/USD executes immediately (no wait)
- Two separate cooldown tracking messages show different currencies

**Log Output**:
```
[First Trade - BUY on EUR/USD]
✅ Trade executed successfully!
🔥 Cooldown started for EUR/USD: Next SELL in 5 seconds

[Second Trade - SELL on GBP/USD - no wait]
✅ Trade executed successfully!
🔥 Cooldown started for GBP/USD: Next BUY in 5 seconds
```

---

### Test Case 4: After Cooldown Expires (Should Execute Immediately)
**Goal**: Verify that trades execute immediately after 5+ seconds have passed

**Steps**:
1. Generate a BUY signal for EUR/USD
2. Wait 5+ seconds
3. Generate a SELL signal for the same currency (EUR/USD)

**Expected Behavior**:
- BUY executes and starts cooldown
- SELL waits a moment (for JavaScript timing)
- SELL executes immediately without the long wait message
- No "⏳ COOLDOWN ACTIVE" warnings appear

**Log Output**:
```
[First Trade - BUY]
✅ Trade executed successfully!
🔥 Cooldown started for EUR/USD: Next SELL in 5 seconds

[Wait 5+ seconds...]

[Second Trade - SELL - executes immediately]
✅ Trade executed successfully!
🔥 Cooldown started for EUR/USD: Next BUY in 5 seconds
```

---

## What to Look for in the Logs

### ✅ Good Signs
- `🔥 Cooldown started for [CURRENCY]` appears after each trade
- Opposite direction trades after <5 seconds show `⏳ COOLDOWN ACTIVE` warnings
- Wait time message shows accurate remaining seconds
- Trades execute successfully on both sides of cooldown period

### ⚠️ Potential Issues
- If `🔥 Cooldown started` doesn't appear → currency symbol might not be passed correctly
- If trades execute immediately for opposite direction within 5 seconds → cooldown check might not be working
- If wait time shows negative values → there might be a timing calculation issue

---

## Console Monitoring Tips

### Filter Logs for Cooldown Events
In browser console, you can search for:
- `"🔥"` - to find all cooldown recordings
- `"⏳"` - to find all cooldown waits
- `"Cooldown"` - to find related messages

### Timestamps
Each console log has a timestamp. You can verify:
1. First trade time: `00:00`
2. Second trade attempt time: `00:02`
3. Actual execution time: `00:05` (shows 3-second wait)

---

## Adjusting the Cooldown Duration

If you need to test with a different cooldown duration:

1. Edit `f:\crypto-dashboard\backend\PuppeteerBotController.js`
2. Find line ~167: `this.COOLDOWN_DURATION = 5000;`
3. Change to desired milliseconds:
   - 2000 = 2 seconds
   - 3000 = 3 seconds
   - 10000 = 10 seconds
4. Restart the bot

---

## Verification Checklist

- [ ] BUY + BUY on same currency: Both execute immediately
- [ ] BUY + SELL on same currency: Second waits ~5 seconds
- [ ] BUY on EUR/USD + SELL on GBP/USD: Both execute immediately
- [ ] BUY + wait 5+ sec + SELL: Both execute immediately
- [ ] Console shows `🔥` message after each trade
- [ ] Console shows `⏳` messages during cooldown wait
- [ ] Log shows accurate remaining seconds

---

## Troubleshooting

### Issue: Trades not waiting between opposite directions
**Solution**: Check that `iqcentSymbol` is being passed to `selectTradeType()` at line 754

### Issue: Currency symbol showing as undefined in logs
**Solution**: Verify the symbol mapping in constructor matches your currencies

### Issue: Cooldown messages not appearing
**Solution**: Restart the bot to ensure new code is loaded

### Issue: Wait time is incorrect
**Solution**: Check system clock is accurate; cooldown uses `Date.now()`

---

## Real-World Usage Scenario

When trading multiple currencies:
```
00:00 - BUY EUR/USD ✅ (cooldown starts)
00:01 - BUY GBP/USD ✅ (different currency, no wait)
00:02 - SELL EUR/USD ⏳ (waits 3 seconds - different direction)
00:05 - SELL EUR/USD ✅ (executes after wait)
00:06 - BUY EUR/USD ✅ (cooldown expired, executes immediately)
```

This prevents accidental conflicting trades on the same currency while allowing normal operations across different currencies.