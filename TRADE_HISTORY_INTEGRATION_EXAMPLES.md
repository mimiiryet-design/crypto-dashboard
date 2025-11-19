# Trade History Integration Examples

Practical examples of how to use trade history in your React components and trading workflows.

---

## Example 1: Trade Execution with Logging

### Basic Trade Execution

```javascript
// services/TradingService.js
import { PuppeteerBotClient } from './PuppeteerBotClient.js';

export class TradingService {
  static bot = null;

  static async initialize() {
    this.bot = new PuppeteerBotClient('http://localhost:3001');
    await this.bot.initialize();
  }

  static async executeTrade(direction, symbol, size, expiry, account) {
    try {
      console.log(`📊 Executing: ${direction} ${symbol}`);
      
      const result = await this.bot.executeTrade(
        direction,
        symbol,
        size,
        expiry,
        account
      );

      // Trade automatically logged with ID
      console.log(`✅ Trade executed: ${result.tradeId}`);
      return result;
    } catch (error) {
      console.error(`❌ Trade failed: ${error.message}`);
      // Check failed trades
      const failed = this.bot.getFailedTrades();
      throw error;
    }
  }

  static getTradeStats() {
    return this.bot.getPerformanceStats();
  }
}
```

---

## Example 2: React Component - Trade Monitor

```jsx
// components/TradeMonitor.jsx
import React, { useState, useEffect } from 'react';
import { TradingService } from '../services/TradingService.js';

export function TradeMonitor() {
  const [stats, setStats] = useState(null);
  const [recentTrades, setRecentTrades] = useState([]);
  const [refreshInterval, setRefreshInterval] = useState(null);

  useEffect(() => {
    // Initialize on mount
    initializeBot();
    
    // Refresh stats every 10 seconds
    const interval = setInterval(updateStats, 10000);
    setRefreshInterval(interval);

    return () => clearInterval(interval);
  }, []);

  const initializeBot = async () => {
    try {
      await TradingService.initialize();
      updateStats();
    } catch (error) {
      console.error('Failed to initialize:', error);
    }
  };

  const updateStats = () => {
    const stats = TradingService.getTradeStats();
    const recent = TradingService.bot.getRecentTrades(5);
    
    setStats(stats);
    setRecentTrades(recent);
  };

  const handleExport = () => {
    const csv = TradingService.bot.exportTradesCSV();
    downloadFile(csv, 'trades.csv', 'text/csv');
  };

  const handleClearHistory = () => {
    if (window.confirm('Clear all trade history? This cannot be undone.')) {
      TradingService.bot.clearTradeHistory();
      updateStats();
    }
  };

  if (!stats) return <div>Loading...</div>;

  return (
    <div className="trade-monitor">
      <h2>📊 Trade Monitor</h2>
      
      {/* Stats Display */}
      <div className="stats-grid">
        <div className="stat-box">
          <h3>Total Trades</h3>
          <p className="big-number">{stats.totalTrades}</p>
        </div>
        <div className="stat-box">
          <h3>Win Rate</h3>
          <p className={`big-number ${stats.winRate >= 50 ? 'positive' : 'negative'}`}>
            {stats.winRate.toFixed(1)}%
          </p>
        </div>
        <div className="stat-box">
          <h3>Total P/L</h3>
          <p className={`big-number ${stats.profitLoss >= 0 ? 'positive' : 'negative'}`}>
            {stats.profitLoss > 0 ? '+' : ''}{stats.profitLoss.toFixed(2)}
          </p>
        </div>
        <div className="stat-box">
          <h3>Consecutive Wins</h3>
          <p className="big-number">{stats.consecutiveWins}</p>
        </div>
      </div>

      {/* Recent Trades */}
      <div className="recent-trades">
        <h3>Recent Trades</h3>
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Direction</th>
              <th>Symbol</th>
              <th>Result</th>
              <th>P/L</th>
            </tr>
          </thead>
          <tbody>
            {recentTrades.map(trade => (
              <tr key={trade.id} className={`result-${trade.result.toLowerCase()}`}>
                <td>{new Date(trade.timestamp).toLocaleTimeString()}</td>
                <td>{trade.direction}</td>
                <td>{trade.symbol}</td>
                <td>{trade.result}</td>
                <td className={trade.profitLoss >= 0 ? 'positive' : 'negative'}>
                  {trade.profitLoss > 0 ? '+' : ''}{trade.profitLoss?.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Actions */}
      <div className="actions">
        <button onClick={updateStats}>🔄 Refresh</button>
        <button onClick={handleExport}>📥 Export CSV</button>
        <button onClick={handleClearHistory} className="danger">🗑️ Clear History</button>
      </div>
    </div>
  );
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
```

