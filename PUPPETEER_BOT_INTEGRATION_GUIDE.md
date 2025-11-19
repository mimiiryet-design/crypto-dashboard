# Puppeteer Bot - Integration Guide

This guide shows how to integrate the improved Puppeteer bot into your React components.

---

## 📦 Setup in App.jsx

```jsx
import { useEffect } from 'react';
import sharedBotManager from './services/SharedPuppeteerBot.js';

export default function App() {
  useEffect(() => {
    // Initialize bot on app mount
    const initBot = async () => {
      try {
        console.log('🚀 Initializing Puppeteer bot...');
        
        const options = {
          enableFallback: true,
          connectionTimeout: 5000,
          initTimeout: 60000
        };
        
        await sharedBotManager.initialize(options);
        console.log('✅ Bot initialized');
        
      } catch (error) {
        console.error('❌ Bot init failed:', error.message);
        // App continues in fallback mode if enabled
      }
    };

    initBot();

    // Cleanup on app close (automatic via lifecycle manager)
    return () => {
      // Optional: manual cleanup if needed
      // await sharedBotManager.close();
    };
  }, []);

  return (
    <div className="app">
      <BotStatusMonitor />
      {/* Your other components */}
    </div>
  );
}
```

---

## 📊 Status Monitor Component

```jsx
import { useState, useEffect } from 'react';
import sharedBotManager, { BOT_STATES } from './services/SharedPuppeteerBot.js';

export function BotStatusMonitor() {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    // Get initial status
    setStatus(sharedBotManager.getStatus());

    // Listen to bot events
    const unsubscribe = sharedBotManager.addListener((event) => {
      console.log('🔔 Bot event:', event.type);
      setStatus(sharedBotManager.getStatus());
    });

    return unsubscribe;
  }, []);

  if (!status) return null;

  const getStatusColor = () => {
    if (status.inFallback) return 'warning';
    if (status.operational) return 'success';
    return 'error';
  };

  const getStatusIcon = () => {
    if (status.inFallback) return '⚠️';
    if (status.operational) return '✅';
    return '❌';
  };

  return (
    <div className={`bot-status ${getStatusColor()}`}>
      {getStatusIcon()} {status.message}
    </div>
  );
}
```

---

## 🎯 Trading Component with Bot Integration

```jsx
import { useState } from 'react';
import sharedBotManager from './services/SharedPuppeteerBot.js';

export function TradingPanel() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastTrade, setLastTrade] = useState(null);

  const handleTrade = async (direction, symbol) => {
    try {
      setLoading(true);
      setError(null);

      // Get bot instance
      const bot = sharedBotManager.getInstance();

      // Check if operational
      if (!bot.isOperational()) {
        throw new Error(`Bot not ready (state: ${bot.getState()})`);
      }

      console.log(`📊 Executing ${direction} trade for ${symbol}`);

      // Execute trade
      const result = await bot.executeTrade(
        direction,
        symbol,
        3,           // 3% trade size
        300,         // 5 minutes
        'demo'       // demo account
      );

      setLastTrade({
        symbol,
        direction,
        timestamp: new Date().toLocaleTimeString(),
        fallback: result.fallback || false,
        status: result.success ? '✅' : '❌'
      });

      console.log('✅ Trade executed:', result);

    } catch (err) {
      console.error('❌ Trade failed:', err.message);
      setError(err.message);

      // Show fallback notice if applicable
      const status = sharedBotManager.getStatus();
      if (status.inFallback) {
        setError(err.message + ' (Fallback mode)');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="trading-panel">
      <h2>Trading</h2>

      {error && <div className="error">{error}</div>}

      {lastTrade && (
        <div className="last-trade">
          {lastTrade.status} {lastTrade.symbol} {lastTrade.direction}
          {lastTrade.fallback && ' (Simulated)'}
        </div>
      )}

      <button
        onClick={() => handleTrade('BUY', 'EUR/USD')}
        disabled={loading}
      >
        {loading ? 'Processing...' : 'Buy EUR/USD'}
      </button>

      <button
        onClick={() => handleTrade('SELL', 'EUR/USD')}
        disabled={loading}
      >
        {loading ? 'Processing...' : 'Sell EUR/USD'}
      </button>
    </div>
  );
}
```

---

## 🔔 Recovery Monitoring Component

