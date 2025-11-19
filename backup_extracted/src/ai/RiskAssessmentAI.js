// Risk Assessment AI Engine
export class RiskAssessmentAI {
  constructor() {
    this.riskFactors = {
      volatility: 0.25,
      liquidity: 0.2,
      correlation: 0.15,
      sentiment: 0.15,
      technical: 0.15,
      market: 0.1
    };
    this.riskScore = 0;
    this.riskLevel = 'Medium';
  }

  assessRisk(marketData, technicalData, portfolioData = null) {
    let totalRisk = 0;

    // Volatility Risk
    const volatilityRisk = this.calculateVolatilityRisk(marketData);
    totalRisk += volatilityRisk * this.riskFactors.volatility;

    // Liquidity Risk
    const liquidityRisk = this.calculateLiquidityRisk(marketData);
    totalRisk += liquidityRisk * this.riskFactors.liquidity;

    // Technical Risk
    const technicalRisk = this.calculateTechnicalRisk(technicalData);
    totalRisk += technicalRisk * this.riskFactors.technical;

    // Sentiment Risk
    const sentimentRisk = this.calculateSentimentRisk(technicalData);
    totalRisk += sentimentRisk * this.riskFactors.sentiment;

    // Market Risk
    const marketRisk = this.calculateMarketRisk(marketData);
    totalRisk += marketRisk * this.riskFactors.market;

    this.riskScore = Math.max(0, Math.min(1, totalRisk));
    this.riskLevel = this.getRiskLevel();

    return {
      score: this.riskScore,
      level: this.riskLevel,
      factors: {
        volatility: volatilityRisk,
        liquidity: liquidityRisk,
        technical: technicalRisk,
        sentiment: sentimentRisk,
        market: marketRisk
      }
    };
  }

  calculateVolatilityRisk(data) {
    const volatility = Math.abs(data.change24) / 100;
    if (volatility > 0.15) return 1.0;
    if (volatility > 0.1) return 0.8;
    if (volatility > 0.05) return 0.6;
    if (volatility > 0.02) return 0.4;
    return 0.2;
  }

  calculateLiquidityRisk(data) {
    const volumeRatio = data.volumeRatio || 0;
    if (volumeRatio < 0.01) return 1.0;
    if (volumeRatio < 0.02) return 0.8;
    if (volumeRatio < 0.05) return 0.6;
    if (volumeRatio < 0.1) return 0.4;
    return 0.2;
  }

  calculateTechnicalRisk(data) {
    let risk = 0;
    
    // RSI extremes
    if (data.rsi > 80 || data.rsi < 20) risk += 0.3;
    else if (data.rsi > 70 || data.rsi < 30) risk += 0.2;
    
    // MACD divergence
    if (Math.abs(data.macdHistogram) > 0.1) risk += 0.2;
    
    // Bollinger Band position
    if (data.bollingerPosition > 95 || data.bollingerPosition < 5) risk += 0.3;
    
    // Support/resistance proximity
    if (data.nearKeyLevel) risk += 0.2;
    
    return Math.min(1, risk);
  }

  calculateSentimentRisk(data) {
    const sentiment = data.sentiment || 'Neutral';
    if (sentiment.includes('Extremely')) return 0.8;
    if (sentiment.includes('Strongly')) return 0.6;
    if (sentiment.includes('Bullish') || sentiment.includes('Bearish')) return 0.4;
    return 0.2;
  }

  calculateMarketRisk(data) {
    let risk = 0;
    
    // Market cap risk
    const marketCap = data.marketCap || 0;
    if (marketCap < 1e9) risk += 0.4; // < $1B
    else if (marketCap < 10e9) risk += 0.2; // < $10B
    
    // Volume risk
    const volume24h = data.volume24h || 0;
    if (volume24h < marketCap * 0.01) risk += 0.3;
    
    // Price stability
    if (Math.abs(data.change7d) > 30) risk += 0.3;
    
    return Math.min(1, risk);
  }

  getRiskLevel() {
    if (this.riskScore > 0.8) return 'Extreme';
    if (this.riskScore > 0.6) return 'High';
    if (this.riskScore > 0.4) return 'Medium';
    if (this.riskScore > 0.2) return 'Low';
    return 'Very Low';
  }

  getPositionSizing(accountBalance, riskTolerance = 0.02) {
    const maxRisk = accountBalance * riskTolerance;
    const adjustedRisk = maxRisk * (1 - this.riskScore);
    
    return {
      maxPosition: adjustedRisk,
      recommendedSize: adjustedRisk * 0.8,
      stopLossDistance: this.riskScore * 0.1 + 0.02, // 2-12% based on risk
      riskReward: Math.max(1.5, 3 - this.riskScore * 2) // 1.5:1 to 3:1
    };
  }
}