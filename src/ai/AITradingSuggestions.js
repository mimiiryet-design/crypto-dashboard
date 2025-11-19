// AI Trading Suggestions Engine
export class AITradingSuggestions {
  constructor() {
    this.suggestions = [];
    this.confidence = 0;
  }

  generateSuggestions(params = {}) {
    // Handle both old and new parameter formats
    const {
      marketData,
      technicalData,
      patterns = [],
      sentiment = {},
      riskLevel = 'medium',
      regime = 'Unknown'
    } = params;

    this.suggestions = [];
    let totalConfidence = 0;
    let signalCount = 0;

    // Validate inputs
    if (!params || typeof params !== 'object') {
      console.warn('[AITradingSuggestions] Invalid parameters received');
      return {
        suggestions: [],
        overallConfidence: 0,
        recommendation: 'Hold'
      };
    }

    // Neural network suggestions (optional - will be added if neural prediction data available)
    // This would come from NeuralPricePrediction service
    
    // Pattern-based suggestions
    if (Array.isArray(patterns) && patterns.length > 0) {
      const bullishPatterns = patterns.filter(p => p.type === 'bullish' || p.bullish === true);
      const bearishPatterns = patterns.filter(p => p.type === 'bearish' || p.bullish === false);
      
      if (bullishPatterns.length > bearishPatterns.length) {
        const avgConfidence = bullishPatterns.reduce((sum, p) => sum + (p.confidence || 0.7), 0) / bullishPatterns.length;
        this.suggestions.push({
          source: 'Pattern Recognition',
          action: 'Buy',
          confidence: avgConfidence,
          reasoning: `${bullishPatterns.length} bullish patterns detected`,
          weight: 0.25
        });
        totalConfidence += avgConfidence * 0.25;
        signalCount++;
      } else if (bearishPatterns.length > bullishPatterns.length) {
        const avgConfidence = bearishPatterns.reduce((sum, p) => sum + (p.confidence || 0.7), 0) / bearishPatterns.length;
        this.suggestions.push({
          source: 'Pattern Recognition',
          action: 'Sell',
          confidence: avgConfidence,
          reasoning: `${bearishPatterns.length} bearish patterns detected`,
          weight: 0.25
        });
        totalConfidence += avgConfidence * 0.25;
        signalCount++;
      }
    }

    // Sentiment-based suggestions
    if (sentiment && typeof sentiment === 'object') {
      const score = sentiment.score || sentiment.sentiment || 0;
      const label = sentiment.label || sentiment.status || 'Neutral';
      let action = 'Hold';
      let confidence = Math.abs(score);
      
      if (score > 0.3) action = 'Buy';
      else if (score < -0.3) action = 'Sell';
      
      if (action !== 'Hold' && confidence > 0) {
        this.suggestions.push({
          source: 'Sentiment Analysis',
          action,
          confidence: Math.min(confidence, 1),
          reasoning: `Market sentiment is ${label}`,
          weight: 0.2
        });
        totalConfidence += Math.min(confidence, 1) * 0.2;
        signalCount++;
      }
    }

    // Risk-adjusted suggestions based on riskLevel parameter
    if (riskLevel && riskLevel !== 'unknown') {
      const riskMap = { 'low': 0.3, 'medium': 0.6, 'high': 0.9, 'extreme': 1.0 };
      const riskScore = riskMap[riskLevel.toLowerCase()] || 0.5;
      const action = riskScore > 0.7 ? 'Reduce Position' : 'Normal Position';
      
      this.suggestions.push({
        source: 'Risk Management',
        action,
        confidence: 1 - riskScore,
        reasoning: `Current risk level: ${riskLevel}`,
        weight: 0.15
      });
      totalConfidence += (1 - riskScore) * 0.15;
      signalCount++;
    }

    // Market regime suggestions
    if (regime && regime !== 'Unknown') {
      const regimeAction = this.getRegimeAction(regime);
      
      this.suggestions.push({
        source: 'Market Regime',
        action: regimeAction.action,
        confidence: 0.7,
        reasoning: `Current market regime: ${regime}`,
        weight: 0.1
      });
      totalConfidence += 0.7 * 0.1;
      signalCount++;
    }

    // Calculate overall confidence
    this.confidence = signalCount > 0 ? totalConfidence : 0;

    return {
      suggestions: this.suggestions,
      overallConfidence: this.confidence,
      recommendation: this.getOverallRecommendation()
    };
  }

  getRiskMultiplier(riskLevel, userRiskTolerance) {
    const riskMap = {
      'Very Low': 1.2,
      'Low': 1.0,
      'Medium': 0.8,
      'High': 0.5,
      'Extreme': 0.2
    };
    
    const toleranceMap = {
      'low': 0.7,
      'medium': 1.0,
      'high': 1.3
    };
    
    return (riskMap[riskLevel] || 1.0) * (toleranceMap[userRiskTolerance] || 1.0);
  }

  getRegimeAction(regime) {
    switch (regime) {
      case 'Bull Market':
        return { action: 'Buy', reasoning: 'Trend following in bull market' };
      case 'Bear Market':
        return { action: 'Sell', reasoning: 'Capital preservation in bear market' };
      case 'Sideways':
        return { action: 'Range Trade', reasoning: 'Range trading in sideways market' };
      case 'High Volatility':
        return { action: 'Reduce Position', reasoning: 'High volatility requires caution' };
      case 'Low Volatility':
        return { action: 'Prepare for Breakout', reasoning: 'Low volatility often precedes moves' };
      default:
        return { action: 'Hold', reasoning: 'Unknown market regime' };
    }
  }

  getOverallRecommendation() {
    if (this.suggestions.length === 0) return 'Hold';
    
    const buySignals = this.suggestions.filter(s => s.action.includes('Buy')).length;
    const sellSignals = this.suggestions.filter(s => s.action.includes('Sell')).length;
    
    if (buySignals > sellSignals && this.confidence > 0.6) return 'Buy';
    if (sellSignals > buySignals && this.confidence > 0.6) return 'Sell';
    return 'Hold';
  }
}