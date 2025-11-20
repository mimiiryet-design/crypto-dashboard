import React, { useEffect, useRef, useState, useCallback, useMemo, memo } from 'react';
import axios from 'axios';

// Component imports
import BacktestingPanel from './components/BacktestingPanel';
import StrategyComparison from './components/StrategyComparison';
import AdvancedBacktestingPanel from './components/AdvancedBacktestingPanel';
import SimpleApiKeyManager from './components/SimpleApiKeyManager';
import SimpleTradingBotSetup from './components/SimpleTradingBotSetup';
import InlineTradingBotSetup from './components/InlineTradingBotSetup';
import PortfolioManagementPanel from './components/PortfolioManagementPanel';
import RealPortfolioTracker from './components/RealPortfolioTracker';
import { InfiniteCapabilitiesMonitor } from './components/InfiniteCapabilitiesMonitor';

import TrustedSignalPanel from './components/TrustedSignalPanel';
import SignalListPanel from './components/SignalListPanel';
import ScalpTradingPanel from './components/ScalpTradingPanel';
import MLScalpTradingPanel from './components/MLScalpTradingPanel';
import ForexTradingPanel from './components/ForexTradingPanel';

// import AITradingBotPanel from './components/AITradingBotPanel';

// Service imports
import { OptimizedMarketDataService } from './services/OptimizedMarketDataService';
import { trustedSignalDataService } from './services/TrustedSignalDataService';
import { tradingService } from './services/TradingService';
import sharedPuppeteerBot from './services/SharedPuppeteerBot';
import { botControlService } from './services/BotControlService'; // Initialize bot signal handler

// AI Service imports
import {
  NeuralPricePrediction,
  AdvancedSentimentAnalysis,
  PatternRecognitionEngine,
  RiskAssessmentAI,
  MarketRegimeDetection,
  AIAlertSystem,
  AITradingSuggestions
} from './ai';

// Notification imports
import { NotificationManager } from './notifications/NotificationManager';
import { RealTimeAlertMonitor } from './notifications/RealTimeAlertMonitor';
import { PriceAlertManager } from './notifications/PriceAlertManager';

// Trading Management imports
import { 
  PositionSizingCalculator, 
  StopLossManager, 
  TakeProfitManager 
} from './services/TradingManagement';

// Comprehensive Risk Management System
class RiskManagementSystem {
  constructor() {
    this.positionSizer = new PositionSizingCalculator();
    this.stopLossManager = new StopLossManager();
    this.takeProfitManager = new TakeProfitManager();
    this.riskAssessment = new RiskAssessmentAI();
    this.maxPortfolioRisk = 0.02; // 2% max portfolio risk
    this.maxPositionSize = 0.1; // 10% max position size
  }

  // Comprehensive trade analysis
  analyzeTradeOpportunity(params) {
    const {
      symbol,
      entryPrice,
      direction,
      marketData,
      technicalData,
      portfolioValue,
      accountBalance
    } = params;

    // Risk Assessment
    const riskAnalysis = this.riskAssessment.assessRisk(marketData, technicalData);
    
    // Position Sizing
    const positionSizing = this.positionSizer.calculatePositionSize(
      'percentage_risk',
      {
        portfolioValue,
        riskPercentage: this.maxPortfolioRisk * 100,
        entryPrice,
        stopLossPrice: entryPrice * (direction === 'long' ? 0.95 : 1.05)
      }
    );

    // Stop Loss Calculation
    const stopLoss = this.stopLossManager.calculateStopLoss(
      'volatility_adjusted',
      {
        entryPrice,
        isLong: direction === 'long',
        volatility: riskAnalysis.factors.volatility,
        baseStopPercentage: 3
      }
    );

    // Take Profit Calculation
    const takeProfit = this.takeProfitManager.calculateTakeProfit(
      'risk_reward_ratio',
      {
        entryPrice,
        stopLossPrice: stopLoss.stopPrice,
        isLong: direction === 'long',
        riskRewardRatio: 2.5
      }
    );

    return {
      symbol,
      direction,
      entryPrice,
      riskAnalysis,
      positionSizing,
      stopLoss,
      takeProfit,
      overallRisk: this.calculateOverallRisk(riskAnalysis, positionSizing),
      recommendation: this.generateRecommendation(riskAnalysis, positionSizing)
    };
  }

