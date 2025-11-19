// Neural Network-inspired Price Prediction Engine
export class NeuralPricePrediction {
  constructor() {
    this.weights = {
      price: 0.3,
      volume: 0.2,
      rsi: 0.15,
      macd: 0.15,
      sentiment: 0.1,
      momentum: 0.1
    };
    this.learningRate = 0.01;
    this.predictionHistory = [];
    this.accuracy = 0.5;
  }

  // Sigmoid activation function
  sigmoid(x) {
    return 1 / (1 + Math.exp(-x));
  }

  // Normalize input data
  normalize(value, min, max) {
    return (value - min) / (max - min);
  }

  // Feature extraction from market data
  extractFeatures(marketData, technicalData) {
    const features = {
      priceChange: marketData.market_data?.price_change_percentage_24h / 100 || 0,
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

  // Forward pass through the neural network
  predict(features) {
    let output = 0;
    output += features.priceChange * this.weights.price;
    output += features.volumeRatio * this.weights.volume;
    output += features.rsiNormalized * this.weights.rsi;
    output += features.macdSignal * this.weights.macd;
    output += features.sentimentScore * this.weights.sentiment;
    output += features.momentum * this.weights.momentum;

    const prediction = this.sigmoid(output);
    
    // Convert to trading signal
    if (prediction > 0.7) return { signal: 'Strong Buy', confidence: prediction };
    if (prediction > 0.6) return { signal: 'Buy', confidence: prediction };
    if (prediction < 0.3) return { signal: 'Strong Sell', confidence: 1 - prediction };
    if (prediction < 0.4) return { signal: 'Sell', confidence: 1 - prediction };
    return { signal: 'Hold', confidence: 0.5 };
  }

  // Method to predict price for a symbol
  async predictPrice(symbol, marketData) {
    // Mock technical data for prediction
    const technicalData = {
      rsi: 55,
      macdHistogram: 0.002,
      volumeRatio: 1.2,
      sentiment: 'Neutral',
      momentum: 0.01
    };

    // Extract features
    const features = this.extractFeatures(marketData, technicalData);
    
    // Generate prediction
    const prediction = this.predict(features);
    
    return prediction;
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

  getModelStats() {
    return {
      accuracy: (this.accuracy * 100).toFixed(1),
      predictions: this.predictionHistory.length,
      weights: this.weights
    };
  }
}