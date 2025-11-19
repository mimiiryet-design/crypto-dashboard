import React, { useState, useEffect } from 'react';

const HighConfidenceSignalDisplay = ({ autoBot, isOpen = false, onClose }) => {
  const [signals, setSignals] = useState([]);
  const [accountBalance, setAccountBalance] = useState(null);
  const [botStatus, setBotStatus] = useState(null);
  const [refreshInterval, setRefreshInterval] = useState(null);

  useEffect(() => {
    if (!isOpen || !autoBot) return;

    // Initial fetch
    updateDisplay();

    // Set up interval to refresh every 2 seconds
    const interval = setInterval(updateDisplay, 2000);
    setRefreshInterval(interval);

    // Subscribe to bot events
    const handleBotEvent = (event) => {
      if (event.type === 'signal_added' || event.type === 'signal_received' || event.type === 'balance_updated') {
        updateDisplay();
      }
    };

    autoBot.addListener(handleBotEvent);

    return () => {
      clearInterval(interval);
      autoBot.removeListener(handleBotEvent);
    };
  }, [autoBot, isOpen]);

  const updateDisplay = () => {
    if (!autoBot) return;

    // Get high confidence signals
    const signals = autoBot.getHighConfidenceSignals?.();
    if (signals) {
      setSignals(signals);
    }

    // Get account balance
    const balance = autoBot.getAccountBalance?.();
    if (balance) {
      setAccountBalance(balance);
    }

    // Get bot status
    const status = autoBot.getBotStatus?.();
    if (status) {
      setBotStatus(status);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="high-confidence-signal-display modal-overlay">
      <div className="modal-content signal-display-modal">
        <div className="modal-header">
          <h2>🎯 High Confidence Signals & Account Status</h2>
          <button className="close-button" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          {/* Account Balance Section */}
          <section className="account-balance-section">
            <h3>💰 Account Balance</h3>
            {accountBalance ? (
              <div className="balance-info">
                <div className="balance-card">
                  <div className="balance-label">Real Account Balance</div>
                  <div className="balance-value">
                    {accountBalance.realBalance 
                      ? `$${accountBalance.realBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` 
                      : 'Not Available'}
                  </div>
                </div>
                <div className="balance-card demo">
                  <div className="balance-label">Demo Account Balance</div>
                  <div className="balance-value">
                    {accountBalance.demoBalance 
                      ? `$${accountBalance.demoBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` 
                      : 'Not Available'}
                  </div>
                </div>
                <div className="balance-card">
                  <div className="balance-label">Account Type</div>
                  <div className="balance-value">
                    {accountBalance.accountType ? accountBalance.accountType.toUpperCase() : 'Unknown'}
                  </div>
                </div>
                <div className="balance-card">
                  <div className="balance-label">Last Updated</div>
                  <div className="balance-value">
                    {accountBalance.lastUpdated 
                      ? new Date(accountBalance.lastUpdated).toLocaleTimeString() 
                      : 'N/A'}
                  </div>
                </div>
              </div>
            ) : (
              <p className="no-data">Account balance not available. Connect to IQCent to see balance information.</p>
            )}
          </section>

          {/* Bot Status Section */}
          <section className="bot-status-section">
            <h3>🤖 Bot Status</h3>
            {botStatus ? (
              <div className="status-info">
                <div className="status-grid">
                  <div className="status-item">
                    <span className="label">Status:</span>
                    <span className={`value ${botStatus.isEnabled ? 'active' : 'inactive'}`}>
                      {botStatus.isEnabled ? '✅ ACTIVE' : '⏸️ INACTIVE'}
                    </span>
                  </div>
                  <div className="status-item">
                    <span className="label">Confidence Threshold:</span>
                    <span className="value">{(botStatus.confidenceThreshold * 100).toFixed(0)}%</span>
                  </div>
                  <div className="status-item">
                    <span className="label">Trade Allocation:</span>
                    <span className="value">{botStatus.tradeAllocation}%</span>
                  </div>
                  <div className="status-item">
                    <span className="label">Total Trades:</span>
                    <span className="value">{botStatus.stats?.totalTrades || 0}</span>
                  </div>
                  <div className="status-item">
                    <span className="label">Successful Trades:</span>
                    <span className="value success">{botStatus.stats?.successfulTrades || 0}</span>
                  </div>
                  <div className="status-item">
                    <span className="label">Failed Trades:</span>
                    <span className="value error">{botStatus.stats?.failedTrades || 0}</span>
                  </div>
                  <div className="status-item">
                    <span className="label">Win Rate:</span>
                    <span className="value">{botStatus.stats?.winRate || 0}%</span>
                  </div>
                  <div className="status-item">
                    <span className="label">Total P&L:</span>
                    <span className={`value ${(botStatus.stats?.totalPnL || 0) >= 0 ? 'success' : 'error'}`}>
                      ${(botStatus.stats?.totalPnL || 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="no-data">Bot status not available.</p>
            )}
          </section>

          {/* High Confidence Signals Section */}
          <section className="high-confidence-signals-section">
            <h3>🎯 High Confidence Signals ({signals?.length || 0})</h3>
            {signals && signals.length > 0 ? (
              <div className="signals-list">
                <table className="signals-table">
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      <th>Direction</th>
                      <th>Confidence</th>
                      <th>Allocation</th>
                      <th>Status</th>
                      <th>Received</th>
                    </tr>
                  </thead>
                  <tbody>
                    {signals.map((signal, index) => (
                      <tr key={signal.id || index} className={`signal-row ${signal.status}`}>
                        <td className="symbol">
                          <strong>{signal.symbol}</strong>
                        </td>
                        <td className={`direction ${signal.direction?.toLowerCase()}`}>
                          {signal.direction === 'buy' ? '📈 BUY UP' : signal.direction === 'sell' ? '📉 SELL DOWN' : signal.direction}
                        </td>
                        <td className="confidence">
                          <div className="confidence-bar-container">
                            <div 
                              className="confidence-bar" 
                              style={{ width: `${parseFloat(signal.confidencePercent)}%` }}
                            />
                            <span className="confidence-text">{signal.confidencePercent}%</span>
                          </div>
                        </td>
                        <td className="allocation">{signal.tradeSize}%</td>
                        <td className={`status ${signal.status}`}>
                          {signal.status === 'executed' ? '✅ Executed' : '⏳ Pending'}
                          {signal.executedAt && (
                            <div className="executed-time">
                              {new Date(signal.executedAt).toLocaleTimeString()}
                            </div>
                          )}
                        </td>
                        <td className="timestamp">
                          {new Date(signal.timestamp).toLocaleTimeString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="no-data">No high confidence signals received yet. Signals will appear here as they arrive.</p>
            )}
          </section>

          {/* Active Trades Section */}
          {botStatus?.activeTrades && botStatus.activeTrades.length > 0 && (
            <section className="active-trades-section">
              <h3>📊 Active Trades ({botStatus.activeTrades.length})</h3>
              <div className="trades-list">
                <table className="trades-table">
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      <th>Type</th>
                      <th>Entry Price</th>
                      <th>Size</th>
                      <th>Confidence</th>
                      <th>Entry Time</th>
                      <th>Exit Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {botStatus.activeTrades.map((trade, index) => (
                      <tr key={index} className="trade-row">
                        <td className="symbol">{trade.symbol}</td>
                        <td className={`type ${trade.direction}`}>{trade.tradeType}</td>
                        <td className="price">${trade.entryPrice?.toFixed(4)}</td>
                        <td className="size">{trade.tradeSize}%</td>
                        <td className="confidence">{(trade.confidence * 100).toFixed(1)}%</td>
                        <td className="timestamp">
                          {new Date(trade.entryTime).toLocaleTimeString()}
                        </td>
                        <td className="timestamp">
                          {new Date(trade.exitTime).toLocaleTimeString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Pending Signals Section */}
          {botStatus?.pendingSignals && botStatus.pendingSignals.length > 0 && (
            <section className="pending-signals-section">
              <h3>⏳ Pending Signals ({botStatus.pendingSignals.length})</h3>
              <div className="pending-list">
                {botStatus.pendingSignals.map((signal, index) => (
                  <div key={index} className="pending-item">
                    <span className="symbol">{signal.symbol}</span>
                    <span className="direction">{signal.direction === 'buy' ? '📈 BUY' : '📉 SELL'}</span>
                    <span className="confidence">{(signal.confidence * 100).toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <style>{`
          .high-confidence-signal-display {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.7);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 1000;
          }

          .signal-display-modal {
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            border: 2px solid #00d4ff;
            border-radius: 12px;
            max-width: 1200px;
            width: 90%;
            max-height: 90vh;
            overflow-y: auto;
            box-shadow: 0 0 30px rgba(0, 212, 255, 0.3);
            color: #fff;
          }

          .modal-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 20px;
            border-bottom: 2px solid #00d4ff;
            background: rgba(0, 212, 255, 0.1);
          }

          .modal-header h2 {
            margin: 0;
            font-size: 1.5em;
            color: #00d4ff;
          }

          .close-button {
            background: none;
            border: none;
            color: #fff;
            font-size: 1.5em;
            cursor: pointer;
            transition: color 0.3s;
          }

          .close-button:hover {
            color: #ff4444;
          }

          .modal-body {
            padding: 20px;
            display: flex;
            flex-direction: column;
            gap: 20px;
          }

          section {
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(0, 212, 255, 0.3);
            border-radius: 8px;
            padding: 15px;
          }

          section h3 {
            margin: 0 0 15px 0;
            color: #00d4ff;
            font-size: 1.1em;
          }

          /* Account Balance Section */
          .balance-info {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
          }

          .balance-card {
            background: rgba(0, 100, 255, 0.1);
            border: 1px solid rgba(0, 212, 255, 0.5);
            border-radius: 6px;
            padding: 12px;
            text-align: center;
          }

          .balance-card.demo {
            background: rgba(255, 165, 0, 0.1);
            border-color: rgba(255, 165, 0, 0.5);
          }

          .balance-label {
            font-size: 0.9em;
            color: #aaa;
            margin-bottom: 5px;
          }

          .balance-value {
            font-size: 1.3em;
            font-weight: bold;
            color: #00ff88;
          }

          /* Status Grid */
          .status-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 10px;
          }

          .status-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 8px;
            background: rgba(255, 255, 255, 0.03);
            border-radius: 4px;
            border-left: 3px solid #00d4ff;
          }

          .status-item .label {
            color: #aaa;
            font-size: 0.9em;
          }

          .status-item .value {
            font-weight: bold;
            color: #00ff88;
          }

          .status-item .value.active {
            color: #00ff88;
          }

          .status-item .value.inactive {
            color: #ff6b6b;
          }

          .status-item .value.success {
            color: #00ff88;
          }

          .status-item .value.error {
            color: #ff6b6b;
          }

          /* Signals Table */
          .signals-table,
          .trades-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 0.9em;
          }

          .signals-table th,
          .trades-table th {
            background: rgba(0, 212, 255, 0.1);
            color: #00d4ff;
            padding: 10px;
            text-align: left;
            border-bottom: 2px solid #00d4ff;
            font-weight: bold;
          }

          .signals-table td,
          .trades-table td {
            padding: 10px;
            border-bottom: 1px solid rgba(0, 212, 255, 0.2);
          }

          .signal-row,
          .trade-row {
            transition: background 0.3s;
          }

          .signal-row:hover,
          .trade-row:hover {
            background: rgba(0, 212, 255, 0.1);
          }

          .signal-row.executed {
            opacity: 0.7;
          }

          .symbol {
            font-weight: bold;
            color: #00d4ff;
          }

          .direction {
            font-weight: bold;
          }

          .direction.buy {
            color: #00ff88;
          }

          .direction.sell {
            color: #ff6b6b;
          }

          .confidence-bar-container {
            display: flex;
            align-items: center;
            gap: 8px;
          }

          .confidence-bar {
            height: 6px;
            background: linear-gradient(90deg, #ff6b6b, #ffaa00, #00ff88);
            border-radius: 3px;
            min-width: 40px;
            flex: 1;
          }

          .confidence-text {
            font-size: 0.85em;
            color: #00ff88;
            font-weight: bold;
            min-width: 40px;
          }

          .status {
            text-align: center;
            font-weight: bold;
          }

          .status.executed {
            color: #00ff88;
          }

          .status.pending_execution {
            color: #ffaa00;
            animation: pulse 1s infinite;
          }

          .executed-time {
            font-size: 0.8em;
            color: #aaa;
            margin-top: 3px;
          }

          .timestamp {
            color: #aaa;
            font-size: 0.85em;
          }

          .no-data {
            color: #aaa;
            text-align: center;
            padding: 15px;
            font-style: italic;
          }

          .type {
            font-weight: bold;
          }

          .type.buy {
            color: #00ff88;
          }

          .type.sell {
            color: #ff6b6b;
          }

          .price,
          .size {
            color: #00d4ff;
            font-weight: bold;
          }

          /* Pending List */
          .pending-list {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 10px;
          }

          .pending-item {
            background: rgba(255, 165, 0, 0.1);
            border: 1px solid rgba(255, 165, 0, 0.5);
            border-radius: 6px;
            padding: 10px;
            display: flex;
            flex-direction: column;
            gap: 5px;
            text-align: center;
          }

          .pending-item .symbol {
            color: #00d4ff;
            font-weight: bold;
          }

          .pending-item .direction {
            font-size: 0.9em;
          }

          .pending-item .confidence {
            color: #ffaa00;
            font-weight: bold;
            font-size: 0.85em;
          }

          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.7; }
          }

          @media (max-width: 768px) {
            .signal-display-modal {
              width: 95%;
              max-height: 95vh;
            }

            .balance-info,
            .status-grid,
            .pending-list {
              grid-template-columns: 1fr;
            }

            .modal-header h2 {
              font-size: 1.2em;
            }
          }
        `}</style>
      </div>
    </div>
  );
};

export default HighConfidenceSignalDisplay;