/**
 * Symbol Tester Component - Debug Dogecoin Loading Issues
 * Quick test component to verify symbol loading
 */

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { apiConfig } from '../utils/ApiConfig.js';

function SymbolTester() {
  const [testResults, setTestResults] = useState({});
  const [isLoading, setIsLoading] = useState(false);

  const coinMapping = {
    BTCUSDT: 'bitcoin',
    ETHUSDT: 'ethereum',
    DOGEUSDT: 'dogecoin',
    SHIBUSDT: 'shiba-inu'
  };

  const testSymbol = async (symbol) => {
    const coinId = coinMapping[symbol];
    const results = {
      symbol,
      coinId,
      coingecko: { status: 'testing', data: null, error: null },
      binance: { status: 'testing', data: null, error: null },
      websocket: { status: 'testing', connected: false, error: null }
    };

    setTestResults(prev => ({ ...prev, [symbol]: results }));

    // Test CoinGecko API
    try {
      console.log(`Testing CoinGecko for ${symbol} (${coinId})`);
      const cgResponse = await axios.get(
        `https://api.coingecko.com/api/v3/coins/${coinId}?sparkline=false`,
        { timeout: 10000 }
      );
      results.coingecko = {
        status: 'success',
        data: {
          name: cgResponse.data.name,
          price: cgResponse.data.market_data.current_price.usd,
          change24h: cgResponse.data.market_data.price_change_percentage_24h
        },
        error: null
      };
    } catch (error) {
      results.coingecko = {
        status: 'error',
        data: null,
        error: error.message
      };
    }

    // Test Binance API
    try {
      console.log(`Testing Binance for ${symbol}`);
      const binanceResponse = await axios.get(
        apiConfig.getBinanceUrl(`/api/v3/ticker/24hr?symbol=${symbol}`),
        { timeout: 10000 }
      );
      results.binance = {
        status: 'success',
        data: {
          price: parseFloat(binanceResponse.data.lastPrice),
          change24h: parseFloat(binanceResponse.data.priceChangePercent),
          volume: parseFloat(binanceResponse.data.volume)
        },
        error: null
      };
    } catch (error) {
      results.binance = {
        status: 'error',
        data: null,
        error: error.message
      };
    }

    // Test WebSocket
    try {
      console.log(`Testing WebSocket for ${symbol}`);
      const ws = new WebSocket(`wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@ticker`);
      
      const timeout = setTimeout(() => {
        ws.close();
        results.websocket = {
          status: 'timeout',
          connected: false,
          error: 'Connection timeout'
        };
        setTestResults(prev => ({ ...prev, [symbol]: { ...results } }));
      }, 5000);

      ws.onopen = () => {
        clearTimeout(timeout);
        results.websocket = {
          status: 'success',
          connected: true,
          error: null
        };
        ws.close();
        setTestResults(prev => ({ ...prev, [symbol]: { ...results } }));
      };

      ws.onerror = (error) => {
        clearTimeout(timeout);
        results.websocket = {
          status: 'error',
          connected: false,
          error: 'WebSocket connection failed'
        };
        setTestResults(prev => ({ ...prev, [symbol]: { ...results } }));
      };
    } catch (error) {
      results.websocket = {
        status: 'error',
        connected: false,
        error: error.message
      };
    }

    setTestResults(prev => ({ ...prev, [symbol]: { ...results } }));
  };

  const testAllSymbols = async () => {
    setIsLoading(true);
    setTestResults({});
    
    for (const symbol of Object.keys(coinMapping)) {
      await testSymbol(symbol);
      // Small delay between tests
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    setIsLoading(false);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'success': return '#10b981';
      case 'error': return '#ef4444';
      case 'timeout': return '#f59e0b';
      case 'testing': return '#6b7280';
      default: return '#6b7280';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'success': return '✅';
      case 'error': return '❌';
      case 'timeout': return '⏰';
      case 'testing': return '🔄';
      default: return '⚪';
    }
  };

  return (
    <div className="bg-gray-800 rounded-lg p-6 m-4">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-white">🔍 Symbol Connection Tester</h2>
        <button
          onClick={testAllSymbols}
          disabled={isLoading}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg disabled:opacity-50"
        >
          {isLoading ? '🔄 Testing...' : '🧪 Test All Symbols'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Object.keys(coinMapping).map(symbol => {
          const result = testResults[symbol];
          return (
            <div key={symbol} className="bg-gray-700 rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold text-white">{symbol}</h3>
                <span className="text-sm text-gray-400">
                  {result?.coinId || coinMapping[symbol]}
                </span>
              </div>

              {result && (
                <div className="space-y-2">
                  {/* CoinGecko Test */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-300">CoinGecko API</span>
                    <div className="flex items-center space-x-2">
                      <span>{getStatusIcon(result.coingecko.status)}</span>
                      <span 
                        className="text-sm font-medium"
                        style={{ color: getStatusColor(result.coingecko.status) }}
                      >
                        {result.coingecko.status}
                      </span>
                    </div>
                  </div>
                  {result.coingecko.data && (
                    <div className="text-xs text-gray-400 ml-4">
                      ${result.coingecko.data.price?.toLocaleString()} 
                      ({result.coingecko.data.change24h?.toFixed(2)}%)
                    </div>
                  )}
                  {result.coingecko.error && (
                    <div className="text-xs text-red-400 ml-4">
                      {result.coingecko.error}
                    </div>
                  )}

                  {/* Binance Test */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-300">Binance API</span>
                    <div className="flex items-center space-x-2">
                      <span>{getStatusIcon(result.binance.status)}</span>
                      <span 
                        className="text-sm font-medium"
                        style={{ color: getStatusColor(result.binance.status) }}
                      >
                        {result.binance.status}
                      </span>
                    </div>
                  </div>
                  {result.binance.data && (
                    <div className="text-xs text-gray-400 ml-4">
                      ${result.binance.data.price?.toLocaleString()} 
                      ({result.binance.data.change24h?.toFixed(2)}%)
                    </div>
                  )}
                  {result.binance.error && (
                    <div className="text-xs text-red-400 ml-4">
                      {result.binance.error}
                    </div>
                  )}

                  {/* WebSocket Test */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-300">WebSocket</span>
                    <div className="flex items-center space-x-2">
                      <span>{getStatusIcon(result.websocket.status)}</span>
                      <span 
                        className="text-sm font-medium"
                        style={{ color: getStatusColor(result.websocket.status) }}
                      >
                        {result.websocket.status}
                      </span>
                    </div>
                  </div>
                  {result.websocket.error && (
                    <div className="text-xs text-red-400 ml-4">
                      {result.websocket.error}
                    </div>
                  )}
                </div>
              )}

              {!result && (
                <div className="text-gray-400 text-sm">Click "Test All Symbols" to start</div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-6 p-4 bg-blue-900 rounded-lg">
        <h4 className="text-blue-400 font-medium mb-2">💡 Debugging Tips</h4>
        <ul className="text-blue-300 text-sm space-y-1">
          <li>• If CoinGecko fails: Check if the coin ID is correct</li>
          <li>• If Binance fails: Check if the symbol format is correct (e.g., DOGEUSDT)</li>
          <li>• If WebSocket fails: Check network connectivity and firewall</li>
          <li>• Slow loading usually means API timeouts or rate limiting</li>
        </ul>
      </div>
    </div>
  );
}

export default SymbolTester;