```jsx
import { useEffect, useState } from 'react';
import sharedBotManager from './services/SharedPuppeteerBot.js';

export function RecoveryMonitor() {
  const [recoveryEvents, setRecoveryEvents] = useState([]);
  const [autoRecoveryActive, setAutoRecoveryActive] = useState(false);

  useEffect(() => {
    const bot = sharedBotManager.getInstance();

    // Success callback
    bot.onRecoverySuccess(() => {
      console.log('🎉 Auto-recovery successful!');
      setRecoveryEvents(prev => [
        ...prev,
        {
          type: 'success',
          timestamp: new Date().toLocaleTimeString(),
          message: 'Connection restored'
        }
      ]);
      setAutoRecoveryActive(false);
    });

    // Failure callback
    bot.onRecoveryFailed((error) => {
      console.error('Recovery failed:', error.message);
      setRecoveryEvents(prev => [
        ...prev,
        {
          type: 'failed',
          timestamp: new Date().toLocaleTimeString(),
          message: error.message
        }
      ]);
      setAutoRecoveryActive(false);
    });

    // Listen for recovery start
    const unsubscribe = sharedBotManager.addListener((event) => {
      if (event.type === 'recovery_success') {
        setAutoRecoveryActive(false);
      }
      if (event.type === 'recovery_failed') {
        setAutoRecoveryActive(false);
      }
    });

    return unsubscribe;
  }, []);

  // Keep only last 10 events
  const displayEvents = recoveryEvents.slice(-10);

  return (
    <div className="recovery-monitor">
      <h3>Recovery Events</h3>

      {autoRecoveryActive && (
        <div className="recovery-active">🔄 Auto-recovery in progress...</div>
      )}

      <div className="events-list">
        {displayEvents.map((event, i) => (
          <div key={i} className={`event ${event.type}`}>
            <span className="time">{event.timestamp}</span>
            <span className="message">{event.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
```

---

## 🧪 Testing Component

```jsx
import { useState } from 'react';
import sharedBotManager from './services/SharedPuppeteerBot.js';

export function BotTestPanel() {
  const [results, setResults] = useState([]);

  const runTest = async (testName, testFn) => {
    const start = Date.now();
    try {
      console.log(`🧪 Running: ${testName}`);
      await testFn();
      const duration = Date.now() - start;
      
      setResults(prev => [
        { name: testName, status: '✅ PASS', duration: `${duration}ms` },
        ...prev
      ]);
      console.log(`✅ ${testName} passed (${duration}ms)`);
    } catch (error) {
      const duration = Date.now() - start;
      
      setResults(prev => [
        { 
          name: testName, 
          status: '❌ FAIL', 
          error: error.message,
          duration: `${duration}ms`
        },
        ...prev
      ]);
      console.error(`❌ ${testName} failed:`, error.message);
    }
  };

  const testConnectionCheck = async () => {
    const bot = sharedBotManager.getInstance();
    const connected = await bot.checkConnection();
    if (!connected) throw new Error('Connection check failed');
  };

  const testBotStatus = async () => {
    const status = sharedBotManager.getStatus();
    if (!status) throw new Error('Could not get status');
    console.log('Status:', status);
  };

  const testDiagnostics = async () => {
    const bot = sharedBotManager.getInstance();
    const diag = bot.getDiagnostics();
    if (!diag.state) throw new Error('No state in diagnostics');
    console.log('Diagnostics:', diag);
  };

  const testSimulatedTrade = async () => {
    const bot = sharedBotManager.getInstance();
    const result = await bot.executeTrade('BUY', 'EUR/USD', 1, 60, 'demo');
    if (!result) throw new Error('No trade result');
  };

  return (
    <div className="test-panel">
      <h3>Bot Tests</h3>

      <button onClick={() => runTest('Connection Check', testConnectionCheck)}>
        Test Connection
      </button>

      <button onClick={() => runTest('Bot Status', testBotStatus)}>
        Test Status
      </button>

      <button onClick={() => runTest('Diagnostics', testDiagnostics)}>
        Test Diagnostics
      </button>

      <button onClick={() => runTest('Simulated Trade', testSimulatedTrade)}>
        Test Trade
      </button>

      <div className="test-results">
        <h4>Results</h4>
        {results.map((result, i) => (
          <div key={i} className={`result ${result.status.includes('PASS') ? 'pass' : 'fail'}`}>
            <span className="name">{result.name}</span>
            <span className="status">{result.status}</span>
            <span className="duration">{result.duration}</span>
            {result.error && <span className="error">{result.error}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
```

---

## 🎨 CSS Styling Examples