---

## Example 3: Signal Processing with Result Tracking

```javascript
// services/SignalProcessor.js
import { TradingService } from './TradingService.js';

export class SignalProcessor {
  static async processSignal(signal, accountType = 'demo') {
    try {
      console.log(`🚀 Processing signal for ${signal.symbol}`);
      
      // Execute trade (automatically logged)
      const result = await TradingService.bot.processSignal(
        signal,
        accountType
      );

      const tradeId = result.tradeId;
      
      // Poll for result (in real app, this would be from backend)
      setTimeout(() => {
        this.updateTradeResult(tradeId, signal);
      }, signal.durationMs || 5000);

      return tradeId;
    } catch (error) {
      console.error('Signal processing failed:', error);
      throw error;
    }
  }

  static updateTradeResult(tradeId, signal) {
    // Simulate result (in real app, get from backend/broker)
    const isWin = Math.random() > 0.4; // 60% win rate
    const profitLoss = isWin ? Math.random() * 50 : -Math.random() * 30;
    
    TradingService.bot.closeTradeWithResult(
      tradeId,
      isWin ? 'WIN' : 'LOSS',
      profitLoss,
      (profitLoss / 100) * 100 // Assume 100 as base
    );

    console.log(`✅ Trade ${tradeId} closed: ${isWin ? 'WIN' : 'LOSS'} ${profitLoss.toFixed(2)}`);
  }

  static getSymbolPerformance(symbol) {
    const symbolTrades = TradingService.bot.filterTrades({ symbol });
    const closed = symbolTrades.filter(t => t.status === 'closed');
    
    if (closed.length === 0) {
      return { symbol, trades: 0, winRate: 0, profitLoss: 0 };
    }

    const wins = closed.filter(t => t.result === 'WIN').length;
    const profitLoss = closed.reduce((sum, t) => sum + (t.profitLoss || 0), 0);

    return {
      symbol,
      trades: closed.length,
      winRate: (wins / closed.length) * 100,
      profitLoss: profitLoss.toFixed(2)
    };
  }
}
```

---

## Example 4: Daily Performance Report

