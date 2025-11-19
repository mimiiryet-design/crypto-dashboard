// AI Trading Suggestions Engine
export class AITradingSuggestions {
  constructor() {
    this.suggestions = [];
    this.confidence = 0;
  }

  generateSuggestions(marketData, aiResults, riskLevel = 'medium') {
    this.suggestions = [];
    let totalConfidence = 0;
    let signalCount = 0;

    // Neural network suggestions
    if (aiResults.neuralPrediction) {
      const neural = aiResults.neuralPrediction;
      this.suggestions.push({
        source: 'Neural Network',
        action: neural.signal,
        confidence: neural.confidence,
        reasoning: `AI model predicts ${neural.signal} with ${(neural.confidence * 100).toFixed(1)}% confidence`,
        weight: 0.3
      });
      totalConfidence += neural.confidence * 0.3;
      signalCount++;
    }

    // Pattern-based suggestions
    if (aiResults.patternData?.patterns?.length > 0) {
      const patterns = aiResults.patternData.patterns;
      const bullishPatterns = patterns.filter(p => p.type === 'bullish');
      const bearishPatterns = patterns.filter(p => p.type === 'bearish');
      
      if (bullishPatterns.length > bearishPatterns.length) {
        const avgConfidence = bullishPatterns.reduce((sum, p) => sum + p.confidence, 0) / bullishPatterns.length;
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
        const avgConfidence = bearishPatterns.reduce((sum, p) => sum + p.confidence, 0) / bearishPatterns.length;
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
    if (aiResults.sentimentData) {
      const sentiment = aiResults.sentimentData;
      let action = 'Hold';
      let confidence = Math.abs(sentiment.score);
      
      if (sentiment.score > 0.3) action = 'Buy';
      else if (sentiment.score < -0.3) action = 'Sell';
      
      if (action !== 'Hold') {
        this.suggestions.push({
          source: 'Sentiment Analysis',
          action,
          confidence,
          reasoning: `Market sentiment is ${sentiment.label}`,
          weight: 0.2
        });
        totalConfidence += confidence * 0.2;
        signalCount++;
      }
    }

    // Risk-adjusted suggestions
    if (aiResults.riskData) {
      const risk = aiResults.riskData;
      const riskMultiplier = this.getRiskMultiplier(risk.level, riskLevel);
      
      this.suggestions.push({
        source: 'Risk Management',
        action: risk.level === 'High' || risk.level === 'Extreme' ? 'Reduce Position' : 'Normal Position',
        confidence: 1 - risk.score,
        reasoning: `Current risk level: ${risk.level}`,
        weight: 0.15,
        riskMultiplier
      });
      totalConfidence += (1 - risk.score) * 0.15;
      signalCount++;
    }

    // Market regime suggestions
    if (aiResults.regimeData) {
      const regime = aiResults.regimeData;
      const regimeAction = this.getRegimeAction(regime.current);
      
      this.suggestions.push({
        source: 'Market Regime',
        action: regimeAction.action,
        confidence: regime.confidence,
        reasoning: `Current market regime: ${regime.current}`,
        weight: 0.1
      });
      totalConfidence += regime.confidence * 0.1;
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