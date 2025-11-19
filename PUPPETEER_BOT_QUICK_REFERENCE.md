# Puppeteer Bot - Quick Reference Card

## 🚀 Quick Start

```javascript
import sharedBotManager from './services/SharedPuppeteerBot.js';

// Initialize
await sharedBotManager.initialize();

// Check status
const status = sharedBotManager.getStatus();
if (status.operational) {
  // Ready to trade
}

// Process signal
const result = await sharedBotManager.getInstance()
  .processSignal({ symbol: 'EUR/USD', direction: 'buy' });

// Cleanup on close
await sharedBotManager.close();
```

---

## 📊 Bot States

| State | Meaning | Action |
|-------|---------|--------|
| `disconnected` | No backend connection | Wait/Retry |
| `connected` | Connected, not initialized | Initialize bot |
| `initializing` | Initialization in progress | Wait |
| `ready` | ✅ Ready for trading | Trade! |
| `crashed` | Bot crashed | Auto-recovery starts |
| `recovering` | Recovery in progress | Wait |

---

## ✨ Check Bot Status

```javascript
const bot = sharedBotManager.getInstance();

// Current state
bot.getState();  // Returns: 'ready', 'crashed', etc.

// Is operational?
bot.isOperational();  // true/false

// Full status
sharedBotManager.getStatus();
// Returns: { initialized, operational, state, message }

// Diagnostics
bot.getDiagnostics();
// Returns: { state, isConnected, botReady, recoveryAttempts, ... }
```

---

## ⚙️ Configuration Options

```javascript
const options = {
  connectionTimeout: 5000,              // Connection check timeout
  initTimeout: 60000,                   // Initialization timeout
  healthCheckTimeout: 5000,             // Health check timeout
  tradeTimeout: 30000,                  // Trade execution timeout
  maxRecoveryAttempts: 3,               // Max recovery tries
  recoveryDelayMs: 2000,                // Initial recovery delay
  recoveryBackoffMultiplier: 1.5        // Exponential backoff
};

await sharedBotManager.initialize(options);
```

---

## 🔔 Event Listeners

```javascript
const bot = sharedBotManager.getInstance();

// Recovery success
bot.onRecoverySuccess(() => {
  console.log('✅ Bot recovered');
});

// Recovery failure
bot.onRecoveryFailed((error) => {
  console.error('❌ Recovery failed:', error.message);
});

// Listen to all events
const unsubscribe = sharedBotManager.addListener((event) => {
  console.log('Bot event:', event.type, event.state);
  
  // event.type can be:
  // - 'initialized'
  // - 'recovery_success'
  // - 'recovery_failed'
  // - 'initialization_error'
  // - 'closed'
  // - 'close_error'
});

// Stop listening
unsubscribe();
```

---

## 📡 API Methods

### Initialize
```javascript
await sharedBotManager.initialize(options);
// Returns: true on success
// Throws: Error on failure (unless fallback enabled)
```

### Execute Trade
```javascript
const result = await bot.executeTrade(
  'BUY',              // direction
  'EUR/USD',          // symbol
  3,                  // tradeSize (%)
  300,                // expirySeconds
  'demo'              // accountType
);
```

### Process Signal
```javascript
const result = await bot.processSignal({
  symbol: 'EUR/USD',
  direction: 'buy',
  tradeDirection: 'buy',
  confidence: 0.85,
  durationMs: 300000,
  expiresAt: new Date(Date.now() + 300000).toISOString()
}, 'demo');
```

### Get Account Balance
```javascript
const balance = await bot.getAccountBalance();
// Returns: 1000 (or actual balance from backend)
```

### Get Available Currencies
```javascript
const currencies = await bot.getAvailableCurrencies();
// Returns: ['EUR/USD', 'GBP/USD', 'USD/JPY']
```

### Get Status
```javascript
const status = await bot.getStatus();
// Returns: { status: 'ready', ... }
```

### Close Bot
```javascript
await sharedBotManager.close();
// Cleans up all resources
```

---

## 🛡️ Error Handling

```javascript
try {
  await sharedBotManager.initialize();
} catch (error) {
  console.error('Init failed:', error.message);
  
  // Check if fallback available
  const status = sharedBotManager.getStatus();
  if (status.inFallback) {
    console.log('Running in fallback mode');
  }
}

// Listen for recovery failures
bot.onRecoveryFailed((error) => {
  console.error('Recovery failed:', error.message);
  // Show user message, disable trading, etc.
});
```

