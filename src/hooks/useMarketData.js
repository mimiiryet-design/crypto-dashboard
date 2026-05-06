/**
 * Custom Hook for Market Data Management
 * Dramatically improves data handling and state management
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { marketDataService } from '../services/MarketDataService.js';
import { useErrorHandler } from './useErrorHandler.js';

export const useMarketData = (symbol = 'BTC-USDT') => {
  const [marketData, setMarketData] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [lastUpdate, setLastUpdate] = useState(new Date());
  
  const unsubscribeRef = useRef(null);
  const { 
    executeNetworkRequest, 
    executeWebSocketOperation,
    isLoading, 
    errors, 
    clearAllErrors,
    ErrorTypes 
  } = useErrorHandler({
    defaultErrorType: ErrorTypes.NETWORK,
    showToastByDefault: false // We'll handle connection errors differently
  });

  // Handle real-time data updates
  const handleDataUpdate = useCallback((data) => {
    setMarketData(data);
    setLastUpdate(new Date());
    clearAllErrors();
    setConnectionStatus('connected');
  }, [clearAllErrors]);

  // Connect to market data
  const connect = useCallback(async () => {
    setConnectionStatus('connecting');
    clearAllErrors();
    
    try {
      // Subscribe to real-time updates
      unsubscribeRef.current = marketDataService.subscribe(symbol, handleDataUpdate);
      
      // Get initial data
      await executeNetworkRequest(
        () => marketDataService.getCurrentData(symbol),
        {
          context: { symbol, operation: 'initial_data_fetch' },
          onSuccess: (data) => {
            if (data) {
              setMarketData(data);
              setConnectionStatus('connected');
            }
          },
          onError: () => {
            setConnectionStatus('error');
          }
        }
      );
    } catch (error) {
      setConnectionStatus('error');
      // Error is already handled by executeNetworkRequest
    }
  }, [symbol, handleDataUpdate, executeNetworkRequest, clearAllErrors]);

  // Disconnect from market data
  const disconnect = useCallback(() => {
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }
    setConnectionStatus('disconnected');
  }, []);

  // Reconnect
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

  // Connection health check
  useEffect(() => {
    const healthCheck = setInterval(() => {
      const timeSinceLastUpdate = Date.now() - lastUpdate.getTime();
      
      // If no updates for 2 minutes, try to reconnect
      if (timeSinceLastUpdate > 120000 && connectionStatus === 'connected') {
        console.log('Connection appears stale, reconnecting...');
        setConnectionStatus('reconnecting');
        reconnect();
      }
    }, 30000);

    return () => clearInterval(healthCheck);
  }, [lastUpdate, connectionStatus, reconnect]);

  return {
    marketData,
    isLoading,
    errors,
    connectionStatus,
    lastUpdate,
    reconnect,
    disconnect,
    hasErrors: errors.length > 0,
    latestError: errors[0] || null
  };
};