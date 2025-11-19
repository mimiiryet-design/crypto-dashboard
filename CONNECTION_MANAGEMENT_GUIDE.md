# Unified Connection Management Guide

## Overview

Your crypto dashboard now has a **unified connection management system** that monitors and maintains connections across three critical layers:

1. **Backend Server** - Node.js Puppeteer bot server
2. **Puppeteer Browser** - Automated trading browser
3. **Frontend** - React dashboard (this application)

## How It Works

### Connection Monitoring

The system continuously monitors all connections every **5 seconds** by default:

- **Backend Health Check**: Verifies Node.js server is running and responsive
- **Puppeteer Health Check**: Verifies automated trading bot is connected and ready
- **Frontend Health Check**: Confirms React dashboard is running
- **Latency Tracking**: Measures response time for backend requests

### Automatic Recovery

When a connection is lost, the system **automatically attempts to reconnect**:

1. **Detection**: Failed health checks trigger recovery mode
2. **Exponential Backoff**: Retry delays grow progressively (1s → 2s → 4s → 8s ... up to 30s)
3. **Smart Recovery**: Different recovery strategies for different failure types:
   - **Backend Failure**: Retries HTTP requests
   - **Puppeteer Failure**: Reinitializes bot via `/api/bot/init`

4. **Success**: Once reconnected, any queued operations are automatically processed

### Operation Queueing

When connections are lost, operations are **queued automatically**:

- Trading signals are held in memory
- Operations retry every 10 seconds
- Automatic processing resumes when connection is restored
- Manual queue monitoring available in dashboard

## Integration Points

### In PuppeteerBotClient

The connection manager is automatically integrated:

```javascript
// Automatically initialized in PuppeteerBotClient constructor
this.connectionManager = getConnectionManager(backendUrl, {
  healthCheckInterval: 5000,
  debug: true
});

// Get connection status anytime
const status = this.getConnectionStatus();

// Connection events are automatically handled
this.connectionManager.on('connection-lost', (data) => {
  // Automatically updates internal state
});

this.connectionManager.on('connection-restored', (data) => {
  // Automatically resumes operations
});
```

### In Backend Server

Health check endpoints are available:

```
GET /api/health
  Returns: { status, server info, bot state }

GET /api/bot/status
  Returns: { state, ready, crashed, timestamp }
```

## Usage in Your Components

### Display Connection Status

Use the `ConnectionStatusDashboard` component:

```jsx
import { ConnectionStatusDashboard } from './components/ConnectionStatusDashboard.jsx';
import { getConnectionManager } from './services/UnifiedConnectionManager.js';

function YourComponent() {
  const connectionManager = getConnectionManager();

  return (
    <div>
      <ConnectionStatusDashboard connectionManager={connectionManager} />
      {/* Your other components */}
    </div>
  );
}
```

### Access Connection Manager Directly

```javascript
import { getConnectionManager } from './services/UnifiedConnectionManager.js';

const connectionManager = getConnectionManager();

// Get full status
const status = connectionManager.getStatus();
console.log(status.overall); // 'healthy', 'degraded', 'critical', 'offline'

// Listen to connection events
connectionManager.on('connection-lost', (data) => {
  console.log(`Lost ${data.type} connection: ${data.error}`);
});

connectionManager.on('connection-restored', (data) => {
  console.log(`${data.type} reconnected with ${data.latency}ms latency`);
});

// Queue operations for later
connectionManager.queueOperation(async () => {
  // This will execute when connection is restored
  await myTradingFunction();
}, { type: 'trade', symbol: 'EUR/USD' });
```

## Connection States

### Overall Status

| Status | Meaning | Action |
|--------|---------|--------|
| **healthy** | ✅ All connections operational | Normal operation |
| **degraded** | ⚠️ Backend + Frontend OK, Puppeteer failing | Attempting recovery |
| **critical** | 🟠 Only Frontend OK, Backend down | Emergency mode, queuing ops |
| **offline** | 🔴 Frontend offline | Dashboard not responsive |

### Individual Connection States

| State | Meaning |
|-------|---------|
| **connected** | ✅ Connection established and healthy |
| **disconnected** | ❌ Connection lost, auto-recovering |
| **error** | 🔴 Critical error, manual intervention may be needed |
| **unknown** | ⏳ Not yet checked |

## Monitoring & Debugging

### View Connection Diagnostics

```javascript
const botClient = new PuppeteerBotClient();

// Get comprehensive diagnostics
const diagnostics = botClient.getDiagnostics();
console.log(diagnostics.connectionManager);
// Output:
// {
//   timestamp: "2025-11-07T23:30:00.000Z",
//   overall: "healthy",
//   connections: {
//     backend: { status, latency, failureCount, ... },
//     puppeteer: { status, botState, ... },
//     frontend: { status, ... }
//   },
//   queue: { size, isProcessing },
//   health: [] // List of issues
// }
```

