/**
 * VirtualizedCryptoList Component
 * Efficiently renders large lists of cryptocurrencies using virtualization
 */

import React, { useState, useEffect, useCallback } from 'react';
import { FixedSizeList as List } from 'react-window';
import { optimizedMarketDataService } from '../services/OptimizedMarketDataService';

function VirtualizedCryptoList({ onSymbolSelect, selectedSymbol }) {
  // State for crypto data
  const [cryptoList, setCryptoList] = useState([]);
  const [filteredList, setFilteredList] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortConfig, setSortConfig] = useState({
    key: 'marketCap',
    direction: 'desc'
  });

  // Fetch crypto data
  useEffect(() => {
    const fetchCryptoData = async () => {
      setIsLoading(true);
      try {
        // Get data from service
        const data = await optimizedMarketDataService.getAllCryptoData();
        setCryptoList(data);
        setFilteredList(data);
        setIsLoading(false);
      } catch (err) {
        console.error('Error fetching crypto data:', err);
        setError('Failed to load cryptocurrency data. Please try again later.');
        setIsLoading(false);
      }
    };

    fetchCryptoData();
  }, []);

  // Format currency values
  const formatCurrency = (value) => {
    if (value === undefined || value === null) return 'N/A';
    
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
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

  // Handle search input
  const handleSearch = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    
    if (value.trim() === '') {
      setFilteredList(cryptoList);
    } else {
      const filtered = cryptoList.filter(crypto => 
        crypto.symbol.toLowerCase().includes(value.toLowerCase()) ||
        crypto.name.toLowerCase().includes(value.toLowerCase())
      );
      setFilteredList(filtered);
    }
  };

  // Handle sorting
  const requestSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  // Apply sorting to the list
  useEffect(() => {
    const sortedList = [...filteredList].sort((a, b) => {
      if (a[sortConfig.key] === null) return 1;
      if (b[sortConfig.key] === null) return -1;
      
      if (a[sortConfig.key] < b[sortConfig.key]) {
        return sortConfig.direction === 'asc' ? -1 : 1;
      }
      if (a[sortConfig.key] > b[sortConfig.key]) {
        return sortConfig.direction === 'asc' ? 1 : -1;
      }
      return 0;
    });
    
    setFilteredList(sortedList);
  }, [sortConfig]);

  // Get sort indicator
  const getSortIndicator = (key) => {
    if (sortConfig.key !== key) return null;
    return sortConfig.direction === 'asc' ? '↑' : '↓';
  };

  // Row renderer for virtualized list
  const Row = useCallback(({ index, style }) => {
    const crypto = filteredList[index];
    
    if (!crypto) return null;
    
    const isSelected = selectedSymbol === crypto.symbol;
    
    return (
      <div 
        style={style}
        className={`flex items-center px-4 py-3 border-b border-gray-700 cursor-pointer transition-colors ${
          isSelected ? 'bg-blue-900' : 'hover:bg-gray-700'
        }`}
        onClick={() => onSymbolSelect(crypto.symbol)}
      >
        <div className="flex-shrink-0 w-10 text-center">
          <span className="text-xl">{crypto.icon || '💰'}</span>
        </div>
        <div className="flex-grow ml-3">
          <div className="flex items-center">
            <div className="font-medium text-white">{crypto.name}</div>
            <div className="ml-2 text-xs text-gray-400">{crypto.symbol}</div>
          </div>
          <div className="text-xs text-gray-400">{formatLargeNumber(crypto.marketCap)} Market Cap</div>
        </div>
        <div className="flex-shrink-0 text-right">
          <div className="font-medium text-white">{formatCurrency(crypto.price)}</div>
          <div className={`text-xs ${crypto.change24h >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            {formatPercent(crypto.change24h)}
          </div>
        </div>
      </div>
    );
  }, [filteredList, selectedSymbol, onSymbolSelect]);

  // Table header component
  const TableHeader = () => (
    <div className="flex items-center px-4 py-3 bg-gray-800 border-b border-gray-700 sticky top-0 z-10">
      <div className="flex-shrink-0 w-10"></div>
      <div className="flex-grow ml-3">
        <button 
          className="font-medium text-gray-300 hover:text-white flex items-center"
          onClick={() => requestSort('name')}
        >
          Cryptocurrency {getSortIndicator('name')}
        </button>
      </div>
      <div className="flex-shrink-0 text-right">
        <button 
          className="font-medium text-gray-300 hover:text-white flex items-center justify-end"
          onClick={() => requestSort('price')}
        >
          Price {getSortIndicator('price')}
        </button>
      </div>
    </div>
  );

  // Filter controls
  const FilterControls = () => (
    <div className="mb-4">
      <input
        type="text"
        value={searchTerm}
        onChange={handleSearch}
        placeholder="Search cryptocurrencies..."
        className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      <div className="flex justify-between mt-2 text-sm text-gray-400">
        <div>
          Showing {filteredList.length} of {cryptoList.length} cryptocurrencies
        </div>
        <div className="flex space-x-4">
          <button 
            className={`hover:text-white ${sortConfig.key === 'marketCap' ? 'text-blue-400' : ''}`}
            onClick={() => requestSort('marketCap')}
          >
            Market Cap {sortConfig.key === 'marketCap' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
          </button>
          <button 
            className={`hover:text-white ${sortConfig.key === 'change24h' ? 'text-blue-400' : ''}`}
            onClick={() => requestSort('change24h')}
          >
            24h Change {sortConfig.key === 'change24h' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
          </button>
          <button 
            className={`hover:text-white ${sortConfig.key === 'volume' ? 'text-blue-400' : ''}`}
            onClick={() => requestSort('volume')}
          >
            Volume {sortConfig.key === 'volume' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
          </button>
        </div>
      </div>
    </div>
  );

  // Loading state
  if (isLoading) {
    return (
      <div className="bg-gray-800 rounded-lg p-6">
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500 mb-4"></div>
          <div className="text-gray-400">Loading cryptocurrency data...</div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="bg-gray-800 rounded-lg p-6">
        <div className="text-center py-12">
          <div className="text-red-400 mb-2">⚠️ {error}</div>
          <button 
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-800 rounded-lg p-6">
      <h2 className="text-xl font-bold text-white mb-4">Cryptocurrency Market</h2>
      
      <FilterControls />
      
      <div className="border border-gray-700 rounded-lg overflow-hidden">
        <TableHeader />
        
        {filteredList.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-400">No cryptocurrencies found matching "{searchTerm}"</div>
          </div>
        ) : (
          <List
            height={500}
            width="100%"
            itemCount={filteredList.length}
            itemSize={70}
          >
            {Row}
          </List>
        )}
      </div>
      
      <div className="mt-4 text-xs text-gray-500">
        Data is cached and updated every 60 seconds. Last updated: {new Date().toLocaleTimeString()}
      </div>
    </div>
  );
}

export default VirtualizedCryptoList;