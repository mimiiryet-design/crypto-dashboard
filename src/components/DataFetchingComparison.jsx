/**
 * Data Fetching Comparison Component
 * Shows side-by-side comparison of old vs new data fetching approaches
 */

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { apiConfig } from '../utils/ApiConfig.js';
import { useUnifiedMarketData } from '../hooks/useUnifiedMarketData';

const DataFetchingComparison = ({ symbol = 'BTCUSDT' }) => {
  const [showComparison, setShowComparison] = useState(false);
  
  // Old approach - multiple separate API calls (for demonstration)
  const [oldApproachData, setOldApproachData] = useState({
    marketData: null,
    binanceData: null,
    orderBook: null,
    loading: true,
    errors: [],
    apiCallCount: 0,
    startTime: null
  });

  // New approach - unified data fetching
  const {
    marketData,
    binanceDataREST,
    orderBookData,
    newsSentiment,
    aiPrediction,
    loading: unifiedLoading,
    error: unifiedError,
    connectionStatus,
    lastUpdate
  } = useUnifiedMarketData(symbol, {
    enableWebSocket: true,
    includeOrderBook: true
  });

  // Simulate old approach with multiple API calls
  useEffect(() => {
    if (!showComparison) return;

    const fetchOldWay = async () => {
      const startTime = Date.now();
      setOldApproachData(prev => ({ 
        ...prev, 
        loading: true, 
        errors: [], 
        apiCallCount: 0,
        startTime 
      }));

      const errors = [];
      let apiCallCount = 0;

      // Simulate the multiple API calls from App.jsx
      try {
        // CoinGecko call
        apiCallCount++;
        const coinMapping = { BTCUSDT: 'bitcoin', ETHUSDT: 'ethereum' };
        const coinId = coinMapping[symbol];
        
        if (coinId) {
          const marketResponse = await axios.get(
            `https://api.coingecko.com/api/v3/coins/${coinId}?sparkline=true`,
            { timeout: 15000 }
          );
          setOldApproachData(prev => ({ ...prev, marketData: marketResponse.data }));
        }
      } catch (error) {
        errors.push('CoinGecko API failed');
      }

      try {
        // Binance REST call
        apiCallCount++;
        const binanceResponse = await axios.get(
          apiConfig.getBinanceUrl(`/api/v3/ticker/24hr?symbol=${symbol}`),
          { timeout: 15000 }
        );
        setOldApproachData(prev => ({ ...prev, binanceData: binanceResponse.data }));
      } catch (error) {
        errors.push('Binance REST API failed');
      }

      try {
        // Order book call
        apiCallCount++;
        const orderBookResponse = await axios.get(
          apiConfig.getBinanceUrl(`/api/v3/depth?symbol=${symbol}&limit=20`),
          { timeout: 8000 }
        );
        setOldApproachData(prev => ({ ...prev, orderBook: orderBookResponse.data }));
      } catch (error) {
        errors.push('Order book API failed');
      }

      const endTime = Date.now();
      setOldApproachData(prev => ({
        ...prev,
        loading: false,
        errors,
        apiCallCount,
        loadTime: endTime - startTime
      }));
    };

    fetchOldWay();
  }, [symbol, showComparison]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'connected': return '#00ff00';
      case 'loading': return '#ffaa00';
      case 'error': return '#ff0000';
      default: return '#888';
    }
  };

  return (
    <div style={{
      padding: '20px',
      background: 'linear-gradient(135deg, rgba(0,0,0,0.9), rgba(20,20,30,0.9))',
      color: 'white',
      borderRadius: '12px',
      border: '1px solid rgba(255,255,255,0.15)',
      backdropFilter: 'blur(15px)',
      maxWidth: '1200px',
      margin: '20px auto'
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '20px'
      }}>
        <h2 style={{ margin: 0 }}>📊 Data Fetching Strategy Comparison</h2>
        <button
          onClick={() => setShowComparison(!showComparison)}
          style={{
            padding: '10px 20px',
            background: showComparison ? 'rgba(255,0,0,0.2)' : 'rgba(0,255,0,0.2)',
            border: `1px solid ${showComparison ? '#ff0000' : '#00ff00'}`,
            color: 'white',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          {showComparison ? '🛑 Stop Comparison' : '▶️ Start Comparison'}
        </button>
      </div>

      {showComparison && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '20px',
          marginTop: '20px'
        }}>
          {/* Old Approach */}
          <div style={{
            background: 'rgba(255,0,0,0.1)',
            border: '1px solid rgba(255,0,0,0.3)',
            borderRadius: '8px',
            padding: '20px'
          }}>
            <h3 style={{ 
              margin: '0 0 15px 0', 
              color: '#ff6666',
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
            }}>
              ❌ Old Approach (Current App.jsx)
              {oldApproachData.loading && <span style={{ fontSize: '14px' }}>🔄</span>}
            </h3>

            <div style={{ fontSize: '14px', marginBottom: '15px' }}>
              <div><strong>Method:</strong> Multiple separate useEffect hooks</div>
              <div><strong>API Calls:</strong> {oldApproachData.apiCallCount}</div>
              <div><strong>Load Time:</strong> {oldApproachData.loadTime ? `${oldApproachData.loadTime}ms` : 'Measuring...'}</div>
              <div><strong>Errors:</strong> {oldApproachData.errors.length}</div>
            </div>

            <div style={{ fontSize: '12px', marginBottom: '15px' }}>
              <div style={{ color: '#ff9999' }}><strong>Issues:</strong></div>
              <div>• Redundant API calls</div>
              <div>• No data sharing</div>
              <div>• Individual error handling</div>
              <div>• No request caching</div>
              <div>• Multiple WebSocket connections</div>
            </div>

            <div style={{ fontSize: '12px' }}>
              <div><strong>Data Status:</strong></div>
              <div style={{ color: oldApproachData.marketData ? '#00ff00' : '#ff0000' }}>
                • CoinGecko: {oldApproachData.marketData ? '✅ Loaded' : '❌ Loading/Failed'}
              </div>
              <div style={{ color: oldApproachData.binanceData ? '#00ff00' : '#ff0000' }}>
                • Binance REST: {oldApproachData.binanceData ? '✅ Loaded' : '❌ Loading/Failed'}
              </div>
              <div style={{ color: oldApproachData.orderBook ? '#00ff00' : '#ff0000' }}>
                • Order Book: {oldApproachData.orderBook ? '✅ Loaded' : '❌ Loading/Failed'}
              </div>
            </div>

            {oldApproachData.errors.length > 0 && (
              <div style={{
                marginTop: '10px',
                padding: '10px',
                background: 'rgba(255,0,0,0.2)',
                borderRadius: '4px',
                fontSize: '12px'
              }}>
                <strong>Errors:</strong>
                {oldApproachData.errors.map((error, index) => (
                  <div key={index}>• {error}</div>
                ))}
              </div>
            )}
          </div>

          {/* New Approach */}
          <div style={{
            background: 'rgba(0,255,0,0.1)',
            border: '1px solid rgba(0,255,0,0.3)',
            borderRadius: '8px',
            padding: '20px'
          }}>
            <h3 style={{ 
              margin: '0 0 15px 0', 
              color: '#66ff66',
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
            }}>
              ✅ New Approach (Unified Strategy)
              {unifiedLoading && <span style={{ fontSize: '14px' }}>🔄</span>}
            </h3>

            <div style={{ fontSize: '14px', marginBottom: '15px' }}>
              <div><strong>Method:</strong> Single unified hook</div>
              <div><strong>API Calls:</strong> 1 (batched)</div>
              <div><strong>Status:</strong> 
                <span style={{ color: getStatusColor(connectionStatus), marginLeft: '5px' }}>
                  {connectionStatus}
                </span>
              </div>
              <div><strong>Last Update:</strong> {lastUpdate?.toLocaleTimeString() || 'N/A'}</div>
            </div>

            <div style={{ fontSize: '12px', marginBottom: '15px' }}>
              <div style={{ color: '#99ff99' }}><strong>Benefits:</strong></div>
              <div>• Consolidated API requests</div>
              <div>• Shared data caching</div>
              <div>• Unified error handling</div>
              <div>• Automatic retries</div>
              <div>• Smart WebSocket management</div>
            </div>

            <div style={{ fontSize: '12px' }}>
              <div><strong>Data Status:</strong></div>
              <div style={{ color: marketData ? '#00ff00' : '#ff0000' }}>
                • CoinGecko: {marketData ? '✅ Loaded' : '❌ Loading/Failed'}
              </div>
              <div style={{ color: binanceDataREST ? '#00ff00' : '#ff0000' }}>
                • Binance REST: {binanceDataREST ? '✅ Loaded' : '❌ Loading/Failed'}
              </div>
              <div style={{ color: orderBookData ? '#00ff00' : '#ff0000' }}>
                • Order Book: {orderBookData ? '✅ Loaded' : '❌ Loading/Failed'}
              </div>
              <div style={{ color: newsSentiment ? '#00ff00' : '#ff0000' }}>
                • Sentiment: {newsSentiment || 'Generating...'}
              </div>
              <div style={{ color: aiPrediction ? '#00ff00' : '#ff0000' }}>
                • AI Prediction: {aiPrediction || 'Analyzing...'}
              </div>
            </div>

            {unifiedError && (
              <div style={{
                marginTop: '10px',
                padding: '10px',
                background: 'rgba(255,165,0,0.2)',
                borderRadius: '4px',
                fontSize: '12px'
              }}>
                <strong>Error:</strong> {unifiedError}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Summary */}
      <div style={{
        marginTop: '20px',
        padding: '15px',
        background: 'rgba(0,100,255,0.1)',
        border: '1px solid rgba(0,100,255,0.3)',
        borderRadius: '8px'
      }}>
        <h4 style={{ margin: '0 0 10px 0', color: '#66aaff' }}>
          📈 Performance Summary
        </h4>
        <div style={{ fontSize: '14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
          <div>
            <strong>API Efficiency:</strong><br />
            Old: 3+ separate calls<br />
            New: 1 batched call
          </div>
          <div>
            <strong>Error Handling:</strong><br />
            Old: Individual try/catch<br />
            New: Centralized with fallbacks
          </div>
          <div>
            <strong>Data Sharing:</strong><br />
            Old: No sharing<br />
            New: Cached & shared
          </div>
          <div>
            <strong>WebSocket:</strong><br />
            Old: Multiple connections<br />
            New: Single managed connection
          </div>
        </div>
      </div>

      {/* Implementation Note */}
      <div style={{
        marginTop: '15px',
        padding: '10px',
        background: 'rgba(255,255,255,0.05)',
        borderRadius: '6px',
        fontSize: '12px',
        color: '#ccc'
      }}>
        <strong>💡 Implementation Note:</strong> The unified approach reduces redundant API calls, 
        improves error handling, and provides better data consistency across components. 
        To implement, replace multiple useEffect hooks in App.jsx with the useUnifiedMarketData hook.
      </div>
    </div>
  );
};

export default DataFetchingComparison;