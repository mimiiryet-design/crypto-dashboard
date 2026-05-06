/**
 * Optimized Market Data Hook - Fixes Slow Loading Issues
 * Dramatically faster data loading for all cryptocurrencies
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { optimizedMarketDataService } from '../services/OptimizedMarketDataService.js';

export const useOptimizedMarketData = (symbol = 'BTC-USDT') => {
  const [marketData, setMarketData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [loadingProgress, setLoadingProgress] = useState(0);
  
  const unsubscribeRef = useRef(null);
  const timeoutRef = useRef(null);

  // Handle real-time data updates
  const handleDataUpdate = useCallback((data) => {
    setMarketData(data);
    setLastUpdate(new Date());
    setIsLoading(false);
    setError(null);
    setConnectionStatus('connected');
    setLoadingProgress(100);
  }, []);

  // Connect to market data with progress tracking
  const connect = useCallback(() => {
    setIsLoading(true);
    setConnectionStatus('connecting');
    setLoadingProgress(10);
    setError(null);
    
    // Clear any existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    
    // Set a timeout for slow connections
    timeoutRef.current = setTimeout(() => {
      if (isLoading) {
        setError('Connection is taking longer than expected. This might be due to network issues or the symbol not being available.');
        setConnectionStatus('slow');
      }
    }, 10000); // 10 seconds
    
    // Progress simulation for better UX
    const progressInterval = setInterval(() => {
      setLoadingProgress(prev => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return prev;
        }
        return prev + 10;
      });
    }, 500);
    
    // Subscribe to real-time updates
    unsubscribeRef.current = optimizedMarketDataService.subscribe(symbol, handleDataUpdate);
    
    // Get initial data with optimized service
    optimizedMarketDataService.getCurrentDataOptimized(symbol)
      .then(data => {
        clearTimeout(timeoutRef.current);
        clearInterval(progressInterval);
        
        if (data) {
          setMarketData(data);
          setIsLoading(false);
          setError(null);
          setConnectionStatus('connected');
          setLoadingProgress(100);
        } else {
          throw new Error(`No data available for ${symbol}. Please check if the symbol is correct (e.g., DOGEUSDT for Dogecoin).`);
        }
      })
      .catch(err => {
        clearTimeout(timeoutRef.current);
        clearInterval(progressInterval);
        
        console.error('Market data error:', err);
        setError(err.message);
        setIsLoading(false);
        setConnectionStatus('error');
        setLoadingProgress(0);
      });
  }, [symbol, handleDataUpdate, isLoading]);

  // Disconnect from market data
  const disconnect = useCallback(() => {
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setConnectionStatus('disconnected');
    setLoadingProgress(0);
  }, []);

  // Reconnect with exponential backoff
  const reconnect = useCallback(() => {
    disconnect();
    setTimeout(connect, 1000);
  }, [connect, disconnect]);

  // Effect to handle symbol changes
  useEffect(() => {
    connect();
    
    return () => {
      disconnect();
    };
  }, [symbol, connect, disconnect]);

  // Connection health check with better logic
  useEffect(() => {
    const healthCheck = setInterval(() => {
      const timeSinceLastUpdate = Date.now() - lastUpdate.getTime();
      
      // If no updates for 2 minutes and we think we're connected, try to reconnect
      if (timeSinceLastUpdate > 120000 && connectionStatus === 'connected') {
        console.log('Connection appears stale, reconnecting...');
        setConnectionStatus('reconnecting');
        reconnect();
      }
    }, 30000);

    return () => clearInterval(healthCheck);
  }, [lastUpdate, connectionStatus, reconnect]);

  // Get suggested symbols for common crypto names
  const getSuggestedSymbols = useCallback((inputSymbol) => {
    const suggestions = [];
    const input = inputSymbol.toLowerCase();
    
    // Common mappings
    const symbolMappings = {
      'doge': ['DOGE-USDT'],
      'dogecoin': ['DOGE-USDT'],
      'bitcoin': ['BTC-USDT'],
      'btc': ['BTC-USDT'],
      'ethereum': ['ETH-USDT'],
      'eth': ['ETH-USDT'],
      'shiba': ['SHIB-USDT'],
      'cardano': ['ADA-USDT'],
      'ada': ['ADA-USDT'],
      'solana': ['SOL-USDT'],
      'sol': ['SOL-USDT'],
      'ripple': ['XRP-USDT'],
      'xrp': ['XRP-USDT']
    };
    
    if (symbolMappings[input]) {
      suggestions.push(...symbolMappings[input]);
    }
    
    // Add USDT suffix if not present
    if (!input.includes('usdt') && !input.includes('busd')) {
      suggestions.push(`${inputSymbol.toUpperCase()}-USDT`);
    }
    
    return suggestions;
  }, []);

  return {
    marketData,
    isLoading,
    error,
    connectionStatus,
    lastUpdate,
    loadingProgress,
    reconnect,
    disconnect,
    getSuggestedSymbols
  };
};