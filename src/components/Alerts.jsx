/**
 * Alert Management Component
 * Create, manage, and monitor price and technical alerts
 */

import React, { useState } from 'react';

function Alerts({ alerts, alertSystem, marketData, symbol }) {
  const [showCreateAlert, setShowCreateAlert] = useState(false);
  const [newAlert, setNewAlert] = useState({
    type: 'price',
    symbol: symbol,
    condition: 'above',
    value: marketData?.price || '',
    message: ''
  });

  const handleCreateAlert = () => {
    if (!newAlert.value) return;

    const value = parseFloat(newAlert.value);
    let alertId;

    switch (newAlert.type) {
      case 'price':
        alertId = alertSystem.createPriceAlert(
          newAlert.symbol,
          value,
          newAlert.condition,
          newAlert.message
        );
        break;
      case 'technical':
        alertId = alertSystem.createTechnicalAlert(
          newAlert.symbol,
          'rsi', // Default to RSI for now
          newAlert.condition,
          value,
          newAlert.message
        );
        break;
      case 'portfolio':
        alertId = alertSystem.createPortfolioAlert(
          'total_pnl_percent',
          value,
          newAlert.message
        );
        break;
    }

    if (alertId) {
      setNewAlert({
        type: 'price',
        symbol: symbol,
        condition: 'above',
        value: '',
        message: ''
      });
      setShowCreateAlert(false);
    }
  };

  const handleDeleteAlert = (alertId) => {
    if (window.confirm('Delete this alert?')) {
      alertSystem.deleteAlert(alertId);
    }
  };

  const handleDismissAlert = (alertId) => {
    alertSystem.dismissAlert(alertId);
  };

  const formatDateTime = (timestamp) => {
    return new Date(timestamp).toLocaleString();
  };

  const getAlertIcon = (alert) => {
    switch (alert.type) {
      case 'price': return '💰';
      case 'technical': return '📊';
      case 'portfolio': return '💼';
      default: return '🚨';
    }
  };

  const getConditionText = (condition) => {
    switch (condition) {
      case 'above': return 'Above';
      case 'below': return 'Below';
      case 'crosses': return 'Crosses';
      default: return condition;
    }
  };

  return (
    <div className="space-y-6">
      {/* Alert Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-gray-400 text-sm font-medium">Active Alerts</h3>
          <div className="text-2xl font-bold text-white mt-2">
            {alerts.alerts.filter(a => a.active && !a.triggered).length}
          </div>
        </div>

        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-gray-400 text-sm font-medium">Triggered Alerts</h3>
          <div className="text-2xl font-bold text-red-400 mt-2">
            {alerts.activeAlerts.length}
          </div>
        </div>

        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-gray-400 text-sm font-medium">Total Alerts</h3>
          <div className="text-2xl font-bold text-white mt-2">
            {alerts.alerts.length}
          </div>
        </div>
      </div>

      {/* Create Alert */}
      <div className="bg-gray-800 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-white">Alert Management</h2>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => alertSystem.toggleSound()}
              className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
            >
              🔊 Sound {alertSystem.soundEnabled ? 'On' : 'Off'}
            </button>
            <button
              onClick={() => setShowCreateAlert(!showCreateAlert)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
            >
              {showCreateAlert ? 'Cancel' : '+ Create Alert'}
            </button>
          </div>
        </div>

        {showCreateAlert && (
          <div className="border-t border-gray-700 pt-4">
            <h3 className="text-lg font-bold text-white mb-4">Create New Alert</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label className="block text-gray-400 text-sm font-medium mb-2">Type</label>
                <select
                  value={newAlert.type}
                  onChange={(e) => setNewAlert({ ...newAlert, type: e.target.value })}
                  className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white"
                >
                  <option value="price">Price Alert</option>
                  <option value="technical">Technical Alert</option>
                  <option value="portfolio">Portfolio Alert</option>
                </select>
              </div>

              {newAlert.type !== 'portfolio' && (
                <div>
                  <label className="block text-gray-400 text-sm font-medium mb-2">Symbol</label>
                  <input
                    type="text"
                    value={newAlert.symbol}
                    onChange={(e) => setNewAlert({ ...newAlert, symbol: e.target.value })}
                    className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white"
                    placeholder="BTCUSDT"
                  />
                </div>
              )}

              <div>
                <label className="block text-gray-400 text-sm font-medium mb-2">Condition</label>
                <select
                  value={newAlert.condition}
                  onChange={(e) => setNewAlert({ ...newAlert, condition: e.target.value })}
                  className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white"
                >
                  <option value="above">Above</option>
                  <option value="below">Below</option>
                </select>
              </div>

              <div>
                <label className="block text-gray-400 text-sm font-medium mb-2">
                  {newAlert.type === 'price' ? 'Price' : newAlert.type === 'portfolio' ? 'Percentage' : 'Value'}
                </label>
                <input
                  type="number"
                  value={newAlert.value}
                  onChange={(e) => setNewAlert({ ...newAlert, value: e.target.value })}
                  className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white"
                  placeholder={newAlert.type === 'price' ? '50000' : newAlert.type === 'portfolio' ? '10' : '70'}
                  step={newAlert.type === 'price' ? '0.01' : '0.1'}
                />
              </div>

              <div>
                <label className="block text-gray-400 text-sm font-medium mb-2">Message (Optional)</label>
                <input
                  type="text"
                  value={newAlert.message}
                  onChange={(e) => setNewAlert({ ...newAlert, message: e.target.value })}
                  className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white"
                  placeholder="Custom alert message"
                />
              </div>
            </div>

            <div className="flex space-x-4 mt-4">
              <button
                onClick={handleCreateAlert}
                className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
              >
                Create Alert
              </button>
              <button
                onClick={() => setShowCreateAlert(false)}
                className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Active Triggered Alerts */}
      {alerts.activeAlerts.length > 0 && (
        <div className="bg-red-900 border border-red-700 rounded-lg p-6">
          <h3 className="text-lg font-bold text-red-400 mb-4">🚨 Triggered Alerts</h3>
          <div className="space-y-3">
            {alerts.activeAlerts.map((alert) => (
              <div key={alert.id} className="flex items-center justify-between bg-red-800 rounded-lg p-4">
                <div className="flex items-center space-x-3">
                  <span className="text-2xl">{getAlertIcon(alert)}</span>
                  <div>
                    <div className="text-white font-medium">{alert.message}</div>
                    <div className="text-red-300 text-sm">
                      Triggered at {formatDateTime(alert.triggeredAt)}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleDismissAlert(alert.id)}
                  className="bg-red-600 hover:bg-red-700 text-white font-medium py-1 px-3 rounded transition-colors"
                >
                  Dismiss
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* All Alerts */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-bold text-white mb-4">All Alerts</h3>
        {alerts.alerts.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            No alerts created yet. Create your first alert to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-400 border-b border-gray-700">
                  <th className="text-left py-3">Type</th>
                  <th className="text-left py-3">Symbol</th>
                  <th className="text-left py-3">Condition</th>
                  <th className="text-left py-3">Value</th>
                  <th className="text-left py-3">Status</th>
                  <th className="text-left py-3">Created</th>
                  <th className="text-right py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {alerts.alerts.map((alert) => (
                  <tr key={alert.id} className="border-b border-gray-700">
                    <td className="py-3">
                      <span className="flex items-center space-x-2">
                        <span>{getAlertIcon(alert)}</span>
                        <span className="text-white capitalize">{alert.type}</span>
                      </span>
                    </td>
                    <td className="py-3 text-white">{alert.symbol || 'Portfolio'}</td>
                    <td className="py-3 text-white">{getConditionText(alert.condition)}</td>
                    <td className="py-3 text-white">
                      {alert.type === 'price' ? `$${alert.targetPrice || alert.value}` : alert.value}
                    </td>
                    <td className="py-3">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        alert.triggered 
                          ? 'bg-red-600 text-white' 
                          : alert.active 
                            ? 'bg-green-600 text-white' 
                            : 'bg-gray-600 text-white'
                      }`}>
                        {alert.triggered ? 'Triggered' : alert.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 text-gray-400">{formatDateTime(alert.created)}</td>
                    <td className="text-right py-3">
                      <button
                        onClick={() => handleDeleteAlert(alert.id)}
                        className="bg-red-600 hover:bg-red-700 text-white text-xs font-medium py-1 px-2 rounded transition-colors"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Alert History */}
      {alerts.alertHistory.length > 0 && (
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-bold text-white mb-4">Recent Alert History</h3>
          <div className="space-y-2">
            {alerts.alertHistory.slice(0, 10).map((alert, index) => (
              <div key={`${alert.id}-${index}`} className="flex items-center justify-between py-2 border-b border-gray-700">
                <div className="flex items-center space-x-3">
                  <span>{getAlertIcon(alert)}</span>
                  <div>
                    <div className="text-white text-sm">{alert.message}</div>
                    <div className="text-gray-400 text-xs">
                      {formatDateTime(alert.triggeredAt)}
                    </div>
                  </div>
                </div>
                <div className="text-gray-400 text-xs">
                  {alert.symbol || 'Portfolio'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default Alerts;