```javascript
// utils/ReportGenerator.js
import { TradingService } from '../services/TradingService.js';

export class ReportGenerator {
  static generateDailyReport() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const stats = TradingService.bot.getPerformanceStats({
      startDate: today
    });

    const symbolStats = TradingService.bot.getSymbolStats()
      .filter(s => {
        // Only include symbols from today
        const trades = TradingService.bot.filterTrades({
          symbol: s.symbol,
          startDate: today
        });
        return trades.length > 0;
      });

    const directionStats = TradingService.bot.getDirectionStats();

    return {
      date: today.toISOString().split('T')[0],
      summary: {
        totalTrades: stats.totalTrades,
        wins: stats.totalWins,
        losses: stats.totalLosses,
        winRate: stats.winRate,
        profitLoss: stats.profitLoss,
        avgProfitPerTrade: stats.avgProfitPerTrade
      },
      bySymbol: symbolStats,
      byDirection: directionStats,
      streaks: {
        consecutiveWins: stats.consecutiveWins,
        consecutiveLosses: stats.consecutiveLosses
      }
    };
  }

  static generateWeeklyReport() {
    const endDate = new Date();
    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - 7);

    const stats = TradingService.bot.getPerformanceStats({
      startDate,
      endDate
    });

    const dailyBreakdown = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const dayStats = TradingService.bot.getPerformanceStats({
        startDate: date,
        endDate: nextDate
      });

      if (dayStats.totalTrades > 0) {
        dailyBreakdown.push({
          date: date.toISOString().split('T')[0],
          trades: dayStats.totalTrades,
          winRate: dayStats.winRate,
          profitLoss: dayStats.profitLoss
        });
      }
    }

    return {
      period: `${startDate.toISOString().split('T')[0]} to ${endDate.toISOString().split('T')[0]}`,
      summary: {
        totalTrades: stats.totalTrades,
        winRate: stats.winRate,
        profitLoss: stats.profitLoss
      },
      dailyBreakdown,
      bestDay: dailyBreakdown.reduce((a, b) => a.profitLoss > b.profitLoss ? a : b, dailyBreakdown[0])
    };
  }

  static exportReport(type = 'daily') {
    const report = type === 'daily' 
      ? this.generateDailyReport() 
      : this.generateWeeklyReport();

    const json = JSON.stringify(report, null, 2);
    const timestamp = new Date().toISOString().split('T')[0];
    
    // Download
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${type}_report_${timestamp}.json`;
    link.click();
  }
}
```

---

## Example 5: Performance Analytics Dashboard

```jsx
// components/PerformanceAnalytics.jsx
import React, { useState, useEffect } from 'react';
import { TradingService } from '../services/TradingService.js';

