/**
 * Portfolio Management Component
 * Manage positions, view P&L, and track performance
 */

import React, { useState } from 'react';

function Portfolio({ portfolioData, portfolioManager, marketData, symbol }) {
  const [showAddPosition, setShowAddPosition] = useState(false);
  const [newPosition, setNewPosition] = useState({
    symbol: symbol,
    quantity: '',
    price: marketData?.price || ''
  });

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  };

  const formatPercent = (value) => {
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  const handleAddPosition = () => {
    if (newPosition.quantity && newPosition.price) {
      portfolioManager.addPosition(
        newPosition.symbol,
        parseFloat(newPosition.quantity),
        parseFloat(newPosition.price)
      );
      setNewPosition({ symbol: symbol, quantity: '', price: marketData?.price || '' });
      setShowAddPosition(false);
    }
  };

  const handleClosePosition = (positionSymbol) => {
    if (window.confirm(`Close position for ${positionSymbol}?`)) {
      portfolioManager.closePosition(positionSymbol);
    }
  };

  const positions = portfolioManager.getPositions();
  const recentTrades = portfolioManager.getRecentTrades(10);
  const tradingStats = portfolioManager.getTradingStats();

  return (
    <div className="space-y-6">
      {/* Portfolio Summary */}
      {portfolioData && (
        <div className="bg-gray-800 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-white">Portfolio Overview</h2>
            <button
              onClick={() => setShowAddPosition(!showAddPosition)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
            >
              {showAddPosition ? 'Cancel' : '+ Add Position'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div>
              <h3 className="text-gray-400 text-sm font-medium">Total Value</h3>
              <div className="text-2xl font-bold text-white mt-2">
                {formatCurrency(portfolioData.totalValue)}
              </div>
            </div>

            <div>
              <h3 className="text-gray-400 text-sm font-medium">Total Invested</h3>
              <div className="text-2xl font-bold text-white mt-2">
                {formatCurrency(portfolioData.totalInvested)}
              </div>
            </div>

            <div>
              <h3 className="text-gray-400 text-sm font-medium">Total P&L</h3>
              <div className={`text-2xl font-bold mt-2 ${
                portfolioData.totalPnL >= 0 ? 'text-green-400' : 'text-red-400'
              }`}>
                {formatCurrency(portfolioData.totalPnL)}
              </div>
              <div className={`text-sm mt-1 ${
                portfolioData.totalPnLPercent >= 0 ? 'text-green-400' : 'text-red-400'
              }`}>
                {formatPercent(portfolioData.totalPnLPercent)}
              </div>
            </div>

            <div>
              <h3 className="text-gray-400 text-sm font-medium">Positions</h3>
              <div className="text-2xl font-bold text-white mt-2">
                {portfolioData.positionCount}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Position Form */}
      {showAddPosition && (
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-bold text-white mb-4">Add New Position</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-gray-400 text-sm font-medium mb-2">Symbol</label>
              <input
                type="text"
                value={newPosition.symbol}
                onChange={(e) => setNewPosition({ ...newPosition, symbol: e.target.value })}
                className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white"
                placeholder="BTCUSDT"
              />
            </div>
            <div>
              <label className="block text-gray-400 text-sm font-medium mb-2">Quantity</label>
              <input
                type="number"
                value={newPosition.quantity}
                onChange={(e) => setNewPosition({ ...newPosition, quantity: e.target.value })}
                className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white"
                placeholder="0.001"
                step="0.000001"
              />
            </div>
            <div>
              <label className="block text-gray-400 text-sm font-medium mb-2">Average Price</label>
              <input
                type="number"
                value={newPosition.price}
                onChange={(e) => setNewPosition({ ...newPosition, price: e.target.value })}
                className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white"
                placeholder="50000"
                step="0.01"
              />
            </div>
          </div>
          <div className="flex space-x-4 mt-4">
            <button
              onClick={handleAddPosition}
              className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
            >
              Add Position
            </button>
            <button
              onClick={() => setShowAddPosition(false)}
              className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Current Positions */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-bold text-white mb-4">Current Positions</h3>
        {positions.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            No positions found. Add your first position to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-400 border-b border-gray-700">
                  <th className="text-left py-3">Symbol</th>
                  <th className="text-right py-3">Quantity</th>
                  <th className="text-right py-3">Avg Price</th>
                  <th className="text-right py-3">Current Price</th>
                  <th className="text-right py-3">Value</th>
                  <th className="text-right py-3">P&L</th>
                  <th className="text-right py-3">P&L %</th>
                  <th className="text-right py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {positions.map((position) => (
                  <tr key={position.symbol} className="border-b border-gray-700">
                    <td className="py-3 font-medium text-white">{position.symbol}</td>
                    <td className="text-right py-3 text-white">{position.quantity.toFixed(6)}</td>
                    <td className="text-right py-3 text-white">{formatCurrency(position.averagePrice)}</td>
                    <td className="text-right py-3 text-white">{formatCurrency(position.currentPrice)}</td>
                    <td className="text-right py-3 text-white">{formatCurrency(position.value)}</td>
                    <td className={`text-right py-3 ${position.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {formatCurrency(position.pnl)}
                    </td>
                    <td className={`text-right py-3 ${position.pnlPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {formatPercent(position.pnlPercent)}
                    </td>
                    <td className="text-right py-3">
                      <button
                        onClick={() => handleClosePosition(position.symbol)}
                        className="bg-red-600 hover:bg-red-700 text-white text-xs font-medium py-1 px-2 rounded transition-colors"
                      >
                        Close
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Trading Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-bold text-white mb-4">Trading Statistics</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-400">Total Trades</span>
              <span className="text-white font-medium">{tradingStats.totalTrades}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Buy Trades</span>
              <span className="text-white font-medium">{tradingStats.buyTrades}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Sell Trades</span>
              <span className="text-white font-medium">{tradingStats.sellTrades}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Total Buy Value</span>
              <span className="text-white font-medium">{formatCurrency(tradingStats.totalBuyValue)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Total Sell Value</span>
              <span className="text-white font-medium">{formatCurrency(tradingStats.totalSellValue)}</span>
            </div>
          </div>
        </div>

        {/* Recent Trades */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-bold text-white mb-4">Recent Trades</h3>
          {recentTrades.length === 0 ? (
            <div className="text-center py-4 text-gray-400">No trades yet</div>
          ) : (
            <div className="space-y-2">
              {recentTrades.map((trade) => (
                <div key={trade.id} className="flex justify-between items-center py-2 border-b border-gray-700">
                  <div>
                    <span className={`font-medium ${trade.type === 'BUY' ? 'text-green-400' : 'text-red-400'}`}>
                      {trade.type}
                    </span>
                    <span className="text-white ml-2">{trade.symbol}</span>
                  </div>
                  <div className="text-right">
                    <div className="text-white text-sm">{trade.quantity.toFixed(6)}</div>
                    <div className="text-gray-400 text-xs">{formatCurrency(trade.price)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Portfolio;