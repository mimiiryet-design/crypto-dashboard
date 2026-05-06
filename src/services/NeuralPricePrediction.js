/**
 * Neural Network-inspired Price Prediction Engine
 * Extracted from App.jsx for better modularity
 */

export class NeuralPricePrediction {
  constructor() {
    // 🚀 ENHANCED: Increased weights for strong signal generation on 1-min charts
    this.weights = {
      price: 0.45,      // Increased from 0.3 - price action is key for 1-min
      volume: 0.25,     // Increased from 0.2 - volume confirms moves
      rsi: 0.20,        // Increased from 0.15 - RSI critical for overbought/oversold
      macd: 0.20,       // Increased from 0.15 - MACD good for momentum
      sentiment: 0.12,  // Increased from 0.1
      momentum: 0.15    // Increased from 0.1 - momentum drives quick trades
    };
    this.learningRate = 0.02;  // Slightly increased for faster adaptation
    this.predictionHistory = [];
    this.accuracy = 0.55;  // Starting accuracy
  }

  // Enhanced sigmoid with temperature scaling for 1-minute trading
  sigmoid(x, temperature = 1.0) {
    // Lower temperature = sharper transitions, better for quick trades
    return 1 / (1 + Math.exp(-x / temperature));
  }

  // Normalize input data
  normalize(value, min, max) {
    if (max === min) return 0;
    return (value - min) / (max - min);
  }

  // Feature extraction from market data
  extractFeatures(marketData, technicalData) {
    const features = {
      priceChange: marketData.change24 / 100,
      volumeRatio: technicalData.volumeRatio || 0,
      rsiNormalized: (technicalData.rsi - 50) / 50,
      macdSignal: technicalData.macdHistogram > 0 ? 1 : -1,
      sentimentScore: this.parseSentiment(technicalData.sentiment),
      momentum: technicalData.momentum || 0
    };
    return features;
  }

  parseSentiment(sentiment) {
    if (sentiment.includes('Strongly Positive')) return 1;
    if (sentiment.includes('Positive')) return 0.5;
    if (sentiment.includes('Strongly Negative')) return -1;
    if (sentiment.includes('Negative')) return -0.5;
    return 0;
  }

  // Forward pass through the neural network - ENHANCED for 1-minute trades
  predict(features) {
    let output = 0;
    output += features.priceChange * this.weights.price;
    output += features.volumeRatio * this.weights.volume;
    output += features.rsiNormalized * this.weights.rsi;
    output += features.macdSignal * this.weights.macd;
    output += features.sentimentScore * this.weights.sentiment;
    output += features.momentum * this.weights.momentum;

    // 🚀 ENHANCED: Lower temperature (0.8) = sharper decisions for quick trades
    const prediction = this.sigmoid(output, 0.8);
    
    // 🚀 ADJUSTED THRESHOLDS: More aggressive for 1-minute scalping
    // Changed from [0.7, 0.6, 0.3, 0.4] to [0.65, 0.55, 0.35, 0.45]
    if (prediction > 0.65) return { signal: 'Strong Buy', confidence: Math.min(prediction * 1.2, 0.95) };
    if (prediction > 0.55) return { signal: 'Buy', confidence: Math.min(prediction * 1.1, 0.90) };
    if (prediction < 0.35) return { signal: 'Strong Sell', confidence: Math.min((1 - prediction) * 1.2, 0.95) };
    if (prediction < 0.45) return { signal: 'Sell', confidence: Math.min((1 - prediction) * 1.1, 0.90) };
    // 🚀 CRITICAL: Better Hold signal with directional bias
    const holdConfidence = Math.abs(prediction - 0.5) * 0.6 + 0.35; // Range: [0.35, 0.65]
    return { signal: 'Hold', confidence: holdConfidence, direction: prediction > 0.5 ? 1 : -1 };
  }

  // Adaptive learning based on prediction accuracy
  updateWeights(actualOutcome, predictedSignal) {
    const error = actualOutcome - (predictedSignal === 'Buy' ? 1 : predictedSignal === 'Sell' ? -1 : 0);
    
    // Simple gradient descent weight update
    Object.keys(this.weights).forEach(key => {
      this.weights[key] += this.learningRate * error * Math.random();
      this.weights[key] = Math.max(-1, Math.min(1, this.weights[key])); // Clamp weights
    });

    // Update accuracy tracking
    this.predictionHistory.push({ predicted: predictedSignal, actual: actualOutcome });
    if (this.predictionHistory.length > 100) {
      this.predictionHistory.shift();
    }
    
    this.calculateAccuracy();
  }

