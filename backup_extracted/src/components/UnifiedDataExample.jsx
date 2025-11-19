/**
 * Example Component Demonstrating Unified Data Fetching Strategy
 * This replaces the multiple useEffect hooks in App.jsx with a single consolidated approach
 */

import React, { useState } from 'react';
import { useUnifiedMarketData } from '../hooks/useUnifiedMarketData';

const UnifiedDataExample = ({ symbol = 'BTCUSDT' }) => {
  const [riskLevel, setRiskLevel] = useState('medium');
  
  // Single hook replaces all the separate useEffect hooks from App.jsx:
  // - CoinGecko market data fetch
  // - Binance REST API calls
  // - Binance WebSocket connection
  // - Order book data fetch
  // - News sentiment analysis
  // - AI prediction generation
  const {
    // All the data that was previously fetched separately
    marketData,
    binanceDataREST,
    binanceDataWS,
    orderBookData,
    newsSentiment,
    aiPrediction,
    
    // Status information
    loading,
    error,
    connectionStatus,
    lastUpdate,
    
    // Helper functions for unified data access
    getCurrentPrice,
    get24hChange,
    getVolume,
    
    // Control functions
    refresh,
    reconnectWebSocket
  } = useUnifiedMarketData(symbol, {
    enableWebSocket: true,
    refreshInterval: 30000,
    autoRefresh: true,
    includeOrderBook: true,
    includeHistorical: false
  });

  // Get connection status color
  const getStatusColor = () => {
    switch (connectionStatus) {
      case 'connected': return '#00ff00';
      case 'connecting': return '#ffaa00';
      case 'reconnecting': return '#ff6600';
      case 'error': return '#ff0000';
      default: return '#888';
    }
  };

  // Get status text
  const getStatusText = () => {
    switch (connectionStatus) {
      case 'connected': return '🟢 Live Data';
      case 'connecting': return '🟡 Connecting...';
      case 'reconnecting': return '🟠 Reconnecting...';
      case 'error': return '🔴 Connection Error';
      default: return '⚪ Unknown';
    }
  };

  if (loading) {
    return (
      <div style={{
        padding: '20px',
        background: 'linear-gradient(135deg, rgba(0,0,0,0.9), rgba(20,20,30,0.9))',
        color: 'white',
        borderRadius: '12px',
        textAlign: 'center'
      }}>
        <div style={{ fontSize: '24px', marginBottom: '10px' }}>🔄</div>
        <div>Loading unified market data...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        padding: '20px',
        background: 'linear-gradient(135deg, rgba(255,0,0,0.1), rgba(255,100,100,0.1))',
        color: 'white',
        borderRadius: '12px',
        textAlign: 'center',
        border: '1px solid rgba(255,0,0,0.3)'
      }}>
        <div style={{ fontSize: '24px', marginBottom: '10px' }}>❌</div>
        <div>Error: {error}</div>
        <button 
          onClick={refresh}
          style={{
            marginTop: '10px',
            padding: '8px 16px',
            background: 'rgba(255,0,0,0.2)',
            border: '1px solid #ff0000',
            color: 'white',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  const currentPrice = getCurrentPrice();
  const change24h = get24hChange();
  const volume = getVolume();

  return (
    <div style={{
      padding: '20px',
      background: 'linear-gradient(135deg, rgba(0,0,0,0.9), rgba(20,20,30,0.9))',
      color: 'white',
      borderRadius: '12px',
      border: '1px solid rgba(255,255,255,0.15)',
      backdropFilter: 'blur(15px)',
      boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
    }}>
      {/* Header with status */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '20px',
        paddingBottom: '10px',
        borderBottom: '1px solid rgba(255,255,255,0.1)'
      }}>
        <h2 style={{ margin: 0, fontSize: '18px' }}>
          🚀 Unified Data Dashboard - {symbol}
        </h2>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontSize: '12px'
        }}>
          <span style={{ color: getStatusColor() }}>
            {getStatusText()}
          </span>
          {lastUpdate && (
            <span style={{ color: '#888' }}>
              Updated: {lastUpdate.toLocaleTimeString()}
            </span>
          )}
        </div>
      </div>

      {/* Performance Comparison */}
      <div style={{
        background: 'rgba(0,255,0,0.1)',
        border: '1px solid rgba(0,255,0,0.3)',
        borderRadius: '8px',
        padding: '15px',
        marginBottom: '20px'
      }}>
        <h3 style={{ margin: '0 0 10px 0', color: '#00ff88' }}>
          ✅ Performance Improvements
        </h3>
        <div style={{ fontSize: '14px', lineHeight: '1.6' }}>
          <div>• <strong>Reduced API Calls:</strong> 5 separate useEffect hooks → 1 unified hook</div>
          <div>• <strong>Shared Caching:</strong> Data cached and shared between components</div>
          <div>• <strong>Batch Requests:</strong> Multiple data types fetched in parallel</div>
          <div>• <strong>Smart Reconnection:</strong> Intelligent WebSocket management</div>
          <div>• <strong>Error Handling:</strong> Centralized error management with fallbacks</div>
        </div>
      </div>

      {/* Current Data Display */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '15px',
        marginBottom: '20px'
      }}>
        {/* Price Information */}
        <div style={{
          background: 'rgba(255,255,255,0.05)',
          padding: '15px',
          borderRadius: '8px',
          border: '1px solid rgba(255,255,255,0.1)'
        }}>
          <h4 style={{ margin: '0 0 10px 0', color: '#00aaff' }}>💰 Price Data</h4>
          <div style={{ fontSize: '14px' }}>
            <div><strong>Current:</strong> ${currentPrice?.toLocaleString() || 'Loading...'}</div>
            <div style={{ color: change24h >= 0 ? '#00ff00' : '#ff0000' }}>
              <strong>24h Change:</strong> {change24h?.toFixed(2) || 'N/A'}%
            </div>
            <div><strong>Volume:</strong> {volume ? `$${(volume / 1e9).toFixed(2)}B` : 'N/A'}</div>
          </div>
        </div>

        {/* AI Analysis */}
        <div style={{
          background: 'rgba(255,255,255,0.05)',
          padding: '15px',
          borderRadius: '8px',
          border: '1px solid rgba(255,255,255,0.1)'
        }}>
          <h4 style={{ margin: '0 0 10px 0', color: '#ff6600' }}>🧠 AI Analysis</h4>
          <div style={{ fontSize: '14px' }}>
            <div><strong>Sentiment:</strong> {newsSentiment}</div>
            <div style={{ 
              color: aiPrediction === 'Buy' ? '#00ff00' : 
                     aiPrediction === 'Sell' ? '#ff0000' : '#ffaa00' 
            }}>
              <strong>AI Prediction:</strong> {aiPrediction}
            </div>
          </div>
        </div>

        {/* Connection Info */}
        <div style={{
          background: 'rgba(255,255,255,0.05)',
          padding: '15px',
          borderRadius: '8px',
          border: '1px solid rgba(255,255,255,0.1)'
        }}>
          <h4 style={{ margin: '0 0 10px 0', color: '#aa00ff' }}>🔗 Data Sources</h4>
          <div style={{ fontSize: '12px' }}>
            <div>✅ CoinGecko: {marketData ? 'Connected' : 'Loading...'}</div>
            <div>✅ Binance REST: {binanceDataREST ? 'Connected' : 'Loading...'}</div>
            <div>✅ Binance WS: {binanceDataWS ? 'Live' : 'Connecting...'}</div>
            <div>✅ Order Book: {orderBookData ? 'Active' : 'Loading...'}</div>
          </div>
        </div>
      </div>

      {/* Control Panel */}
      <div style={{
        display: 'flex',
        gap: '10px',
        flexWrap: 'wrap',
        marginTop: '20px',
        paddingTop: '15px',
        borderTop: '1px solid rgba(255,255,255,0.1)'
      }}>
        <button
          onClick={refresh}
          style={{
            padding: '8px 16px',
            background: 'rgba(0,100,255,0.2)',
            border: '1px solid #0064ff',
            color: 'white',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '12px'
          }}
        >
          🔄 Refresh Data
        </button>
        
        <button
          onClick={reconnectWebSocket}
          style={{
            padding: '8px 16px',
            background: 'rgba(255,165,0,0.2)',
            border: '1px solid #ffa500',
            color: 'white',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '12px'
          }}
        >
          🔌 Reconnect WebSocket
        </button>

        <select
          value={riskLevel}
          onChange={(e) => setRiskLevel(e.target.value)}
          style={{
            padding: '8px 12px',
            background: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.3)',
            color: 'white',
            borderRadius: '4px',
            fontSize: '12px'
          }}
        >
          <option value="low">Low Risk</option>
          <option value="medium">Medium Risk</option>
          <option value="high">High Risk</option>
        </select>
      </div>

      {/* Technical Details */}
      <details style={{ marginTop: '20px' }}>
        <summary style={{ 
          cursor: 'pointer', 
          color: '#888', 
          fontSize: '14px',
          marginBottom: '10px'
        }}>
          🔧 Technical Implementation Details
        </summary>
        <div style={{
          background: 'rgba(0,0,0,0.3)',
          padding: '15px',
          borderRadius: '8px',
          fontSize: '12px',
          fontFamily: 'monospace',
          color: '#ccc',
          marginTop: '10px'
        }}>
          <div><strong>Before (App.jsx):</strong></div>
          <div>• 5 separate useEffect hooks</div>
          <div>• Multiple axios.get() calls</div>
          <div>• Separate WebSocket management</div>
          <div>• Individual error handling</div>
          <div>• No data sharing between components</div>
          <br />
          <div><strong>After (Unified Strategy):</strong></div>
          <div>• 1 consolidated useUnifiedMarketData hook</div>
          <div>• Batch API requests with caching</div>
          <div>• Centralized WebSocket management</div>
          <div>• Unified error handling with fallbacks</div>
          <div>• Shared data cache across components</div>
          <div>• Automatic retry and reconnection logic</div>
        </div>
      </details>
    </div>
  );
};

export default UnifiedDataExample;