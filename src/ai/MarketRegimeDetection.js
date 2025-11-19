// Market Regime Detection Engine
export class MarketRegimeDetection {
  constructor() {
    this.regimes = ['Bull Market', 'Bear Market', 'Sideways', 'High Volatility', 'Low Volatility'];
    this.currentRegime = 'Unknown';
    this.confidence = 0;
    this.regimeHistory = [];
  }

  detectRegime(priceData, volumeData, timeframe = '1d') {
    if (!priceData || priceData.length < 20) {
      return { regime: 'Unknown', confidence: 0 };
    }

    const features = this.extractRegimeFeatures(priceData, volumeData);
    const regime = this.classifyRegime(features);
    
    this.currentRegime = regime.regime;
    this.confidence = regime.confidence;
    
    // Update regime history
    this.regimeHistory.push({
      regime: this.currentRegime,
      confidence: this.confidence,
      timestamp: new Date(),
      features
    });
    
    // Keep only last 100 regime detections
    if (this.regimeHistory.length > 100) {
      this.regimeHistory.shift();
    }
    
    return regime;
  }

  extractRegimeFeatures(priceData, volumeData) {
    const returns = this.calculateReturns(priceData);
    const volatility = this.calculateVolatility(returns);
    const trend = this.calculateTrend(priceData);
    const momentum = this.calculateMomentum(priceData);
    const volumeTrend = this.calculateVolumeTrend(volumeData);
    
    return {
      volatility,
      trend,
      momentum,
      volumeTrend,
      priceRange: this.calculatePriceRange(priceData),
      trendStrength: Math.abs(trend),
      meanReversion: this.calculateMeanReversion(returns)
    };
  }

  classifyRegime(features) {
    let scores = {
      'Bull Market': 0,
      'Bear Market': 0,
      'Sideways': 0,
      'High Volatility': 0,
      'Low Volatility': 0
    };

    // Bull Market indicators
    if (features.trend > 0.02) scores['Bull Market'] += 0.4;
    if (features.momentum > 0.01) scores['Bull Market'] += 0.3;
    if (features.volumeTrend > 0) scores['Bull Market'] += 0.2;
    if (features.volatility < 0.03) scores['Bull Market'] += 0.1;

    // Bear Market indicators
    if (features.trend < -0.02) scores['Bear Market'] += 0.4;
    if (features.momentum < -0.01) scores['Bear Market'] += 0.3;
    if (features.volumeTrend > 0) scores['Bear Market'] += 0.2; // High volume in bear markets
    if (features.volatility > 0.05) scores['Bear Market'] += 0.1;

    // Sideways Market indicators
    if (Math.abs(features.trend) < 0.01) scores['Sideways'] += 0.4;
    if (features.priceRange < 0.1) scores['Sideways'] += 0.3;
    if (features.meanReversion > 0.6) scores['Sideways'] += 0.3;

    // High Volatility indicators
    if (features.volatility > 0.08) scores['High Volatility'] += 0.6;
    if (features.priceRange > 0.2) scores['High Volatility'] += 0.4;

    // Low Volatility indicators
    if (features.volatility < 0.02) scores['Low Volatility'] += 0.6;
    if (features.priceRange < 0.05) scores['Low Volatility'] += 0.4;

    // Find the regime with highest score
    const maxScore = Math.max(...Object.values(scores));
    const regime = Object.keys(scores).find(key => scores[key] === maxScore);
    
    return {
      regime,
      confidence: maxScore,
      scores
    };
  }

  calculateReturns(priceData) {
    const returns = [];
    for (let i = 1; i < priceData.length; i++) {
      returns.push((priceData[i] - priceData[i - 1]) / priceData[i - 1]);
    }
    return returns;
  }

  calculateVolatility(returns) {
    if (returns.length === 0) return 0;
    const mean = returns.reduce((sum, ret) => sum + ret, 0) / returns.length;
    const variance = returns.reduce((sum, ret) => sum + Math.pow(ret - mean, 2), 0) / returns.length;
    return Math.sqrt(variance);
  }

  calculateTrend(priceData) {
    if (priceData.length < 2) return 0;
    const start = priceData[0];
    const end = priceData[priceData.length - 1];
    return (end - start) / start;
  }

  calculateMomentum(priceData) {
    if (priceData.length < 10) return 0;
    const recent = priceData.slice(-5);
    const previous = priceData.slice(-10, -5);
    
    const recentAvg = recent.reduce((sum, price) => sum + price, 0) / recent.length;
    const previousAvg = previous.reduce((sum, price) => sum + price, 0) / previous.length;
    
    return (recentAvg - previousAvg) / previousAvg;
  }

  calculateVolumeTrend(volumeData) {
    if (!volumeData || volumeData.length < 10) return 0;
    const recent = volumeData.slice(-5);
    const previous = volumeData.slice(-10, -5);
    
    const recentAvg = recent.reduce((sum, vol) => sum + vol, 0) / recent.length;
    const previousAvg = previous.reduce((sum, vol) => sum + vol, 0) / previous.length;
    
    return (recentAvg - previousAvg) / previousAvg;
  }

  calculatePriceRange(priceData) {
    const max = Math.max(...priceData);
    const min = Math.min(...priceData);
    return (max - min) / min;
  }

  calculateMeanReversion(returns) {
    if (returns.length < 5) return 0;
    
    let reversionCount = 0;
    for (let i = 1; i < returns.length; i++) {
      if ((returns[i] > 0 && returns[i - 1] < 0) || (returns[i] < 0 && returns[i - 1] > 0)) {
        reversionCount++;
      }
    }
    
    return reversionCount / (returns.length - 1);
  }

  getRegimeInsights() {
    return {
      current: this.currentRegime,
      confidence: this.confidence,
      history: this.regimeHistory.slice(-10),
      stability: this.calculateRegimeStability(),
      recommendations: this.getRegimeRecommendations()
    };
  }

  calculateRegimeStability() {
    if (this.regimeHistory.length < 5) return 0;
    
    const recent = this.regimeHistory.slice(-5);
    const sameRegime = recent.filter(r => r.regime === this.currentRegime).length;
    
    return sameRegime / recent.length;
  }

  getRegimeRecommendations() {
    switch (this.currentRegime) {
      case 'Bull Market':
        return {
          strategy: 'Trend Following',
          allocation: 'High Risk Assets',
          signals: 'Buy Dips',
          timeframe: 'Medium to Long Term'
        };
      case 'Bear Market':
        return {
          strategy: 'Capital Preservation',
          allocation: 'Low Risk Assets',
          signals: 'Sell Rallies',
          timeframe: 'Short Term'
        };
      case 'Sideways':
        return {
          strategy: 'Range Trading',
          allocation: 'Balanced',
          signals: 'Buy Support, Sell Resistance',
          timeframe: 'Short to Medium Term'
        };
      case 'High Volatility':
        return {
          strategy: 'Volatility Trading',
          allocation: 'Reduced Position Size',
          signals: 'Quick Profits',
          timeframe: 'Very Short Term'
        };
      case 'Low Volatility':
        return {
          strategy: 'Breakout Preparation',
          allocation: 'Moderate Risk',
          signals: 'Wait for Breakout',
          timeframe: 'Medium Term'
        };
      default:
        return {
          strategy: 'Wait and Observe',
          allocation: 'Conservative',
          signals: 'No Action',
          timeframe: 'Unknown'
        };
    }
  }
}