/**
 * 🎯 Real-Time Signal Execution Monitor
 * 
 * Monitors all signals flowing through the FastEngine and logs them in real-time
 * View signals at: http://localhost:3002/api/fast/monitor/signals
 */

class SignalMonitor {
  constructor() {
    this.signals = [];
    this.trades = [];
    this.maxHistory = 50;
    this.startTime = Date.now();
  }

  /**
   * Log incoming signal
   */
  logSignal(signal) {
    const entry = {
      id: `sig-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString(),
      type: 'SIGNAL_RECEIVED',
      ...signal,
      status: 'pending'
    };
    
    this.signals.unshift(entry);
    if (this.signals.length > this.maxHistory) {
      this.signals.pop();
    }
    
    console.log('📍 SIGNAL RECEIVED:', {
      symbol: signal.symbol,
      direction: signal.direction,
      confidence: signal.confidence,
      time: entry.timestamp
    });
    
    return entry.id;
  }

  /**
   * Log trade execution
   */
  logTradeExecution(signalId, tradeData) {
    const entry = {
      id: signalId,
      timestamp: new Date().toISOString(),
      type: 'TRADE_EXECUTED',
      ...tradeData,
      status: 'executed',
      executionTime: tradeData.executionTime || 0
    };
    
    this.trades.unshift(entry);
    if (this.trades.length > this.maxHistory) {
      this.trades.pop();
    }
    
    // Update signal status
    const signal = this.signals.find(s => s.id === signalId);
    if (signal) {
      signal.status = 'executed';
      signal.executedAt = new Date().toISOString();
    }
    
    console.log('✅ TRADE EXECUTED:', {
      symbol: tradeData.symbol,
      direction: tradeData.direction,
      executionTime: `${tradeData.executionTime}ms`,
      time: entry.timestamp
    });
    
    return entry;
  }

  /**
   * Get all signals (with recent first)
   */
  getSignals() {
    return this.signals;
  }

  /**
   * Get all trades (with recent first)
   */
  getTrades() {
    return this.trades;
  }

  /**
   * Get live stats
   */
  getStats() {
    const uptime = Date.now() - this.startTime;
    const totalSignals = this.signals.length;
    const totalTrades = this.trades.length;
    const avgExecutionTime = this.trades.length > 0
      ? Math.round(this.trades.reduce((sum, t) => sum + (t.executionTime || 0), 0) / this.trades.length)
      : 0;

    return {
      uptime: `${Math.floor(uptime / 1000)}s`,
      signalsReceived: totalSignals,
      tradesExecuted: totalTrades,
      averageExecutionTime: `${avgExecutionTime}ms`,
      executionRate: totalSignals > 0 ? `${Math.round((totalTrades / totalSignals) * 100)}%` : '0%'
    };
  }

  /**
   * Clear history
   */
  clear() {
    this.signals = [];
    this.trades = [];
    console.log('🗑️ Monitor history cleared');
  }

  /**
   * Get formatted HTML dashboard
   */
  getHTMLDashboard() {
    const stats = this.getStats();
    
    const signalsHTML = this.signals.map(s => `
      <tr style="border-bottom: 1px solid #444; padding: 10px 0;">
        <td style="padding: 8px; color: #4a9eff;">${s.symbol}</td>
        <td style="padding: 8px; color: ${s.direction === 'buy' ? '#00ff00' : '#ff4444'}">${s.direction.toUpperCase()}</td>
        <td style="padding: 8px; color: #ffa500;">${s.confidence || 'N/A'}</td>
        <td style="padding: 8px; color: ${s.status === 'executed' ? '#00ff00' : '#ffaa00'}">${s.status.toUpperCase()}</td>
        <td style="padding: 8px; color: #888; font-size: 12px;">${new Date(s.timestamp).toLocaleTimeString()}</td>
      </tr>
    `).join('');

    const tradesHTML = this.trades.map(t => `
      <tr style="border-bottom: 1px solid #444; padding: 10px 0;">
        <td style="padding: 8px; color: #4a9eff;">${t.symbol}</td>
        <td style="padding: 8px; color: ${t.direction === 'buy' ? '#00ff00' : '#ff4444'}">${t.direction.toUpperCase()}</td>
        <td style="padding: 8px; color: #00ff00;">${t.executionTime}ms</td>
        <td style="padding: 8px; color: #ffa500;">${t.mode === 'TEST' ? 'TEST MODE' : 'REAL'}</td>
        <td style="padding: 8px; color: #888; font-size: 12px;">${new Date(t.timestamp).toLocaleTimeString()}</td>
      </tr>
    `).join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>FastEngine Signal Monitor</title>
        <style>
          body {
            background: #0f172a;
            color: #e2e8f0;
            font-family: 'Courier New', monospace;
            margin: 0;
            padding: 20px;
          }
          .container {
            max-width: 1400px;
            margin: 0 auto;
          }
          h1 {
            color: #4a9eff;
            text-align: center;
            margin-bottom: 30px;
          }
          .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin-bottom: 30px;
          }
          .stat-card {
            background: rgba(30, 41, 59, 0.8);
            border: 1px solid rgba(148, 163, 184, 0.3);
            padding: 15px;
            border-radius: 8px;
            text-align: center;
          }
          .stat-label {
            color: #888;
            font-size: 12px;
            margin-bottom: 5px;
          }
          .stat-value {
            color: #00ff00;
            font-size: 24px;
            font-weight: bold;
          }
          .section {
            background: rgba(30, 41, 59, 0.8);
            border: 1px solid rgba(148, 163, 184, 0.3);
            border-radius: 8px;
            padding: 20px;
            margin-bottom: 20px;
          }
          .section h2 {
            color: #4a9eff;
            margin-top: 0;
            border-bottom: 1px solid #444;
            padding-bottom: 10px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
          }
          th {
            background: #1e293b;
            padding: 12px;
            text-align: left;
            color: #4a9eff;
            border-bottom: 2px solid #4a9eff;
            font-weight: bold;
          }
          .refresh-btn {
            background: #4a9eff;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 4px;
            cursor: pointer;
            font-family: monospace;
          }
          .refresh-btn:hover {
            background: #3a8fef;
          }
          .live-indicator {
            display: inline-block;
            width: 10px;
            height: 10px;
            background: #00ff00;
            border-radius: 50%;
            animation: pulse 1s infinite;
            margin-right: 5px;
          }
          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.3; }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <h1><span class="live-indicator"></span>⚡ FastEngine Signal Monitor</h1>
          
          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-label">UPTIME</div>
              <div class="stat-value">${stats.uptime}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">SIGNALS RECEIVED</div>
              <div class="stat-value">${stats.signalsReceived}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">TRADES EXECUTED</div>
              <div class="stat-value">${stats.tradesExecuted}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">EXECUTION RATE</div>
              <div class="stat-value">${stats.executionRate}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">AVG EXECUTION TIME</div>
              <div class="stat-value">${stats.averageExecutionTime}</div>
            </div>
          </div>

          <div class="section">
            <h2>📍 Signals Received (Recent First)</h2>
            <table>
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Direction</th>
                  <th>Confidence</th>
                  <th>Status</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                ${signalsHTML || '<tr><td colspan="5" style="text-align: center; color: #888; padding: 20px;">No signals yet...</td></tr>'}
              </tbody>
            </table>
          </div>

          <div class="section">
            <h2>✅ Trades Executed (Recent First)</h2>
            <table>
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Direction</th>
                  <th>Execution Time</th>
                  <th>Mode</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                ${tradesHTML || '<tr><td colspan="5" style="text-align: center; color: #888; padding: 20px;">No trades yet...</td></tr>'}
              </tbody>
            </table>
          </div>

          <div style="text-align: center; margin-top: 30px;">
            <button class="refresh-btn" onclick="location.reload()">🔄 Refresh</button>
            <p style="color: #888; margin-top: 10px;">Auto-refresh every 2 seconds</p>
          </div>
        </div>
        <script>
          // Auto-refresh every 2 seconds
          setTimeout(() => location.reload(), 2000);
        </script>
      </body>
      </html>
    `;
  }
}

// Export singleton
export const signalMonitor = new SignalMonitor();