/**
 * Technical Analysis Component
 * Display technical indicators and analysis
 */

import React, { useState, useEffect } from 'react';
import { marketDataService } from '../services/MarketDataService';

function TechnicalAnalysis({ marketData, symbol }) {
  const [historicalData, setHistoricalData] = useState([]);
  const [technicalIndicators, setTechnicalIndicators] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadHistoricalData();
  }, [symbol]);

  const loadHistoricalData = async () => {
    setIsLoading(true);
    try {
      const data = await marketDataService.getHistoricalData(symbol, '1h', 100);
      setHistoricalData(data);
      calculateTechnicalIndicators(data);
    } catch (error) {
      console.error('Error loading historical data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const calculateTechnicalIndicators = (data) => {
    if (data.length < 20) return;

    const closes = data.map(d => d.close);
    const highs = data.map(d => d.high);
    const lows = data.map(d => d.low);
    const volumes = data.map(d => d.volume);

    // Simple Moving Averages
    const sma20 = calculateSMA(closes, 20);
    const sma50 = calculateSMA(closes, 50);

    // RSI
    const rsi = calculateRSI(closes, 14);

    // MACD
    const macd = calculateMACD(closes);

    // Bollinger Bands
    const bollingerBands = calculateBollingerBands(closes, 20, 2);

    // Volume analysis
    const avgVolume = volumes.slice(-20).reduce((sum, v) => sum + v, 0) / 20;
    const volumeRatio = volumes[volumes.length - 1] / avgVolume;

    // Support and Resistance
    const supportResistance = findSupportResistance(highs, lows);

    setTechnicalIndicators({
      sma20: sma20[sma20.length - 1],
      sma50: sma50[sma50.length - 1],
      rsi: rsi[rsi.length - 1],
      macd: macd.macd[macd.macd.length - 1],
      macdSignal: macd.signal[macd.signal.length - 1],
      macdHistogram: macd.histogram[macd.histogram.length - 1],
      bollingerUpper: bollingerBands.upper[bollingerBands.upper.length - 1],
      bollingerMiddle: bollingerBands.middle[bollingerBands.middle.length - 1],
      bollingerLower: bollingerBands.lower[bollingerBands.lower.length - 1],
      volumeRatio,
      avgVolume,
      support: supportResistance.support,
      resistance: supportResistance.resistance,
      trend: determineTrend(closes, sma20, sma50),
      momentum: calculateMomentum(closes)
    });
  };

  // Technical indicator calculations
  const calculateSMA = (data, period) => {
    const sma = [];
    for (let i = period - 1; i < data.length; i++) {
      const sum = data.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      sma.push(sum / period);
    }
    return sma;
  };

  const calculateRSI = (data, period) => {
    const gains = [];
    const losses = [];
    
    for (let i = 1; i < data.length; i++) {
      const change = data[i] - data[i - 1];
      gains.push(change > 0 ? change : 0);
      losses.push(change < 0 ? Math.abs(change) : 0);
    }

    const rsi = [];
    for (let i = period - 1; i < gains.length; i++) {
      const avgGain = gains.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
      const avgLoss = losses.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
      
      if (avgLoss === 0) {
        rsi.push(100);
      } else {
        const rs = avgGain / avgLoss;
        rsi.push(100 - (100 / (1 + rs)));
      }
    }
    
    return rsi;
  };

  const calculateMACD = (data) => {
    const ema12 = calculateEMA(data, 12);
    const ema26 = calculateEMA(data, 26);
    
    const macd = [];
    for (let i = 0; i < Math.min(ema12.length, ema26.length); i++) {
      macd.push(ema12[i] - ema26[i]);
    }
    
    const signal = calculateEMA(macd, 9);
    const histogram = [];
    
    for (let i = 0; i < Math.min(macd.length, signal.length); i++) {
      histogram.push(macd[i] - signal[i]);
    }
    
    return { macd, signal, histogram };
  };

  const calculateEMA = (data, period) => {
    const ema = [];
    const multiplier = 2 / (period + 1);
    
    ema[0] = data[0];
    for (let i = 1; i < data.length; i++) {
      ema[i] = (data[i] * multiplier) + (ema[i - 1] * (1 - multiplier));
    }
    
    return ema;
  };

  const calculateBollingerBands = (data, period, stdDev) => {
    const sma = calculateSMA(data, period);
    const upper = [];
    const middle = [];
    const lower = [];
    
    for (let i = 0; i < sma.length; i++) {
      const dataSlice = data.slice(i, i + period);
      const mean = sma[i];
      const variance = dataSlice.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / period;
      const standardDeviation = Math.sqrt(variance);
      
      middle.push(mean);
      upper.push(mean + (standardDeviation * stdDev));
      lower.push(mean - (standardDeviation * stdDev));
    }
    
    return { upper, middle, lower };
  };

  const findSupportResistance = (highs, lows) => {
    const recentHighs = highs.slice(-20);
    const recentLows = lows.slice(-20);
    
    const resistance = Math.max(...recentHighs);
    const support = Math.min(...recentLows);
    
    return { support, resistance };
  };

  const determineTrend = (closes, sma20, sma50) => {
    const currentPrice = closes[closes.length - 1];
    const sma20Current = sma20[sma20.length - 1];
    const sma50Current = sma50[sma50.length - 1];
    
    if (currentPrice > sma20Current && sma20Current > sma50Current) {
      return 'Bullish';
    } else if (currentPrice < sma20Current && sma20Current < sma50Current) {
      return 'Bearish';
    } else {
      return 'Neutral';
    }
  };

  const calculateMomentum = (data) => {
    if (data.length < 10) return 0;
    const current = data[data.length - 1];
    const previous = data[data.length - 10];
    return ((current - previous) / previous) * 100;
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  };

  const getIndicatorColor = (value, type) => {
    switch (type) {
      case 'rsi':
        if (value > 70) return 'text-red-400';
        if (value < 30) return 'text-green-400';
        return 'text-yellow-400';
      case 'trend':
        if (value === 'Bullish') return 'text-green-400';
        if (value === 'Bearish') return 'text-red-400';
        return 'text-yellow-400';
      case 'macd':
        return value > 0 ? 'text-green-400' : 'text-red-400';
      default:
        return 'text-white';
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
        <span className="ml-3 text-gray-400">Loading technical analysis...</span>
      </div>
    );
  }

  if (!technicalIndicators) {
    return (
      <div className="text-center py-12">
        <div className="text-gray-400">Unable to calculate technical indicators</div>
        <button
          onClick={loadHistoricalData}
          className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Technical Overview */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-4">Technical Analysis - {symbol}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <h3 className="text-gray-400 text-sm font-medium">Overall Trend</h3>
            <div className={`text-2xl font-bold mt-2 ${getIndicatorColor(technicalIndicators.trend, 'trend')}`}>
              {technicalIndicators.trend}
            </div>
          </div>

          <div>
            <h3 className="text-gray-400 text-sm font-medium">RSI (14)</h3>
            <div className={`text-2xl font-bold mt-2 ${getIndicatorColor(technicalIndicators.rsi, 'rsi')}`}>
              {technicalIndicators.rsi?.toFixed(2)}
            </div>
            <div className="text-sm text-gray-400 mt-1">
              {technicalIndicators.rsi > 70 ? 'Overbought' : technicalIndicators.rsi < 30 ? 'Oversold' : 'Neutral'}
            </div>
          </div>

          <div>
            <h3 className="text-gray-400 text-sm font-medium">MACD</h3>
            <div className={`text-2xl font-bold mt-2 ${getIndicatorColor(technicalIndicators.macdHistogram, 'macd')}`}>
              {technicalIndicators.macdHistogram?.toFixed(4)}
            </div>
            <div className="text-sm text-gray-400 mt-1">
              {technicalIndicators.macdHistogram > 0 ? 'Bullish' : 'Bearish'}
            </div>
          </div>
        </div>
      </div>

      {/* Moving Averages */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-bold text-white mb-4">Moving Averages</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="text-gray-400 text-sm font-medium">SMA 20</h4>
            <div className="text-xl font-bold text-white mt-2">
              {formatCurrency(technicalIndicators.sma20)}
            </div>
            <div className={`text-sm mt-1 ${
              marketData?.price > technicalIndicators.sma20 ? 'text-green-400' : 'text-red-400'
            }`}>
              {marketData?.price > technicalIndicators.sma20 ? 'Above' : 'Below'} current price
            </div>
          </div>

          <div>
            <h4 className="text-gray-400 text-sm font-medium">SMA 50</h4>
            <div className="text-xl font-bold text-white mt-2">
              {formatCurrency(technicalIndicators.sma50)}
            </div>
            <div className={`text-sm mt-1 ${
              marketData?.price > technicalIndicators.sma50 ? 'text-green-400' : 'text-red-400'
            }`}>
              {marketData?.price > technicalIndicators.sma50 ? 'Above' : 'Below'} current price
            </div>
          </div>
        </div>
      </div>

      {/* Bollinger Bands */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-bold text-white mb-4">Bollinger Bands</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <h4 className="text-gray-400 text-sm font-medium">Upper Band</h4>
            <div className="text-xl font-bold text-white mt-2">
              {formatCurrency(technicalIndicators.bollingerUpper)}
            </div>
          </div>

          <div>
            <h4 className="text-gray-400 text-sm font-medium">Middle Band (SMA 20)</h4>
            <div className="text-xl font-bold text-white mt-2">
              {formatCurrency(technicalIndicators.bollingerMiddle)}
            </div>
          </div>

          <div>
            <h4 className="text-gray-400 text-sm font-medium">Lower Band</h4>
            <div className="text-xl font-bold text-white mt-2">
              {formatCurrency(technicalIndicators.bollingerLower)}
            </div>
          </div>
        </div>

        <div className="mt-4 p-4 bg-gray-700 rounded-lg">
          <div className="text-sm text-gray-300">
            Current price position: 
            <span className={`ml-2 font-medium ${
              marketData?.price > technicalIndicators.bollingerUpper ? 'text-red-400' :
              marketData?.price < technicalIndicators.bollingerLower ? 'text-green-400' :
              'text-yellow-400'
            }`}>
              {marketData?.price > technicalIndicators.bollingerUpper ? 'Above upper band (Overbought)' :
               marketData?.price < technicalIndicators.bollingerLower ? 'Below lower band (Oversold)' :
               'Within bands (Normal)'}
            </span>
          </div>
        </div>
      </div>

      {/* Support & Resistance */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-bold text-white mb-4">Support & Resistance</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="text-gray-400 text-sm font-medium">Resistance Level</h4>
            <div className="text-xl font-bold text-red-400 mt-2">
              {formatCurrency(technicalIndicators.resistance)}
            </div>
            <div className="text-sm text-gray-400 mt-1">
              Distance: {((technicalIndicators.resistance - marketData?.price) / marketData?.price * 100).toFixed(2)}%
            </div>
          </div>

          <div>
            <h4 className="text-gray-400 text-sm font-medium">Support Level</h4>
            <div className="text-xl font-bold text-green-400 mt-2">
              {formatCurrency(technicalIndicators.support)}
            </div>
            <div className="text-sm text-gray-400 mt-1">
              Distance: {((marketData?.price - technicalIndicators.support) / marketData?.price * 100).toFixed(2)}%
            </div>
          </div>
        </div>
      </div>

      {/* Volume Analysis */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-bold text-white mb-4">Volume Analysis</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="text-gray-400 text-sm font-medium">Volume Ratio</h4>
            <div className={`text-xl font-bold mt-2 ${
              technicalIndicators.volumeRatio > 1.5 ? 'text-green-400' :
              technicalIndicators.volumeRatio < 0.5 ? 'text-red-400' :
              'text-yellow-400'
            }`}>
              {technicalIndicators.volumeRatio?.toFixed(2)}x
            </div>
            <div className="text-sm text-gray-400 mt-1">
              {technicalIndicators.volumeRatio > 1.5 ? 'High volume' :
               technicalIndicators.volumeRatio < 0.5 ? 'Low volume' :
               'Normal volume'}
            </div>
          </div>

          <div>
            <h4 className="text-gray-400 text-sm font-medium">Average Volume (20 periods)</h4>
            <div className="text-xl font-bold text-white mt-2">
              {technicalIndicators.avgVolume?.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* Momentum */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-bold text-white mb-4">Momentum Analysis</h3>
        <div>
          <h4 className="text-gray-400 text-sm font-medium">10-Period Momentum</h4>
          <div className={`text-xl font-bold mt-2 ${
            technicalIndicators.momentum > 5 ? 'text-green-400' :
            technicalIndicators.momentum < -5 ? 'text-red-400' :
            'text-yellow-400'
          }`}>
            {technicalIndicators.momentum?.toFixed(2)}%
          </div>
          <div className="text-sm text-gray-400 mt-1">
            {technicalIndicators.momentum > 5 ? 'Strong positive momentum' :
             technicalIndicators.momentum < -5 ? 'Strong negative momentum' :
             'Weak momentum'}
          </div>
        </div>
      </div>
    </div>
  );
}

export default TechnicalAnalysis;