```css
/* Status Monitor */
.bot-status {
  padding: 8px 12px;
  border-radius: 4px;
  font-weight: bold;
  margin-bottom: 16px;
  transition: all 0.3s ease;
}

.bot-status.success {
  background-color: #d4edda;
  color: #155724;
  border: 1px solid #c3e6cb;
}

.bot-status.warning {
  background-color: #fff3cd;
  color: #856404;
  border: 1px solid #ffeaa7;
}

.bot-status.error {
  background-color: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
}

/* Recovery Monitor */
.recovery-active {
  background: linear-gradient(90deg, #ff9500 0%, #ffb84d 100%);
  color: white;
  padding: 12px;
  border-radius: 4px;
  animation: pulse 1s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

.events-list {
  max-height: 300px;
  overflow-y: auto;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.event {
  padding: 8px 12px;
  border-bottom: 1px solid #eee;
  display: flex;
  gap: 12px;
}

.event.success {
  background-color: #f0f8f4;
  color: #0d7f3c;
}

.event.failed {
  background-color: #ffe5e5;
  color: #c41e3a;
}

.event .time {
  min-width: 80px;
  font-weight: bold;
  color: #666;
}

/* Test Panel */
.test-panel button {
  margin: 4px;
  padding: 8px 16px;
  cursor: pointer;
  border: 1px solid #ddd;
  border-radius: 4px;
  background: white;
}

.test-panel button:hover {
  background: #f5f5f5;
}

.test-results {
  margin-top: 16px;
  max-height: 400px;
  overflow-y: auto;
}

.result {
  padding: 8px;
  margin: 4px 0;
  border-radius: 4px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.result.pass {
  background-color: #d4edda;
  color: #155724;
}

.result.fail {
  background-color: #f8d7da;
  color: #721c24;
}

.result .duration {
  font-size: 0.85em;
  color: #666;
  margin-left: auto;
}
```

---

## 🔗 Usage in Other Services

```javascript
// In your trading service
import sharedBotManager from './SharedPuppeteerBot.js';

export async function executeAutoTrade(signal) {
  const bot = sharedBotManager.getInstance();
  
  // Check bot is ready
  if (!bot.isOperational()) {
    throw new Error(`Bot not ready: ${bot.getState()}`);
  }

  // Process signal
  return await bot.processSignal(signal);
}

// In your AI service
import sharedBotManager from './SharedPuppeteerBot.js';

export async function sendAISignal(prediction) {
  const status = sharedBotManager.getStatus();
  
  if (status.inFallback) {
    console.warn('Trading in fallback mode - results may be simulated');
  }

  const bot = sharedBotManager.getInstance();
  const result = await bot.executeTrade(
    prediction.direction,
    prediction.symbol,
    prediction.confidence * 5,  // Scale to 0-5%
    prediction.duration,
    'demo'
  );

  return result;
}
```

---

## ✅ Deployment Checklist

- [ ] Bot initializes on app start
- [ ] Status monitor displays correctly
- [ ] Recovery events logged properly
- [ ] Trades execute or fallback gracefully
- [ ] Cleanup happens on page close
- [ ] No console errors
- [ ] Performance is acceptable
- [ ] Error messages are user-friendly

---

## 📞 Troubleshooting

### Bot stays in `initializing` state
```javascript
// Check with longer timeout
const options = { initTimeout: 120000 };
await sharedBotManager.initialize(options);

// Check diagnostics
const diag = sharedBotManager.getInstance().getDiagnostics();
console.log(diag);
```

### Trades not executing
```javascript
// Check bot operational
const bot = sharedBotManager.getInstance();
console.log('Operational:', bot.isOperational());
console.log('State:', bot.getState());
console.log('Fallback:', bot.inFallback);
```

### Recovery never succeeds
```javascript
// Check recovery callbacks
const bot = sharedBotManager.getInstance();
bot.onRecoveryFailed((error) => {
  console.error('Recovery issue:', error);
});

// Check max attempts
const diag = bot.getDiagnostics();
console.log('Recovery attempts:', diag.recoveryAttempts);
```

### Memory leak warnings
```javascript
// Ensure cleanup on exit
window.addEventListener('beforeunload', async () => {
  await sharedBotManager.close();
});
```

---

## 🎯 Next Steps

1. **Add Status Monitor** to your dashboard
2. **Add Recovery Monitor** for visibility
3. **Add Test Panel** for debugging
4. **Monitor logs** for bot events
5. **Test with fallback disabled** on staging
6. **Deploy to production** with fallback enabled