  calculateAccuracy() {
    if (this.predictionHistory.length < 10) return;
    
    const correct = this.predictionHistory.filter(h => {
      const predicted = h.predicted === 'Buy' ? 1 : h.predicted === 'Sell' ? -1 : 0;
      return Math.sign(predicted) === Math.sign(h.actual);
    }).length;
    
    this.accuracy = correct / this.predictionHistory.length;
  }

  /**
   * 🚀 COMPLETE PREDICTION: Make price prediction with confidence
   * Works with OHLC candle data for 1-minute trading
   */
  async predictPrice(symbol, priceData) {
    try {
      if (!priceData || priceData.length < 5) {
        return {
          predictedPrice: 0,
          confidence: 0,
          error: true,
          signal: 'Hold'
        };
      }

      const lastCandle = priceData[priceData.length - 1];
      const currentPrice = lastCandle.close;
      
      // Calculate indicators from last few candles
      const closes = priceData.slice(-20).map(c => c.close);
      const volumes = priceData.slice(-20).map(c => c.volume || 0);
      
      // Calculate technical features
      const priceChange = closes[0] !== 0 ? (closes[closes.length - 1] - closes[0]) / closes[0] : 0;
      const avgVolume = volumes.reduce((a, b) => a + b) / volumes.length;
      const volumeRatio = avgVolume !== 0 ? volumes[volumes.length - 1] / avgVolume : 1;
      
      // Simple momentum calculation
      const momentum = closes[closes.length - 1] - closes[closes.length - 2];
      
      // RSI-like calculation
      const rsiValue = this.calculateSimpleRSI(closes);
      
      // Prepare features
      const features = {
        priceChange: Math.tanh(priceChange * 2), // Bounded to [-1, 1]
        volumeRatio: Math.tanh((volumeRatio - 1) * 2),
        rsiNormalized: (rsiValue - 50) / 50,
        macdSignal: momentum > 0 ? 1 : -1,
        sentimentScore: 0, // Can be added from external source
        momentum: Math.tanh(momentum / currentPrice * 100)
      };
      
      // Get prediction score
      const prediction = this.predict(features);
      
      // 🚀 ENHANCED: More aggressive signal weights for 1-minute trades
      const signalWeight = 
        prediction.signal === 'Strong Buy' ? 0.025 :    // Increased from 0.015
        prediction.signal === 'Buy' ? 0.012 :           // Increased from 0.008
        prediction.signal === 'Strong Sell' ? -0.025 :  // Increased from -0.015
        prediction.signal === 'Sell' ? -0.012 :         // Increased from -0.008
        prediction.signal === 'Hold' && prediction.direction > 0 ? 0.006 :  // Directional bias for Hold
        prediction.signal === 'Hold' && prediction.direction < 0 ? -0.006 : 0;
      
      const predictedPrice = currentPrice * (1 + signalWeight);
      
      // 🚀 IMPROVED: Better direction determination with bias from Hold signals
      let direction = 'HOLD';
      if (prediction.signal === 'Strong Buy' || prediction.signal === 'Buy') {
        direction = 'UP';
      } else if (prediction.signal === 'Strong Sell' || prediction.signal === 'Sell') {
        direction = 'DOWN';
      } else if (prediction.signal === 'Hold' && prediction.direction) {
        // Use directional bias from neural network
        direction = prediction.direction > 0 ? 'UP' : 'DOWN';
      }
      
      return {
        predictedPrice,
        confidence: prediction.confidence,
        signal: prediction.signal,
        direction,
        priceMovement: signalWeight * 100, // percentage
        accuracy: this.accuracy || 0.65,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.warn('⚠️ Price prediction error:', error.message);
      return {
        predictedPrice: 0,
        confidence: 0,
        error: true,
        signal: 'Hold'
      };
    }
  }

  /**
   * Calculate simple RSI from closes
   */
  calculateSimpleRSI(closes, period = 14) {
    if (closes.length < period + 1) return 50;
    
    let gains = 0, losses = 0;
    for (let i = closes.length - period; i < closes.length; i++) {
      const change = closes[i] - closes[i - 1];
      if (change > 0) gains += change;
      else losses += Math.abs(change);
    }
    
    const avgGain = gains / period;
    const avgLoss = losses / period;
    
    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  getModelStats() {
    return {
      accuracy: (this.accuracy * 100).toFixed(1),
      predictions: this.predictionHistory.length,
      weights: this.weights
    };
  }
}