import React, { useState, useEffect } from 'react';
import { NeuralPricePrediction } from '../ai/NeuralPricePrediction';
import { PatternRecognitionEngine } from '../ai/PatternRecognitionEngine';
import { AdvancedSentimentAnalysis } from '../ai/AdvancedSentimentAnalysis';
import { MarketRegimeDetection } from '../ai/MarketRegimeDetection';

const AITradingSignalsPanel = ({ symbol = 'BTCUSDT', marketData, riskLevel = 'medium' }) => {
  // State for AI components
  const [priceSignals, setPriceSignals] = useState([]);
  const [patternSignals, setPatternSignals] = useState([]);
  const [sentimentSignals, setSentimentSignals] = useState(null);
  const [marketRegime, setMarketRegime] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('price');
  const [lastUpdated, setLastUpdated] = useState(null);

  // Initialize AI components
  const neuralPricePrediction = new NeuralPricePrediction();
  const patternRecognition = new PatternRecognitionEngine();
  const sentimentAnalysis = new AdvancedSentimentAnalysis();
  const marketRegimeDetection = new MarketRegimeDetection();

  // Generate signals on component mount and when dependencies change
  useEffect(() => {
    const generateSignals = async () => {
      setIsLoading(true);
      try {
        // Generate neural price predictions
        const priceResults = await generatePriceSignals();
        setPriceSignals(priceResults);

        // Generate pattern recognition signals
        const patternResults = await generatePatternSignals();
        setPatternSignals(patternResults);

        // Generate sentiment analysis
        const sentimentResults = await generateSentimentSignals();
        setSentimentSignals(sentimentResults);

        // Generate market regime detection
        const regimeResults = await generateMarketRegimeSignals();
        setMarketRegime(regimeResults);

        setLastUpdated(new Date());
        setIsLoading(false);
      } catch (error) {
        console.error('Failed to generate AI signals:', error);
        setError('Failed to generate AI trading signals');
        setIsLoading(false);
      }
    };

    generateSignals();

    // Set up interval to refresh signals
    const refreshInterval = setInterval(() => {
      generateSignals();
    }, 5 * 60 * 1000); // Refresh every 5 minutes

    return () => clearInterval(refreshInterval);
  }, [symbol, marketData, riskLevel]);

  // Generate price prediction signals
  const generatePriceSignals = async () => {
    try {
      // Mock data for technical indicators
      const technicalData = {
        rsi: 55,
        macdHistogram: 0.002,
        volumeRatio: 1.2,
        sentiment: 'Neutral',
        momentum: 0.01
      };

      // Extract features from market data
      const features = neuralPricePrediction.extractFeatures(marketData, technicalData);
      
      // Generate prediction
      const prediction = neuralPricePrediction.predict(features);
      
      // Generate time-based predictions (short, medium, long term)
      const shortTerm = { ...prediction, timeframe: 'Short Term (1-3 days)' };
      const mediumTerm = { 
        signal: prediction.signal === 'Hold' ? 'Hold' : 
                prediction.confidence > 0.7 ? prediction.signal : 'Hold',
        confidence: prediction.confidence * 0.9,
        timeframe: 'Medium Term (1-2 weeks)'
      };
      const longTerm = {
        signal: getRandomSignal(prediction.signal, 0.5),
        confidence: Math.max(0.5, Math.min(0.9, prediction.confidence * 0.8)),
        timeframe: 'Long Term (1-3 months)'
      };

      return [shortTerm, mediumTerm, longTerm];
    } catch (error) {
      console.error('Error generating price signals:', error);
      return [];
    }
  };

  // Generate pattern recognition signals
  const generatePatternSignals = async () => {
    try {
      // Mock price data for pattern detection
      const priceData = marketData.prices || Array(30).fill(0).map((_, i) => 
        marketData.market_data?.current_price?.usd * (1 + (Math.random() * 0.1 - 0.05))
      );
      
      // Detect patterns
      const patterns = patternRecognition.detectPatterns(priceData);
      
      return patterns.length > 0 ? patterns : [
        {
          name: 'No Clear Patterns',
          type: 'neutral',
          confidence: 0.5,
          timeDetected: new Date()
        }
      ];
    } catch (error) {
      console.error('Error generating pattern signals:', error);
      return [];
    }
  };

  // Generate sentiment analysis signals
  const generateSentimentSignals = async () => {
    try {
      // Mock data for sentiment analysis
      const priceData = {
        change24: marketData.market_data?.price_change_percentage_24h || 0,
        rsi: 55,
        macdHistogram: 0.002,
        movingAverageTrend: Math.random() > 0.5 ? 'Bullish' : 'Bearish',
        nearSupport: Math.random() > 0.7,
        nearResistance: Math.random() > 0.7,
        trendStrength: Math.random()
      };
      
      const volumeData = {
        ratio: Math.random() * 2
      };
      
      // Analyze sentiment
      const sentiment = sentimentAnalysis.analyzeSentiment(priceData, volumeData);
      
      return {
        label: sentiment,
        score: sentimentAnalysis.weightedScore,
        confidence: sentimentAnalysis.confidence,
        sources: [
          { name: 'Price Action', sentiment: sentimentAnalysis.getSentimentLabel(), weight: 0.3 },
          { name: 'Technical Indicators', sentiment: Math.random() > 0.5 ? 'Bullish' : 'Bearish', weight: 0.3 },
          { name: 'Market Structure', sentiment: Math.random() > 0.5 ? 'Bullish' : 'Bearish', weight: 0.2 },
          { name: 'Volume Analysis', sentiment: Math.random() > 0.5 ? 'Bullish' : 'Bearish', weight: 0.2 }
        ]
      };
    } catch (error) {
      console.error('Error generating sentiment signals:', error);
      return null;
    }
  };

  // Generate market regime signals
  const generateMarketRegimeSignals = async () => {
    try {
      // Mock price data for regime detection
      const priceData = marketData.prices || Array(30).fill(0).map((_, i) => 
        marketData.market_data?.current_price?.usd * (1 + (Math.random() * 0.1 - 0.05))
      );
      
      // Detect market regime
      const regime = marketRegimeDetection.detectRegime(priceData);
      
      return {
        current: regime.regime || 'Unknown',
        confidence: regime.confidence || 0.5,
        characteristics: getRegimeCharacteristics(regime.regime),
        tradingStrategy: getRegimeStrategy(regime.regime, riskLevel)
      };
    } catch (error) {
      console.error('Error generating market regime signals:', error);
      return null;
    }
  };

  // Helper function to get random signal with bias towards the input signal
  const getRandomSignal = (baseSignal, bias = 0.7) => {
    if (Math.random() < bias) return baseSignal;
    
    const signals = ['Strong Buy', 'Buy', 'Hold', 'Sell', 'Strong Sell'];
    const currentIndex = signals.indexOf(baseSignal);
    
    // Get a random signal that's at most 1 step away from the current signal
    const randomOffset = Math.floor(Math.random() * 3) - 1; // -1, 0, or 1
    const newIndex = Math.max(0, Math.min(signals.length - 1, currentIndex + randomOffset));
    
    return signals[newIndex];
  };

  // Helper function to get regime characteristics
  const getRegimeCharacteristics = (regime) => {
    switch (regime) {
      case 'Bull Market':
        return ['Sustained uptrend', 'High volume on rallies', 'Quick recovery from dips', 'Positive sentiment'];
      case 'Bear Market':
        return ['Sustained downtrend', 'High volume on selloffs', 'Failed rallies', 'Negative sentiment'];
      case 'Sideways':
        return ['Range-bound price action', 'Lower volume', 'Support/resistance respected', 'Neutral sentiment'];
      case 'High Volatility':
        return ['Large price swings', 'High volume', 'Increased trading activity', 'Mixed sentiment'];
      case 'Low Volatility':
        return ['Small price movements', 'Decreasing volume', 'Consolidation', 'Muted sentiment'];
      default:
        return ['Undefined market characteristics', 'Analyzing market conditions', 'Gathering more data'];
    }
  };

  // Helper function to get regime trading strategy
  const getRegimeStrategy = (regime, riskLevel) => {
    const strategies = {
      'Bull Market': {
        low: 'Conservative trend following with tight stops',
        medium: 'Buy dips in uptrend with moderate position sizing',
        high: 'Aggressive trend following with larger positions'
      },
      'Bear Market': {
        low: 'Capital preservation, mostly in stable assets',
        medium: 'Selective short positions with strict risk management',
        high: 'Active shorting of weak assets with trailing stops'
      },
      'Sideways': {
        low: 'Wait for breakout confirmation before entering',
        medium: 'Range trading between support and resistance',
        high: 'Aggressive mean reversion at range extremes'
      },
      'High Volatility': {
        low: 'Reduce position sizes, wider stops',
        medium: 'Quick profit-taking, focus on momentum',
        high: 'Volatility breakout trading with tight risk control'
      },
      'Low Volatility': {
        low: 'Accumulate quality assets gradually',
        medium: 'Prepare for breakout with limit orders',
        high: 'Breakout anticipation with options strategies'
      }
    };
    
    return strategies[regime]?.[riskLevel] || 'Adaptive strategy based on changing conditions';
  };

  // Render price signals tab
  const renderPriceSignalsTab = () => {
    return (
      <div className="price-signals">
        <h3 className="tab-title">Neural Price Predictions</h3>
        
        {priceSignals.length > 0 ? (
          <div className="signals-container">
            {priceSignals.map((signal, index) => (
              <div 
                key={index} 
                className={`signal-card ${signal.signal.toLowerCase().replace(' ', '-')}`}
                style={{
                  background: `linear-gradient(135deg, 
                    ${signal.signal.includes('Buy') ? 'rgba(0,200,100,0.1)' : 
                      signal.signal.includes('Sell') ? 'rgba(255,50,50,0.1)' : 
                      'rgba(100,100,255,0.1)'}, 
                    rgba(20,30,40,0.2))`,
                  borderLeft: `4px solid ${signal.signal.includes('Buy') ? '#00c864' : 
                    signal.signal.includes('Sell') ? '#ff3232' : 
                    '#6464ff'}`,
                  padding: '15px',
                  borderRadius: '8px',
                  marginBottom: '15px',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
                }}
              >
                <div className="signal-header" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <div className="signal-type" style={{ fontWeight: 'bold', fontSize: '18px' }}>
                    {signal.signal}
                  </div>
                  <div className="signal-confidence" style={{ 
                    background: `rgba(${signal.confidence > 0.7 ? '0,200,100' : '100,100,100'},0.2)`,
                    padding: '3px 8px',
                    borderRadius: '12px',
                    fontSize: '12px'
                  }}>
                    {(signal.confidence * 100).toFixed(1)}% Confidence
                  </div>
                </div>
                <div className="signal-timeframe" style={{ fontSize: '14px', color: 'rgba(255,255,255,0.7)' }}>
                  {signal.timeframe}
                </div>
                <div className="signal-description" style={{ marginTop: '10px', fontSize: '14px' }}>
                  {signal.signal.includes('Buy') ? 
                    'The neural network predicts upward price movement based on current market conditions.' :
                    signal.signal.includes('Sell') ? 
                    'The neural network predicts downward price movement based on current market conditions.' :
                    'The neural network predicts sideways movement or insufficient signal strength.'}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="no-signals">No price signals available</div>
        )}
      </div>
    );
  };

  // Render pattern signals tab
  const renderPatternSignalsTab = () => {
    return (
      <div className="pattern-signals">
        <h3 className="tab-title">Chart Pattern Detection</h3>
        
        {patternSignals.length > 0 ? (
          <div className="signals-container">
            {patternSignals.map((pattern, index) => (
              <div 
                key={index} 
                className={`pattern-card ${pattern.type || 'neutral'}`}
                style={{
                  background: `linear-gradient(135deg, 
                    ${pattern.type === 'bullish' ? 'rgba(0,200,100,0.1)' : 
                      pattern.type === 'bearish' ? 'rgba(255,50,50,0.1)' : 
                      'rgba(100,100,255,0.1)'}, 
                    rgba(20,30,40,0.2))`,
                  borderLeft: `4px solid ${pattern.type === 'bullish' ? '#00c864' : 
                    pattern.type === 'bearish' ? '#ff3232' : 
                    '#6464ff'}`,
                  padding: '15px',
                  borderRadius: '8px',
                  marginBottom: '15px',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
                }}
              >
                <div className="pattern-header" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <div className="pattern-name" style={{ fontWeight: 'bold', fontSize: '18px' }}>
                    {pattern.name}
                  </div>
                  <div className="pattern-type" style={{ 
                    background: `rgba(${pattern.type === 'bullish' ? '0,200,100' : 
                      pattern.type === 'bearish' ? '255,50,50' : 
                      '100,100,255'},0.2)`,
                    padding: '3px 8px',
                    borderRadius: '12px',
                    fontSize: '12px'
                  }}>
                    {pattern.type === 'bullish' ? 'Bullish' : 
                      pattern.type === 'bearish' ? 'Bearish' : 
                      'Neutral'}
                  </div>
                </div>
                <div className="pattern-confidence" style={{ fontSize: '14px', color: 'rgba(255,255,255,0.7)' }}>
                  Confidence: {(pattern.confidence * 100).toFixed(1)}%
                </div>
                {pattern.target && (
                  <div className="pattern-target" style={{ fontSize: '14px', marginTop: '5px' }}>
                    Target: ${pattern.target.toFixed(2)}
                  </div>
                )}
                <div className="pattern-time" style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginTop: '10px' }}>
                  Detected: {new Date(pattern.timeDetected).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="no-patterns">No patterns detected</div>
        )}
      </div>
    );
  };

  // Render sentiment signals tab
  const renderSentimentSignalsTab = () => {
    return (
      <div className="sentiment-signals">
        <h3 className="tab-title">Market Sentiment Analysis</h3>
        
        {sentimentSignals ? (
          <div className="sentiment-container">
            <div 
              className="sentiment-card"
              style={{
                background: `linear-gradient(135deg, 
                  ${sentimentSignals.label.includes('Bullish') ? 'rgba(0,200,100,0.1)' : 
                    sentimentSignals.label.includes('Bearish') ? 'rgba(255,50,50,0.1)' : 
                    'rgba(100,100,255,0.1)'}, 
                  rgba(20,30,40,0.2))`,
                padding: '20px',
                borderRadius: '8px',
                marginBottom: '20px',
                boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
              }}
            >
              <div className="sentiment-header" style={{ textAlign: 'center', marginBottom: '15px' }}>
                <div className="sentiment-label" style={{ 
                  fontSize: '24px', 
                  fontWeight: 'bold',
                  color: sentimentSignals.label.includes('Bullish') ? '#00c864' : 
                    sentimentSignals.label.includes('Bearish') ? '#ff3232' : 
                    '#6464ff'
                }}>
                  {sentimentSignals.label}
                </div>
                <div className="sentiment-score" style={{ fontSize: '16px', marginTop: '5px' }}>
                  Sentiment Score: {(sentimentSignals.score * 100).toFixed(1)}%
                </div>
              </div>
              
              <div className="sentiment-sources" style={{ marginTop: '20px' }}>
                <h4 style={{ marginBottom: '10px', fontSize: '16px' }}>Sentiment Sources</h4>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                      <th style={{ textAlign: 'left', padding: '8px', fontSize: '14px' }}>Source</th>
                      <th style={{ textAlign: 'left', padding: '8px', fontSize: '14px' }}>Sentiment</th>
                      <th style={{ textAlign: 'right', padding: '8px', fontSize: '14px' }}>Weight</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sentimentSignals.sources.map((source, index) => (
                      <tr key={index} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                        <td style={{ padding: '8px', fontSize: '14px' }}>{source.name}</td>
                        <td style={{ 
                          padding: '8px', 
                          fontSize: '14px',
                          color: source.sentiment.includes('Bullish') ? '#00c864' : 
                            source.sentiment.includes('Bearish') ? '#ff3232' : 
                            '#6464ff'
                        }}>
                          {source.sentiment}
                        </td>
                        <td style={{ padding: '8px', fontSize: '14px', textAlign: 'right' }}>
                          {(source.weight * 100).toFixed(0)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              <div className="sentiment-interpretation" style={{ marginTop: '20px', fontSize: '14px', lineHeight: '1.5' }}>
                <h4 style={{ marginBottom: '10px', fontSize: '16px' }}>Interpretation</h4>
                <p>
                  {sentimentSignals.label.includes('Bullish') ? 
                    'The overall market sentiment is positive, suggesting potential upward price movement. Traders are showing optimism about future price action.' :
                    sentimentSignals.label.includes('Bearish') ? 
                    'The overall market sentiment is negative, suggesting potential downward price movement. Traders are showing pessimism about future price action.' :
                    'The overall market sentiment is neutral, suggesting sideways price movement. Traders are undecided about future price action.'}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="no-sentiment">No sentiment data available</div>
        )}
      </div>
    );
  };

  // Render market regime tab
  const renderMarketRegimeTab = () => {
    return (
      <div className="market-regime">
        <h3 className="tab-title">Market Regime Detection</h3>
        
        {marketRegime ? (
          <div className="regime-container">
            <div 
              className="regime-card"
              style={{
                background: `linear-gradient(135deg, 
                  ${marketRegime.current === 'Bull Market' ? 'rgba(0,200,100,0.1)' : 
                    marketRegime.current === 'Bear Market' ? 'rgba(255,50,50,0.1)' : 
                    'rgba(100,100,255,0.1)'}, 
                  rgba(20,30,40,0.2))`,
                padding: '20px',
                borderRadius: '8px',
                marginBottom: '20px',
                boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
              }}
            >
              <div className="regime-header" style={{ textAlign: 'center', marginBottom: '15px' }}>
                <div className="regime-label" style={{ 
                  fontSize: '24px', 
                  fontWeight: 'bold',
                  color: marketRegime.current === 'Bull Market' ? '#00c864' : 
                    marketRegime.current === 'Bear Market' ? '#ff3232' : 
                    '#6464ff'
                }}>
                  {marketRegime.current}
                </div>
                <div className="regime-confidence" style={{ fontSize: '16px', marginTop: '5px' }}>
                  Confidence: {(marketRegime.confidence * 100).toFixed(1)}%
                </div>
              </div>
              
              <div className="regime-characteristics" style={{ marginTop: '20px' }}>
                <h4 style={{ marginBottom: '10px', fontSize: '16px' }}>Characteristics</h4>
                <ul style={{ paddingLeft: '20px', marginTop: '10px' }}>
                  {marketRegime.characteristics.map((characteristic, index) => (
                    <li key={index} style={{ marginBottom: '5px', fontSize: '14px' }}>{characteristic}</li>
                  ))}
                </ul>
              </div>
              
              <div className="regime-strategy" style={{ marginTop: '20px' }}>
                <h4 style={{ marginBottom: '10px', fontSize: '16px' }}>Recommended Trading Strategy</h4>
                <div style={{ 
                  padding: '10px', 
                  background: 'rgba(255,255,255,0.05)', 
                  borderRadius: '5px',
                  fontSize: '14px',
                  lineHeight: '1.5'
                }}>
                  {marketRegime.tradingStrategy}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="no-regime">No market regime data available</div>
        )}
      </div>
    );
  };

  return (
    <div className="ai-trading-signals-panel" style={{ color: 'white' }}>
      {isLoading && (
        <div className="loading-overlay" style={{ 
          position: 'absolute', 
          top: 0, 
          left: 0, 
          right: 0, 
          bottom: 0, 
          background: 'rgba(0,0,0,0.7)', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          zIndex: 10,
          borderRadius: '8px'
        }}>
          <div className="spinner" style={{ 
            border: '4px solid rgba(255,255,255,0.1)', 
            borderTop: '4px solid #3498db', 
            borderRadius: '50%',
            width: '40px',
            height: '40px',
            animation: 'spin 1s linear infinite'
          }}></div>
        </div>
      )}
      
      {error && (
        <div className="error-message" style={{ 
          background: 'rgba(255,0,0,0.1)', 
          border: '1px solid rgba(255,0,0,0.3)', 
          padding: '10px', 
          borderRadius: '5px', 
          marginBottom: '15px' 
        }}>
          {error}
        </div>
      )}
      
      <div className="signals-tabs" style={{ 
        display: 'flex', 
        borderBottom: '1px solid rgba(255,255,255,0.1)', 
        marginBottom: '20px' 
      }}>
        <button 
          className={activeTab === 'price' ? 'active' : ''} 
          onClick={() => setActiveTab('price')}
          style={{
            background: activeTab === 'price' ? 'rgba(0,100,255,0.2)' : 'transparent',
            border: 'none',
            borderBottom: activeTab === 'price' ? '2px solid #0088ff' : '2px solid transparent',
            color: 'white',
            padding: '10px 15px',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          Price Predictions
        </button>
        <button 
          className={activeTab === 'patterns' ? 'active' : ''} 
          onClick={() => setActiveTab('patterns')}
          style={{
            background: activeTab === 'patterns' ? 'rgba(0,100,255,0.2)' : 'transparent',
            border: 'none',
            borderBottom: activeTab === 'patterns' ? '2px solid #0088ff' : '2px solid transparent',
            color: 'white',
            padding: '10px 15px',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          Chart Patterns
        </button>
        <button 
          className={activeTab === 'sentiment' ? 'active' : ''} 
          onClick={() => setActiveTab('sentiment')}
          style={{
            background: activeTab === 'sentiment' ? 'rgba(0,100,255,0.2)' : 'transparent',
            border: 'none',
            borderBottom: activeTab === 'sentiment' ? '2px solid #0088ff' : '2px solid transparent',
            color: 'white',
            padding: '10px 15px',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          Sentiment
        </button>
        <button 
          className={activeTab === 'regime' ? 'active' : ''} 
          onClick={() => setActiveTab('regime')}
          style={{
            background: activeTab === 'regime' ? 'rgba(0,100,255,0.2)' : 'transparent',
            border: 'none',
            borderBottom: activeTab === 'regime' ? '2px solid #0088ff' : '2px solid transparent',
            color: 'white',
            padding: '10px 15px',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          Market Regime
        </button>
      </div>
      
      <div className="signals-content">
        {activeTab === 'price' && renderPriceSignalsTab()}
        {activeTab === 'patterns' && renderPatternSignalsTab()}
        {activeTab === 'sentiment' && renderSentimentSignalsTab()}
        {activeTab === 'regime' && renderMarketRegimeTab()}
      </div>
      
      {lastUpdated && (
        <div className="last-updated" style={{ 
          fontSize: '12px', 
          color: 'rgba(255,255,255,0.5)', 
          textAlign: 'right',
          marginTop: '20px',
          padding: '5px'
        }}>
          Last updated: {lastUpdated.toLocaleString()}
        </div>
      )}
      
      <style jsx>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default AITradingSignalsPanel;