---

## 🧹 Resource Cleanup

```javascript
// Automatic cleanup on:
// - Page close/reload
// - Browser tab close
// - Visibility change

// Manual cleanup
await sharedBotManager.close();

// What gets cleaned:
// - All pending fetch requests
// - All timeouts
// - All event listeners
// - Bot state reset
```

---

## 🔍 Debugging

```javascript
// Get full diagnostics
const diag = bot.getDiagnostics();
console.table(diag);

// Check specific state
console.log('State:', bot.getState());
console.log('Connected:', bot.isConnected);
console.log('Bot Ready:', bot.botReady);
console.log('In Fallback:', bot.inFallback);
console.log('Operational:', bot.isOperational());

// Check pending requests
console.log('Pending requests:', diag.pendingRequests);

// Check recovery
console.log('Recovery attempts:', diag.recoveryAttempts);
console.log('Last recovery:', diag.lastRecoveryTime);
```

---

## 📊 Monitoring Example

```jsx
function BotMonitor() {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    // Refresh status every second
    const interval = setInterval(() => {
      setStatus(sharedBotManager.getStatus());
    }, 1000);

    // Listen to events
    const unsubscribe = sharedBotManager.addListener((event) => {
      console.log('Bot event:', event.type);
      setStatus(sharedBotManager.getStatus());
    });

    return () => {
      clearInterval(interval);
      unsubscribe();
    };
  }, []);

  if (!status) return <div>Loading...</div>;

  return (
    <div>
      <p>State: {status.state}</p>
      <p>Status: {status.operational ? '✅ Ready' : '❌ Not Ready'}</p>
      <p>Fallback: {status.inFallback ? '⚠️ Yes' : '✔️ No'}</p>
      <p>Message: {status.message}</p>
    </div>
  );
}
```

---

## 🚨 Common Issues

### Issue: Bot stays in `initializing` state
**Solution**: Check timeout settings
```javascript
const options = { initTimeout: 120000 }; // Increase to 2 min
await sharedBotManager.initialize(options);
```

### Issue: Frequent recovery attempts
**Solution**: Adjust recovery settings
```javascript
const options = {
  recoveryDelayMs: 5000,      // Longer initial delay
  recoveryBackoffMultiplier: 2 // Faster backoff
};
```

### Issue: Backend unavailable
**Solution**: Ensure backend is running, handle errors gracefully
```javascript
try {
  await sharedBotManager.initialize();
} catch (error) {
  if (error.message.includes('Cannot connect to backend')) {
    console.error('Start backend with: npm run bot:start');
    showErrorNotification('Trading bot unavailable');
  }
}
```

### Issue: Memory leaks on long sessions
**Solution**: Cleanup happens automatically
```javascript
// Just make sure close() is called on app close
window.addEventListener('beforeunload', () => {
  sharedBotManager.close();
});
```

---

## 📋 Checklist Before Deployment

- [ ] Backend service running (`npm run bot:start`)
- [ ] Recovery events properly handled
- [ ] Cleanup happens on page close
- [ ] Timeouts appropriate for network
- [ ] Error messages user-friendly
- [ ] Diagnostics logged on errors
- [ ] Page unload cleanup verified
- [ ] Error handling for backend unavailability

---

## 🎯 Best Practices

✅ **Do:**
- Use `sharedBotManager` (singleton pattern)
- Check `isOperational()` before trading
- Listen to recovery events
- Set appropriate timeouts
- Keep backend service running
- Call `close()` on app close
- Handle errors gracefully

❌ **Don't:**
- Create multiple `PuppeteerBotClient` instances
- Ignore backend connection errors
- Set timeouts too short (<5 seconds)
- Forget cleanup on page unload
- Assume bot is operational without checking

---

## 🔗 Related Files

- `src/services/PuppeteerBotClient.js` - Core client
- `src/services/SharedPuppeteerBot.js` - Singleton manager
- `src/services/PuppeteerScreenScanner.js` - Adapter
- `PUPPETEER_BOT_IMPROVEMENTS.md` - Full documentation