### Enable Debug Logging

```javascript
const connectionManager = new UnifiedConnectionManager(
  'http://localhost:3001',
  {
    debug: true,  // Enable console logging
    healthCheckInterval: 5000
  }
);
```

This will log:
- ✅ All health checks
- 🔧 Recovery attempts
- 📋 Queue operations
- ⚠️ Warnings and errors

## Common Issues & Solutions

### Backend Connection Lost

**Symptoms**: 
- "Cannot reach backend" in console
- Dashboard shows Backend: DISCONNECTED

**Solutions**:
1. Verify Node.js server is running: `npm run bot:start`
2. Check if port 3001 is available
3. Monitor system logs for errors
4. System will auto-reconnect within 30 seconds

### Puppeteer Connection Lost

**Symptoms**:
- Bot shows CRASHED state
- Trading operations fail
- Browser may still be visible but unresponsive

**Solutions**:
1. System will auto-recover by reinitializing bot
2. If recovery fails, click "START BOT" in dashboard again
3. Check if browser window is still open
4. Monitor for browser crashes in console

### Slow Latency

**Symptoms**:
- Backend latency > 500ms
- Operations timing out

**Solutions**:
1. Check system CPU/Memory usage
2. Reduce number of concurrent trades
3. Increase timeout values in options
4. Check network connection quality

### Operations Queue Growing

**Symptoms**:
- Queue size > 10 and not decreasing
- Operations not being processed

**Solutions**:
1. Verify backend connection is restored
2. Check for permanent errors (not transient)
3. Clear queue manually if needed
4. Restart bot/backend if stuck

## Performance Considerations

### Health Check Interval

Default: **5 seconds** - good balance between responsiveness and server load

Adjust based on your needs:
```javascript
new UnifiedConnectionManager(url, {
  healthCheckInterval: 3000  // More frequent checks (3s)
})
```

### Reconnection Strategy

Default: **Exponential backoff (1s → 30s max)**

Tuning options:
```javascript
new UnifiedConnectionManager(url, {
  reconnectBackoffStart: 500,        // Start faster
  reconnectBackoffMax: 60000,        // Retry longer
  reconnectBackoffMultiplier: 2,     // Increase faster
  maxReconnectAttempts: 15           // More retries
})
```

### Operation Queue

Automatically processes queued ops when connection restored:
- Max retries per operation: **5**
- Retry delay: **2 seconds**
- Auto-discard after 5 failed retries

## API Reference

### UnifiedConnectionManager

```javascript
// Constructor
new UnifiedConnectionManager(backendUrl, options)

// Methods
.getStatus()                    // Get full connection status
.getOverallStatus()            // Get health summary
.getHealthSummary()            // Get issues list
.queueOperation(fn, metadata)  // Queue operation
.startHealthChecks()           // Start monitoring
.destroy()                      // Cleanup

// Events
.on('connection-lost', callback)
.on('connection-restored', callback)
.on('recovery-failed', callback)
.on('queue-complete', callback)
.off(event, callback)
```

### PuppeteerBotClient Integration

```javascript
// Automatic methods
.getConnectionStatus()         // Get connection manager status
.destroy()                     // Cleanup including connection manager

// Connection event handlers automatically attached
// (see setupConnectionEventHandlers() method)
```

## Best Practices

1. **Always check connection before trading**
   ```javascript
   const status = botClient.getConnectionStatus();
   if (status.overall !== 'healthy') {
     console.warn('Connection degraded, proceed with caution');
   }
   ```

2. **Monitor the dashboard**
   - Keep ConnectionStatusDashboard visible while trading
   - Watch for yellow/red indicators
   - Act on recovery failures quickly

3. **Queue critical operations**
   ```javascript
   if (status.overall === 'critical') {
     connectionManager.queueOperation(myTradeFunction, { type: 'trade' });
   }
   ```

4. **Regular health checks**
   - Review logs periodically
   - Monitor latency trends
   - Investigate persistent issues

5. **Handle graceful shutdown**
   ```javascript
   window.addEventListener('beforeunload', () => {
     if (botClient) {
       botClient.destroy();  // Cleans up connection manager
     }
   });
   ```

## Support

For issues or questions about connection management:

1. Check browser console for logs (enable debug mode)
2. Review `CONNECTION_MANAGEMENT_GUIDE.md` (this file)
3. Check backend server logs
4. Monitor `ConnectionStatusDashboard` for detailed status
5. Review `/api/health` and `/api/bot/status` endpoints directly

---

**Last Updated**: November 7, 2025
**Version**: 1.0