  calculateOverallRisk(riskAnalysis, positionSizing) {
    const riskScore = riskAnalysis.score;
    const positionRisk = positionSizing.positionSize / 10000; // Normalize
    return Math.min(1, (riskScore + positionRisk) / 2);
  }

  generateRecommendation(riskAnalysis, positionSizing) {
    const overallRisk = this.calculateOverallRisk(riskAnalysis, positionSizing);
    
    if (overallRisk > 0.8) return 'High Risk - Consider Avoiding';
    if (overallRisk > 0.6) return 'Medium-High Risk - Reduce Position Size';
    if (overallRisk > 0.4) return 'Medium Risk - Proceed with Caution';
    if (overallRisk > 0.2) return 'Low-Medium Risk - Good Opportunity';
    return 'Low Risk - Excellent Opportunity';
  }
}

// Floating Notifications Component
const FloatingNotifications = ({ notifications, onDismiss, onMarkRead }) => {
  // Filter out empty notifications
  const validNotifications = notifications?.filter(n => n?.title && n?.message) || [];
  
  if (!validNotifications || validNotifications.length === 0) return null;

  return (
    <div style={{
      position: 'fixed',
      top: '20px',
      right: '20px',
      zIndex: 10000,
      maxWidth: '400px'
    }}>
      {validNotifications.slice(0, 5).map((notification, index) => (
        <div
          key={notification.id}
          style={{
            background: notification.type === 'error' ? 'linear-gradient(135deg, #ff6b6b, #ee5a52)' :
                       notification.type === 'warning' ? 'linear-gradient(135deg, #feca57, #ff9ff3)' :
                       notification.type === 'success' ? 'linear-gradient(135deg, #48dbfb, #0abde3)' :
                       'linear-gradient(135deg, #74b9ff, #0984e3)',
            color: 'white',
            padding: '12px 16px',
            borderRadius: '8px',
            marginBottom: '8px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            animation: `slideInRight 0.3s ease-out ${index * 0.1}s both`,
            cursor: 'pointer',
            position: 'relative',
            overflow: 'hidden'
          }}
          onClick={() => onMarkRead(notification.id)}
        >
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'linear-gradient(45deg, transparent, rgba(255,255,255,0.1), transparent)',
            animation: 'shimmer 2s infinite',
            pointerEvents: 'none'
          }} />
          
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ 
              fontSize: '14px', 
              fontWeight: 'bold',
              marginBottom: '4px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <span>{notification.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss(notification.id);
                }}
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  border: 'none',
                  color: 'white',
                  borderRadius: '50%',
                  width: '20px',
                  height: '20px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                ×
              </button>
            </div>
            <div style={{ fontSize: '12px', opacity: 0.9 }}>
              {notification.message}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

/* -------------------------------
   Enhanced Parent Component with Better UX
---------------------------------*/
const CryptoAIDashboardUnmemoized = () => {
  
  const [selectedSymbol, setSelectedSymbol] = useState('BTCUSDT');
  const [marketData, setMarketData] = useState(null);
  const [binanceDataREST, setBinanceDataREST] = useState(null);
  const [binanceDataWS, setBinanceDataWS] = useState(null);
  const [orderBookData, setOrderBookData] = useState(null);
  const [newsSentiment, setNewsSentiment] = useState('Neutral');
  const [aiPrediction, setAIPrediction] = useState('Hold');
  const [showPanels, setShowPanels] = useState(false);
  const [showHeader, setShowHeader] = useState(true);
  const [showTrustedSignals, setShowTrustedSignals] = useState(true);
  const [showSignalList, setShowSignalList] = useState(false);
  const [riskLevel, setRiskLevel] = useState('medium');
  const [isLoading, setIsLoading] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [panelPosition, setPanelPosition] = useState('top');
  const [reconnectTrigger, setReconnectTrigger] = useState(0);
  const [activeMainTab, setActiveMainTab] = useState('overview');
  const [showApiKeyManager, setShowApiKeyManager] = useState(false);
  const [showTradingBotSetup, setShowTradingBotSetup] = useState(false);
  const [showAITradingBot, setShowAITradingBot] = useState(false);
  const [tradingBotReady, setTradingBotReady] = useState(false);
  const [showBotSetupPanels, setShowBotSetupPanels] = useState(false);
  const [showPortfolioPanel, setShowPortfolioPanel] = useState(false);
  const [showRealPortfolio, setShowRealPortfolio] = useState(false);
  const [showInfiniteMonitor, setShowInfiniteMonitor] = useState(false);
  const [showScalpPanel, setShowScalpPanel] = useState(false);
  const [showMLScalpPanel, setShowMLScalpPanel] = useState(false);
  const [showForexPanel, setShowForexPanel] = useState(false);

  // Initialize AI Services
  const [neuralPredictor] = useState(() => new NeuralPricePrediction());
  const [sentimentAnalyzer] = useState(() => new AdvancedSentimentAnalysis());
  const [patternRecognizer] = useState(() => new PatternRecognitionEngine());
  const [riskAssessor] = useState(() => new RiskAssessmentAI());
  const [regimeDetector] = useState(() => new MarketRegimeDetection());
  const [alertSystem] = useState(() => new AIAlertSystem());
  const [tradingSuggestions] = useState(() => new AITradingSuggestions());

  // Initialize Risk Management System
  const [riskManager] = useState(() => new RiskManagementSystem());

  // Initialize Real-Time Notification System
  const [notificationManager] = useState(() => new NotificationManager());
  const [alertMonitor] = useState(() => new RealTimeAlertMonitor(notificationManager));
  const [priceAlerts] = useState(() => new PriceAlertManager(notificationManager));
  const [notifications, setNotifications] = useState([]);
  const [trustedSignalPayload, setTrustedSignalPayload] = useState(null);
  const [trustedSignalStatus, setTrustedSignalStatus] = useState({ binance: 'idle', kraken: 'idle' });

  // Initialize Optimized Market Data Service
  const [marketDataService] = useState(() => new OptimizedMarketDataService());
  const [trustedSignalsService] = useState(() => trustedSignalDataService);
  const [unifiedDataSubscription, setUnifiedDataSubscription] = useState(null);
  const trustedSignalsManagerRef = useRef({ initialized: false });

  // 🚀 INTEGRATION: Initialize BotControlService and set up event listeners
  useEffect(() => {
    console.log('🎯 [App] Initializing BotControlService for Infinite Monitor signal reception');
    
    // BotControlService is a singleton that auto-initializes on import
    // This ensures the event listeners are set up when the app loads
    const handleBotServiceEvent = (event) => {
      const detail = event.detail;
      if (detail?.type === 'infinite-monitor-signal-processed') {
        console.log('✅ [App] Infinite Monitor signal was successfully processed by bot:', detail);
      } else if (detail?.type === 'infinite-monitor-signal-error') {
        console.error('❌ [App] Infinite Monitor signal failed:', detail?.message);
      }
    };
    
    // Listen for bot service events (for logging/debugging)
    window.addEventListener('bot-service-event', handleBotServiceEvent);
    
    return () => {
      window.removeEventListener('bot-service-event', handleBotServiceEvent);
    };
  }, []);

  // 🤖 AUTO-INIT: Initialize Puppeteer bot when frontend loads
  useEffect(() => {
    let isMounted = true;

    const initializeBot = async () => {
      try {
        console.log('\n🚀 [App] Auto-initializing Puppeteer bot on frontend startup...');
        
        const response = await axios.post('http://localhost:3001/api/bot/init', {}, {
          timeout: 60000
        });
        
        if (isMounted && response.data.success) {
          console.log('\n✅ ════════════════════════════════════════════════════');
          console.log('✅ PUPPETEER BOT INITIALIZED!');
          console.log('✅ Browser is ready to receive trading signals');
          console.log('✅ ════════════════════════════════════════════════════\n');
        } else if (isMounted) {
          console.warn('⚠️  Bot initialization returned:', response.data);
        }
      } catch (error) {
        if (isMounted) {
          console.warn('\n⚠️  [App] Puppeteer bot initialization in progress or not available');
          console.warn('   Error:', error.message);
          console.log('   Bot will be ready when backend initializes\n');
        }
      }
    };

    initializeBot();

    return () => {
      isMounted = false;
    };
  }, []);

  // Comprehensive crypto mapping
  const coinMapping = useMemo(() => ({
    // Top tier cryptocurrencies
    BTCUSDT: 'bitcoin',
    ETHUSDT: 'ethereum',
    BNBUSDT: 'binancecoin',
    SOLUSDT: 'solana',
    XRPUSDT: 'ripple',
    ADAUSDT: 'cardano',
    AVAXUSDT: 'avalanche-2',
    DOTUSDT: 'polkadot',
    TRXUSDT: 'tron',
    LINKUSDT: 'chainlink',
    MATICUSDT: 'matic-network',
    LTCUSDT: 'litecoin',
    // Add more as needed...
  }), []);

  // Notification handlers
  const handleDismissNotification = useCallback((id) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  const handleMarkAsRead = useCallback((id) => {
    setNotifications(prev => 
      prev.map(n => n.id === id ? { ...n, read: true } : n)
    );
  }, []);

  const handleTrustedSignalClick = useCallback((signal) => {
    if (!signal?.symbol) return;
    setSelectedSymbol(signal.symbol);
    setShowPanels(true);
  }, [setShowPanels, setSelectedSymbol]);

  useEffect(() => {
    if (!trustedSignalsService || !notificationManager) {
      return undefined;
    }

    if (trustedSignalsService.notificationManager !== notificationManager) {
      trustedSignalsService.notificationManager = notificationManager;
    }

    const unsubscribe = trustedSignalsService.subscribe((payload) => {
      setTrustedSignalPayload(payload);
    });

    const unsubscribeStatus = trustedSignalsService.onStatusChange((status) => {
      setTrustedSignalStatus(status);
    });

    trustedSignalsService.start?.().catch((error) => {
      console.error('Trusted signals start error:', error);
    });

    return () => {
      unsubscribe?.();
      unsubscribeStatus?.();
      trustedSignalsService.stop?.();

      if (trustedSignalsService.notificationManager === notificationManager) {
        trustedSignalsService.notificationManager = null;
      }

      setTrustedSignalPayload(null);
      setTrustedSignalStatus({ binance: 'idle', kraken: 'idle' });
    };
  }, [trustedSignalsService, notificationManager]);

  // AI Analysis Effect
  useEffect(() => {
    if (marketData && binanceDataREST) {
      const performAIAnalysis = async () => {
        try {
          // Neural Price Prediction
          const features = neuralPredictor.extractFeatures(marketData, binanceDataREST);
          const prediction = neuralPredictor.predict(features);
          setAIPrediction(prediction.signal);

          // Sentiment Analysis
          const sentiment = sentimentAnalyzer.analyzeSentiment(
            marketData, 
            { ratio: binanceDataREST.volumeRatio || 0 }
          );
          setNewsSentiment(sentiment);

          // Pattern Recognition
          const priceHistory = binanceDataREST.priceHistory || [];
          const patterns = patternRecognizer.detectPatterns(priceHistory);

          // Risk Assessment
          const riskAnalysis = riskAssessor.assessRisk(marketData, binanceDataREST);
          setRiskLevel(riskAnalysis.level.toLowerCase());

          // Market Regime Detection
          const regime = regimeDetector.detectRegime(priceHistory, []);

          // Generate Trading Suggestions
          const suggestions = tradingSuggestions.generateSuggestions({
            marketData,
            technicalData: binanceDataREST,
            patterns,
            sentiment,
            riskLevel: riskAnalysis.level,
            regime: regime.regime
          });

          // Update AI Alert System
          alertSystem.checkAlerts(marketData, {
            technicalData: binanceDataREST,
            patternData: { patterns },
            sentimentData: sentiment,
            neuralPrediction: prediction,
            riskLevel: riskAnalysis.level
          });

        } catch (error) {
          console.error('AI Analysis Error:', error);
        }
      };

      performAIAnalysis();
    }
  }, [marketData, binanceDataREST, selectedSymbol, neuralPredictor, sentimentAnalyzer, patternRecognizer, riskAssessor, regimeDetector, alertSystem, tradingSuggestions]);

  // Notification subscription effect
  useEffect(() => {
    const unsubscribe = notificationManager.subscribe((notification) => {
      // Only add notifications that have both title and message
      if (notification?.title && notification?.message) {
        setNotifications(prev => [notification, ...prev].slice(0, 10));
      }
    });

    return unsubscribe;
  }, [notificationManager]);

  // Market data fetching effect
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        setConnectionStatus('connecting');

        // Fetch market data via proxy to avoid CORS
        const coinGeckoId = coinMapping[selectedSymbol];
        if (coinGeckoId) {
          const proxyUrl = `${window.location.protocol}//${window.location.hostname}:3001/api/coingecko/api/v3/coins/${coinGeckoId}`;
          const response = await axios.get(proxyUrl, { timeout: 10000 });

          const data = response.data;
          setMarketData({
            symbol: selectedSymbol,
            name: data.name,
            price: data.market_data.current_price.usd,
            change24: data.market_data.price_change_percentage_24h,
            volume24h: data.market_data.total_volume.usd,
            marketCap: data.market_data.market_cap.usd,
            image: data.image.large
          });
        }

        // Simulate Binance data (replace with actual API calls)
        setBinanceDataREST({
          price: Math.random() * 50000 + 30000,
          change24h: (Math.random() - 0.5) * 10,
          volume: Math.random() * 1000000000,
          rsi: Math.random() * 100,
          macdHistogram: (Math.random() - 0.5) * 0.2,
          sentiment: 'Neutral',
          volumeRatio: Math.random() * 0.1,
          priceHistory: Array.from({ length: 50 }, () => Math.random() * 50000 + 30000)
        });

        setConnectionStatus('connected');
        setLastUpdate(new Date());
      } catch (error) {
        setConnectionStatus('error');
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, [selectedSymbol, coinMapping]);

  // Auto-initialize Puppeteer bot on component mount
  useEffect(() => {
    const initializePuppeteerBot = async () => {
      try {
        console.log('[APP] Initializing Puppeteer bot via shared manager...');
        
        // Try to initialize the bot - only one instance will be created app-wide
        await sharedPuppeteerBot.initialize();
        
        console.log('✅ [APP] Puppeteer bot initialized successfully!');
        console.log('🌐 Bot is ready for trading on IQCent');
      } catch (error) {
        // Don't spam errors - just log once on load
        if (error.code === 'ECONNREFUSED' || error.message?.includes('Cannot connect')) {
          console.log('ℹ️ [APP] Bot server not running. Run: npm run bot:start');
        } else {
          console.log('ℹ️ [APP] Bot initialization skipped:', error.message?.substring(0, 50));
        }
      }
    };

    // Initialize bot on component mount (only once)
    initializePuppeteerBot();
  }, []); // Empty dependency array = runs only once on mount

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      fontFamily: 'Arial, sans-serif',
      position: 'relative'
    }}>
      {/* Header */}
      {showHeader && (
        <div style={{
          background: 'rgba(255,255,255,0.1)',
          backdropFilter: 'blur(10px)',
          padding: '20px',
          borderBottom: '1px solid rgba(255,255,255,0.2)'
        }}>
          <h1 style={{
            color: 'white',
            textAlign: 'center',
            margin: 0,
            fontSize: '2.5rem',
            fontWeight: 'bold',
            textShadow: '2px 2px 4px rgba(0,0,0,0.3)'
          }}>
            🚀 AI-Powered Crypto Dashboard
          </h1>
          
          {/* Connection Status */}
          <div style={{
            textAlign: 'center',
            marginTop: '10px',
            color: connectionStatus === 'connected' ? '#4ade80' : 
                   connectionStatus === 'error' ? '#f87171' : '#fbbf24'
          }}>
            Status: {connectionStatus.toUpperCase()} | Last Update: {lastUpdate.toLocaleTimeString()}
          </div>

          {/* Control Buttons */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '10px',
            marginTop: '15px',
            flexWrap: 'wrap'
          }}>
            <button
              onClick={() => setShowApiKeyManager(true)}
              style={{
                background: 'rgba(59, 130, 246, 0.8)',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              🔑 API Keys
            </button>
            <button
              onClick={() => setShowRealPortfolio(!showRealPortfolio)}
              style={{
                background: showRealPortfolio ? 'rgba(34, 197, 94, 0.8)' : 'rgba(107, 114, 128, 0.8)',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              💰 {showRealPortfolio ? 'Hide' : 'Show'} Real Portfolio
            </button>
            <button
              onClick={() => setShowPortfolioPanel(!showPortfolioPanel)}
              style={{
                background: showPortfolioPanel ? 'rgba(34, 197, 94, 0.8)' : 'rgba(107, 114, 128, 0.8)',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              📊 {showPortfolioPanel ? 'Hide' : 'Show'} Portfolio Tools
            </button>
            <button
              onClick={() => setShowTrustedSignals(!showTrustedSignals)}
              style={{
                background: showTrustedSignals ? 'rgba(14, 165, 233, 0.8)' : 'rgba(107, 114, 128, 0.8)',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              🔐 {showTrustedSignals ? 'Hide' : 'Show'} Trusted Signals
            </button>
            <button
              onClick={() => setShowPanels(!showPanels)}
              style={{
                background: showPanels ? 'rgba(34, 197, 94, 0.8)' : 'rgba(107, 114, 128, 0.8)',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              📈 {showPanels ? 'Hide' : 'Show'} Trading Panels
            </button>
            <button
              onClick={() => setShowInfiniteMonitor(!showInfiniteMonitor)}
              style={{
                background: showInfiniteMonitor ? 'rgba(59, 130, 246, 0.8)' : 'rgba(107, 114, 128, 0.8)',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              ⚡ {showInfiniteMonitor ? 'Hide' : 'Show'} Infinite Monitor
            </button>
            <button
              onClick={() => setShowScalpPanel(!showScalpPanel)}
              style={{
                background: showScalpPanel ? 'rgba(249, 115, 22, 0.8)' : 'rgba(107, 114, 128, 0.8)',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              ⚡ {showScalpPanel ? 'Hide' : 'Show'} Scalp Trading
            </button>
            <button
              onClick={() => setShowMLScalpPanel(!showMLScalpPanel)}
              style={{
                background: showMLScalpPanel ? 'rgba(147, 51, 234, 0.8)' : 'rgba(107, 114, 128, 0.8)',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              🤖 {showMLScalpPanel ? 'Hide' : 'Show'} ML Scalp
            </button>
            <button
              onClick={() => setShowForexPanel(!showForexPanel)}
              style={{
                background: showForexPanel ? 'rgba(34, 197, 94, 0.8)' : 'rgba(107, 114, 128, 0.8)',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              💱 {showForexPanel ? 'Hide' : 'Show'} Forex Trading
            </button>

          </div>
        </div>
      )}

      {/* Main Content */}
      <div style={{ padding: '20px' }}>
        {/* Symbol Selector */}
        <div style={{
          background: 'rgba(255,255,255,0.1)',
          backdropFilter: 'blur(10px)',
          borderRadius: '15px',
          padding: '20px',
          marginBottom: '20px',
          border: '1px solid rgba(255,255,255,0.2)'
        }}>
          <select
            value={selectedSymbol}
            onChange={(e) => setSelectedSymbol(e.target.value)}
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '8px',
              border: 'none',
              background: 'rgba(255,255,255,0.9)',
              fontSize: '16px',
              fontWeight: 'bold'
            }}
          >
            {Object.keys(coinMapping).map(symbol => (
              <option key={symbol} value={symbol}>{symbol}</option>
            ))}
          </select>
        </div>

        {/* Market Data Display */}
        {marketData && (
          <div style={{
            background: 'rgba(255,255,255,0.1)',
            backdropFilter: 'blur(10px)',
            borderRadius: '15px',
            padding: '20px',
            marginBottom: '20px',
            border: '1px solid rgba(255,255,255,0.2)',
            color: 'white'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: '15px' }}>
              {marketData.image && (
                <img 
                  src={marketData.image} 
                  alt={marketData.name}
                  style={{ width: '40px', height: '40px', marginRight: '15px' }}
                />
              )}
              <div>
                <h2 style={{ margin: 0, fontSize: '1.5rem' }}>{marketData.name}</h2>
                <p style={{ margin: 0, opacity: 0.8 }}>{marketData.symbol}</p>
              </div>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
              <div>
                <p style={{ margin: 0, opacity: 0.8 }}>Price</p>
                <p style={{ margin: 0, fontSize: '1.2rem', fontWeight: 'bold' }}>
                  ${marketData.price?.toLocaleString()}
                </p>
              </div>
              <div>
                <p style={{ margin: 0, opacity: 0.8 }}>24h Change</p>
                <p style={{ 
                  margin: 0, 
                  fontSize: '1.2rem', 
                  fontWeight: 'bold',
                  color: marketData.change24 >= 0 ? '#4ade80' : '#f87171'
                }}>
                  {marketData.change24?.toFixed(2)}%
                </p>
              </div>
              <div>
                <p style={{ margin: 0, opacity: 0.8 }}>AI Prediction</p>
                <p style={{ 
                  margin: 0, 
                  fontSize: '1.2rem', 
                  fontWeight: 'bold',
                  color: aiPrediction.includes('Buy') ? '#4ade80' : 
                        aiPrediction.includes('Sell') ? '#f87171' : '#fbbf24'
                }}>
                  {aiPrediction}
                </p>
              </div>
              <div>
                <p style={{ margin: 0, opacity: 0.8 }}>Risk Level</p>
                <p style={{ 
                  margin: 0, 
                  fontSize: '1.2rem', 
                  fontWeight: 'bold',
                  color: riskLevel === 'low' ? '#4ade80' : 
                        riskLevel === 'high' ? '#f87171' : '#fbbf24'
                }}>
                  {riskLevel.toUpperCase()}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ⚡ SCALP TRADING PANEL - Real-time signal generation */}
        {showScalpPanel && (
          <div style={{
            marginBottom: '20px'
          }}>
            <ScalpTradingPanel symbol={selectedSymbol} />
          </div>
        )}

        {/* 🤖 ML-POWERED SCALP TRADING PANEL - Advanced ML signals */}
        {showMLScalpPanel && (
          <div style={{
            marginBottom: '20px'
          }}>
            <MLScalpTradingPanel symbol={selectedSymbol} isRunning={false} autoExecute={false} />
          </div>
        )}

        {/* 💱 FOREX SCALP TRADING PANEL - Forex pairs trading */}
        {showForexPanel && (
          <div style={{
            marginBottom: '20px'
          }}>
            <ForexTradingPanel backendUrl="http://localhost:3001" />
          </div>
        )}

        {/* Portfolio Management Panel */}
        {showPortfolioPanel && (
          <div style={{
            marginBottom: '20px'
          }}>
            <PortfolioManagementPanel 
              marketData={marketData}
              selectedSymbol={selectedSymbol}
              onRiskLevelChange={setRiskLevel}
            />
          </div>
        )}

        {/* Trusted Signals Panel */}
        {showTrustedSignals && (
          <div style={{
            marginBottom: '20px'
          }}>
            <TrustedSignalPanel
              service={trustedSignalsService}
              tradingService={tradingService}
              maxVisible={5}
              onSignalClick={handleTrustedSignalClick}
            />
          </div>
        )}



        {/* Signal List Panel Modal */}
        <SignalListPanel
          service={trustedSignalsService}
          tradingService={tradingService}
          maxVisible={5}
          isOpen={showSignalList}
          onClose={() => setShowSignalList(false)}
        />

        {/* Real Portfolio Tracker */}
        {showRealPortfolio && (
          <div style={{
            marginBottom: '20px'
          }}>
            <RealPortfolioTracker />
          </div>
        )}

        {/* Infinite Capabilities Monitor */}
        {showInfiniteMonitor && (
          <div style={{
            marginBottom: '20px'
          }}>
            <InfiniteCapabilitiesMonitor />
          </div>
        )}

        {/* Trading Panels */}
        {showPanels && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr',
            gap: '20px',
            marginBottom: '20px'
          }}>
            <BacktestingPanel />
            <StrategyComparison />
            <AdvancedBacktestingPanel />
          </div>
        )}

        {/* Bot Setup Panels */}
        {showBotSetupPanels && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr',
            gap: '20px',
            marginBottom: '20px'
          }}>
            <InlineTradingBotSetup 
              onSetupComplete={(ready) => {
                setTradingBotReady(ready);
                if (ready) {
                  // Simple notification instead of using notification manager
                  alert('🎉 Trading Bot Ready! Your bot is configured and ready for live trading.');
                }
              }}
            />
          </div>
        )}

        {/* Controls */}
        <div style={{
          background: 'rgba(255,255,255,0.1)',
          backdropFilter: 'blur(10px)',
          borderRadius: '15px',
          padding: '20px',
          border: '1px solid rgba(255,255,255,0.2)',
          textAlign: 'center'
        }}>
          <button
            onClick={() => setShowPanels(!showPanels)}
            style={{
              background: 'linear-gradient(135deg, #4ade80, #22c55e)',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: 'pointer',
              marginRight: '10px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
            }}
          >
            {showPanels ? 'Hide Panels' : 'Show Panels'}
          </button>
          
          <button
            onClick={() => setShowApiKeyManager(true)}
            style={{
              background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: 'pointer',
              marginRight: '10px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
            }}
          >
            🔑 API Keys
          </button>
          
          <button
            onClick={() => setShowBotSetupPanels(!showBotSetupPanels)}
            style={{
              background: tradingBotReady 
                ? 'linear-gradient(135deg, #10b981, #059669)' 
                : 'linear-gradient(135deg, #3b82f6, #2563eb)',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: 'pointer',
              marginRight: '10px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
            }}
          >
            {tradingBotReady ? '✅ Bot Ready' : (showBotSetupPanels ? 'Hide Setup' : '🔧 Setup Bot')}
          </button>

          {tradingBotReady && (
            <button
              onClick={() => setShowAITradingBot(true)}
              style={{
                background: 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '8px',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                animation: 'pulse 2s infinite'
              }}
            >
              🤖 Start Trading
            </button>
          )}
        </div>
      </div>

      {/* Floating Notifications */}
      <FloatingNotifications
        notifications={notifications}
        onDismiss={handleDismissNotification}
        onMarkRead={handleMarkAsRead}
      />

      {/* API Key Manager Modal */}
      <SimpleApiKeyManager 
        isOpen={showApiKeyManager}
        onClose={() => setShowApiKeyManager(false)}
      />

      {/* Trading Bot Setup Panel */}
      <SimpleTradingBotSetup
        isOpen={showTradingBotSetup}
        onClose={() => setShowTradingBotSetup(false)}
        onSetupComplete={(ready) => {
          setTradingBotReady(ready);
          setShowTradingBotSetup(false);
          if (ready) {
            // Simple notification instead of using notification manager
            alert('🎉 Trading Bot Ready! Your bot is configured and ready for live trading.');
          }
        }}
      />

      {/* AI Trading Bot Panel */}
      {/* Temporarily disabled until imports are fixed
      {tradingBotReady && (
        <AITradingBotPanel
          isOpen={showAITradingBot}
          onClose={() => setShowAITradingBot(false)}
          marketData={marketData}
          selectedSymbol={selectedSymbol}
          riskLevel={riskLevel}
        />
      )}
      */}

      {/* CSS Animations */}
      <style>{`
        @keyframes slideInRight {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
      `}</style>
    </div>
  );
};

const CryptoAIDashboard = React.memo(CryptoAIDashboardUnmemoized);

export default CryptoAIDashboard;