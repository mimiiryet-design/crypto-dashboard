/**
 * CryptoMarket Component
 * Displays a comprehensive market view with virtualized lists for better performance
 */

import React, { useState, useEffect } from 'react';
import VirtualizedCryptoList from './VirtualizedCryptoList';
import { optimizedMarketDataService } from '../services/OptimizedMarketDataService';

function CryptoMarket() {
  const [selectedSymbol, setSelectedSymbol] = useState('BTC-USDT');
  const [cryptoDetails, setCryptoDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load crypto details when symbol changes
  useEffect(() => {
    const loadCryptoDetails = async () => {
      setIsLoading(true);
      try {
        const details = await optimizedMarketDataService.getCryptoDetails(selectedSymbol);
        setCryptoDetails(details);
        setIsLoading(false);
      } catch (err) {
        console.error('Error loading crypto details:', err);
        setError('Failed to load cryptocurrency details');
        setIsLoading(false);
      }
    };

    loadCryptoDetails();
  }, [selectedSymbol]);

  // Format currency values
  const formatCurrency = (value) => {
    if (value === undefined || value === null) return 'N/A';
    
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USDT',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  };

  // Format percentage values
  const formatPercent = (value) => {
    if (value === undefined || value === null) return 'N/A';
    
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  // Format large numbers (e.g., market cap, volume)
  const formatLargeNumber = (value) => {
    if (value === undefined || value === null) return 'N/A';
    
    if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`;
    if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
    if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
    if (value >= 1e3) return `$${(value / 1e3).toFixed(2)}K`;
    return `$${value.toFixed(2)}`;
  };

  // Handle symbol selection
  const handleSymbolSelect = (symbol) => {
    setSelectedSymbol(symbol);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Crypto List (Left Side) */}
      <div className="lg:col-span-2">
        <VirtualizedCryptoList 
          onSymbolSelect={handleSymbolSelect}
          selectedSymbol={selectedSymbol}
        />
      </div>

      {/* Crypto Details (Right Side) */}
      <div className="lg:col-span-1">
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-bold text-white mb-4">
            {cryptoDetails?.name || selectedSymbol} Details
          </h2>

          {isLoading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500 mb-4"></div>
              <div className="text-gray-400">Loading details...</div>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <div className="text-red-400 mb-2">⚠️ {error}</div>
              <button 
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
                onClick={() => window.location.reload()}
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Price Overview */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-2xl font-bold text-white">
                    {formatCurrency(cryptoDetails?.price)}
                  </div>
                  <div className={`text-sm ${cryptoDetails?.change24h >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {formatPercent(cryptoDetails?.change24h)} ({formatCurrency(cryptoDetails?.changeAmount)})
                  </div>
                </div>
                <div className="text-4xl">
                  {cryptoDetails?.icon || '💰'}
                </div>
              </div>

              {/* Market Stats */}
              <div>
                <h3 className="text-lg font-medium text-white mb-3">Market Stats</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-gray-400 text-sm">Market Cap</div>
                    <div className="text-white">{formatLargeNumber(cryptoDetails?.marketCap)}</div>
                  </div>
                  <div>
                    <div className="text-gray-400 text-sm">Volume (24h)</div>
                    <div className="text-white">{formatLargeNumber(cryptoDetails?.volume)}</div>
                  </div>
                  <div>
                    <div className="text-gray-400 text-sm">24h High</div>
                    <div className="text-white">{formatCurrency(cryptoDetails?.high24h)}</div>
                  </div>
                  <div>
                    <div className="text-gray-400 text-sm">24h Low</div>
                    <div className="text-white">{formatCurrency(cryptoDetails?.low24h)}</div>
                  </div>
                  <div>
                    <div className="text-gray-400 text-sm">All-Time High</div>
                    <div className="text-white">{formatCurrency(cryptoDetails?.allTimeHigh)}</div>
                  </div>
                  <div>
                    <div className="text-gray-400 text-sm">ATH Date</div>
                    <div className="text-white">{cryptoDetails?.allTimeHighDate?.toLocaleDateString()}</div>
                  </div>
                </div>
              </div>

              {/* Supply Info */}
              <div>
                <h3 className="text-lg font-medium text-white mb-3">Supply</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-gray-400 text-sm">Circulating Supply</div>
                    <div className="text-white">{cryptoDetails?.circulatingSupply?.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-gray-400 text-sm">Total Supply</div>
                    <div className="text-white">{cryptoDetails?.totalSupply?.toLocaleString()}</div>
                  </div>
                </div>
              </div>

              {/* Links */}
              <div>
                <h3 className="text-lg font-medium text-white mb-3">Links</h3>
                <div className="flex flex-wrap gap-2">
                  <a 
                    href={cryptoDetails?.website} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-1 px-3 rounded-lg transition-colors"
                  >
                    Website
                  </a>
                  <a 
                    href={cryptoDetails?.explorer} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-1 px-3 rounded-lg transition-colors"
                  >
                    Explorer
                  </a>
                  <a 
                    href={cryptoDetails?.reddit} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-1 px-3 rounded-lg transition-colors"
                  >
                    Reddit
                  </a>
                  <a 
                    href={cryptoDetails?.twitter} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-1 px-3 rounded-lg transition-colors"
                  >
                    Twitter
                  </a>
                </div>
              </div>

              {/* Description */}
              <div>
                <h3 className="text-lg font-medium text-white mb-3">About</h3>
                <p className="text-gray-300">
                  {cryptoDetails?.description || 'No description available.'}
                </p>
              </div>

              {/* Quick Actions */}
              <div className="pt-4 border-t border-gray-700">
                <div className="grid grid-cols-2 gap-3">
                  <button className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-lg transition-colors">
                    Buy {selectedSymbol.replace('USDT', '')}
                  </button>
                  <button className="bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-4 rounded-lg transition-colors">
                    Sell {selectedSymbol.replace('USDT', '')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default CryptoMarket;