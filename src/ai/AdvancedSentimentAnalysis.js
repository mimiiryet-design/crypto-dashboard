// Advanced Sentiment Analysis Engine
export class AdvancedSentimentAnalysis {
  constructor() {
    this.sentimentSources = [];
    this.weightedScore = 0;
    this.confidence = 0;
    this.keywords = {
      bullish: ['moon', 'pump', 'bull', 'rally', 'breakout', 'surge', 'rocket', 'hodl', 'buy'],
      bearish: ['dump', 'crash', 'bear', 'sell', 'drop', 'fall', 'correction', 'dip', 'panic'],
      neutral: ['stable', 'sideways', 'consolidation', 'range', 'wait']
    };
  }

  // Analyze multiple sentiment sources
  analyzeSentiment(priceData, volumeData, newsData = null, socialData = null) {
    const sentiments = [];

    // Price-based sentiment
    const priceChange = priceData.change24 || priceData.market_data?.price_change_percentage_24h || 0;
    let priceSentiment = 0;
    if (priceChange > 5) priceSentiment = 0.8;
    else if (priceChange > 2) priceSentiment = 0.4;
    else if (priceChange < -5) priceSentiment = -0.8;
    else if (priceChange < -2) priceSentiment = -0.4;
    
    sentiments.push({ source: 'price', score: priceSentiment, weight: 0.3 });

    // Volume-based sentiment
    const volumeRatio = volumeData?.ratio || 0;
    let volumeSentiment = 0;
    if (volumeRatio > 0.1) volumeSentiment = 0.3;
    else if (volumeRatio > 0.05) volumeSentiment = 0.1;
    else if (volumeRatio < 0.01) volumeSentiment = -0.2;
    
    sentiments.push({ source: 'volume', score: volumeSentiment, weight: 0.2 });

    // Technical indicator sentiment
    const techSentiment = this.analyzeTechnicalSentiment(priceData);
    sentiments.push({ source: 'technical', score: techSentiment, weight: 0.3 });

    // Market structure sentiment
    const structureSentiment = this.analyzeMarketStructure(priceData);
    sentiments.push({ source: 'structure', score: structureSentiment, weight: 0.2 });

    // Calculate weighted sentiment
    this.weightedScore = sentiments.reduce((sum, s) => sum + (s.score * s.weight), 0);
    this.confidence = Math.abs(this.weightedScore);
    
    return this.getSentimentLabel();
  }

  analyzeTechnicalSentiment(data) {
    let score = 0;
    
    // RSI sentiment
    if (data.rsi < 30) score += 0.3;
    else if (data.rsi > 70) score -= 0.3;
    
    // MACD sentiment
    if (data.macdHistogram > 0) score += 0.2;
    else score -= 0.2;
    
    // Moving average sentiment
    if (data.movingAverageTrend?.includes('Bullish')) score += 0.3;
    else if (data.movingAverageTrend?.includes('Bearish')) score -= 0.3;
    
    return Math.max(-1, Math.min(1, score));
  }

  analyzeMarketStructure(data) {
    let score = 0;
    
    // Support/resistance levels
    if (data.nearSupport) score += 0.2;
    if (data.nearResistance) score -= 0.2;
    
    // Trend strength
    if (data.trendStrength > 0.7) score += 0.3;
    else if (data.trendStrength < 0.3) score -= 0.3;
    
    return Math.max(-1, Math.min(1, score));
  }

  getSentimentLabel() {
    if (this.weightedScore > 0.6) return 'Extremely Bullish';
    if (this.weightedScore > 0.3) return 'Bullish';
    if (this.weightedScore > 0.1) return 'Slightly Bullish';
    if (this.weightedScore < -0.6) return 'Extremely Bearish';
    if (this.weightedScore < -0.3) return 'Bearish';
    if (this.weightedScore < -0.1) return 'Slightly Bearish';
    return 'Neutral';
  }

  getSentimentData() {
    return {
      score: this.weightedScore,
      confidence: this.confidence,
      label: this.getSentimentLabel(),
      strength: Math.abs(this.weightedScore) > 0.5 ? 'Strong' : 'Moderate'
    };
  }
}