export function PerformanceAnalytics() {
  const [activeTab, setActiveTab] = useState('overview');
  const [data, setData] = useState(null);

  useEffect(() => {
    updateData();
    const interval = setInterval(updateData, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const updateData = () => {
    const symbolStats = TradingService.bot.getSymbolStats();
    const directionStats = TradingService.bot.getDirectionStats();
    const allStats = TradingService.bot.getPerformanceStats();

    setData({
      symbols: symbolStats,
      directions: directionStats,
      overall: allStats
    });
  };

  if (!data) return <div>Loading analytics...</div>;

  return (
    <div className="analytics-container">
      <h2>📈 Performance Analytics</h2>

      {/* Tabs */}
      <div className="tabs">
        <button 
          className={activeTab === 'overview' ? 'active' : ''}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button 
          className={activeTab === 'symbols' ? 'active' : ''}
          onClick={() => setActiveTab('symbols')}
        >
          By Symbol
        </button>
        <button 
          className={activeTab === 'direction' ? 'active' : ''}
          onClick={() => setActiveTab('direction')}
        >
          BUY vs SELL
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="tab-content">
          <div className="metric">
            <label>Total Trades</label>
            <value>{data.overall.totalTrades}</value>
          </div>
          <div className="metric">
            <label>Win Rate</label>
            <value className={data.overall.winRate >= 50 ? 'positive' : 'negative'}>
              {data.overall.winRate.toFixed(1)}%
            </value>
          </div>
          <div className="metric">
            <label>Profit/Loss</label>
            <value className={data.overall.profitLoss >= 0 ? 'positive' : 'negative'}>
              {data.overall.profitLoss > 0 ? '+' : ''}{data.overall.profitLoss.toFixed(2)}
            </value>
          </div>
          <div className="metric">
            <label>Avg per Trade</label>
            <value>{data.overall.avgProfitPerTrade.toFixed(2)}</value>
          </div>
          <div className="metric">
            <label>Largest Win</label>
            <value className="positive">{data.overall.largestWin.toFixed(2)}</value>
          </div>
          <div className="metric">
            <label>Largest Loss</label>
            <value className="negative">{data.overall.largestLoss.toFixed(2)}</value>
          </div>
        </div>
      )}

      {/* Symbols Tab */}
      {activeTab === 'symbols' && (
        <div className="tab-content">
          <table className="performance-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Trades</th>
                <th>Win Rate</th>
                <th>Profit/Loss</th>
              </tr>
            </thead>
            <tbody>
              {data.symbols.map(sym => (
                <tr key={sym.symbol}>
                  <td>{sym.symbol}</td>
                  <td>{sym.totalTrades}</td>
                  <td className={sym.winRate >= 50 ? 'positive' : 'negative'}>
                    {sym.winRate.toFixed(1)}%
                  </td>
                  <td className={sym.profitLoss >= 0 ? 'positive' : 'negative'}>
                    {sym.profitLoss > 0 ? '+' : ''}{sym.profitLoss.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Direction Tab */}
      {activeTab === 'direction' && (
        <div className="tab-content">
          <div className="direction-comparison">
            <div className="direction-box">
              <h3>BUY</h3>
              <p>Trades: {data.directions.BUY.totalTrades}</p>
              <p>Win Rate: {data.directions.BUY.winRate.toFixed(1)}%</p>
              <p>P/L: {data.directions.BUY.profitLoss > 0 ? '+' : ''}{data.directions.BUY.profitLoss.toFixed(2)}</p>
            </div>
            <div className="direction-box">
              <h3>SELL</h3>
              <p>Trades: {data.directions.SELL.totalTrades}</p>
              <p>Win Rate: {data.directions.SELL.winRate.toFixed(1)}%</p>
              <p>P/L: {data.directions.SELL.profitLoss > 0 ? '+' : ''}{data.directions.SELL.profitLoss.toFixed(2)}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

---

## Example 6: Auto-Save Backup Service

```javascript
// services/BackupService.js
import { TradingService } from './TradingService.js';

export class BackupService {
  static BACKUP_INTERVAL = 1000 * 60 * 60; // 1 hour
  static MAX_BACKUPS = 7; // Keep 7 days of backups

  static startAutoBackup() {
    this.performBackup(); // Immediate backup
    setInterval(() => this.performBackup(), this.BACKUP_INTERVAL);
    console.log('✅ Auto-backup started');
  }

  static performBackup() {
    try {
      const backup = TradingService.bot.exportTradesJSON();
      const timestamp = new Date().toISOString();
      const key = `backup_${timestamp}`;

      localStorage.setItem(key, backup);
      this.cleanupOldBackups();

      console.log(`💾 Backup created: ${key}`);
    } catch (error) {
      console.error('Backup failed:', error);
    }
  }

  static cleanupOldBackups() {
    const backups = Object.keys(localStorage)
      .filter(k => k.startsWith('backup_'))
      .sort()
      .reverse();

    // Keep only last 7 backups
    for (let i = this.MAX_BACKUPS; i < backups.length; i++) {
      localStorage.removeItem(backups[i]);
    }
  }

  static getBackups() {
    return Object.keys(localStorage)
      .filter(k => k.startsWith('backup_'))
      .sort()
      .reverse()
      .map(k => ({
        key: k,
        date: k.replace('backup_', '')
      }));
  }

  static restoreBackup(backupKey) {
    try {
      const backup = localStorage.getItem(backupKey);
      if (!backup) throw new Error('Backup not found');

      const success = TradingService.bot.importTradesJSON(backup);
      if (success) {
        console.log(`✅ Restored from ${backupKey}`);
      }
      return success;
    } catch (error) {
      console.error('Restore failed:', error);
      return false;
    }
  }
}
```

---

## Example 7: Alert System for Trade Results

```javascript
// services/TradeAlertService.js
import { TradingService } from './TradingService.js';

export class TradeAlertService {
  static winRateThreshold = 0.5; // Alert if below 50%
  static consecutiveLossThreshold = 5;
  static listeners = [];

  static on(event, callback) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(callback);
  }

  static emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(cb => cb(data));
    }
  }

  static startMonitoring() {
    setInterval(() => this.checkAlerts(), 10000); // Every 10 seconds
  }

  static checkAlerts() {
    const stats = TradingService.bot.getPerformanceStats();

    // Low win rate alert
    if (stats.totalTrades > 10 && stats.winRate < this.winRateThreshold * 100) {
      this.emit('lowWinRate', {
        winRate: stats.winRate,
        threshold: this.winRateThreshold * 100
      });
    }

    // Losing streak alert
    if (stats.consecutiveLosses >= this.consecutiveLossThreshold) {
      this.emit('losingStreak', {
        losses: stats.consecutiveLosses,
        threshold: this.consecutiveLossThreshold
      });
    }

    // High profit alert
    if (stats.profitLoss > 500) {
      this.emit('highProfit', {
        profitLoss: stats.profitLoss
      });
    }
  }
}

// Usage
TradeAlertService.on('losingStreak', (data) => {
  console.warn(`⚠️ Losing streak: ${data.losses} consecutive losses!`);
  // Could pause trading or notify user
});

TradeAlertService.startMonitoring();
```

---

## Example 8: Trade History UI Component

```jsx
// components/TradeHistoryPanel.jsx
import React, { useState, useEffect } from 'react';
import { TradingService } from '../services/TradingService.js';

export function TradeHistoryPanel() {
  const [trades, setTrades] = useState([]);
  const [filter, setFilter] = useState({
    symbol: '',
    direction: '',
    result: ''
  });

  useEffect(() => {
    loadTrades();
  }, [filter]);

  const loadTrades = () => {
    const filtered = TradingService.bot.filterTrades({
      symbol: filter.symbol || undefined,
      direction: filter.direction || undefined,
      result: filter.result || undefined
    });
    setTrades(filtered);
  };

  const handleFilterChange = (key, value) => {
    setFilter(prev => ({
      ...prev,
      [key]: value
    }));
  };

  return (
    <div className="trade-history-panel">
      <h3>📋 Trade History</h3>

      {/* Filters */}
      <div className="filters">
        <select 
          value={filter.symbol}
          onChange={e => handleFilterChange('symbol', e.target.value)}
        >
          <option value="">All Symbols</option>
          <option value="EUR/USD">EUR/USD</option>
          <option value="GBP/USD">GBP/USD</option>
        </select>

        <select 
          value={filter.direction}
          onChange={e => handleFilterChange('direction', e.target.value)}
        >
          <option value="">All Directions</option>
          <option value="BUY">BUY</option>
          <option value="SELL">SELL</option>
        </select>

        <select 
          value={filter.result}
          onChange={e => handleFilterChange('result', e.target.value)}
        >
          <option value="">All Results</option>
          <option value="WIN">WIN</option>
          <option value="LOSS">LOSS</option>
        </select>
      </div>

      {/* Table */}
      <table className="trade-table">
        <thead>
          <tr>
            <th>Time</th>
            <th>Symbol</th>
            <th>Direction</th>
            <th>Size</th>
            <th>Conf</th>
            <th>Result</th>
            <th>P/L</th>
          </tr>
        </thead>
        <tbody>
          {trades.map(trade => (
            <tr key={trade.id} className={`result-${trade.result?.toLowerCase()}`}>
              <td>{new Date(trade.timestamp).toLocaleTimeString()}</td>
              <td>{trade.symbol}</td>
              <td>{trade.direction}</td>
              <td>{trade.tradeSize}%</td>
              <td>{(trade.confidence * 100).toFixed(0)}%</td>
              <td>{trade.result || '-'}</td>
              <td className={trade.profitLoss >= 0 ? 'positive' : 'negative'}>
                {trade.profitLoss > 0 ? '+' : ''}{trade.profitLoss?.toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="summary">{trades.length} trades match filters</p>
    </div>
  );
}
```

---

## Summary

These examples show how to:
- ✅ Automatically log every trade
- ✅ Display real-time statistics
- ✅ Generate daily/weekly reports
- ✅ Filter and analyze trades
- ✅ Create backup/restore system
- ✅ Set up alerts
- ✅ Build UI components

Pick the examples that fit your needs and adapt them to your architecture!