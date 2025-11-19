/**
 * Risk Assessment AI Engine
 * Extracted from App.jsx for better modularity
 */

export class RiskAssessment {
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
      },
      recommendations: this.getRecommendations()
    };
  }

  calculateVolatilityRisk(marketData) {
    // Higher volatility = higher risk
    const volatility = Math.abs(marketData.change24h) / 100;
    return Math.min(1, volatility / 0.1); // Normalize to 10% daily change
  }

  calculateLiquidityRisk(marketData) {
    // Lower volume = higher risk
    const volumeRatio = marketData.volumeRatio || 0.5;
    return Math.max(0, 1 - volumeRatio);
  }

  calculateTechnicalRisk(technicalData) {
    let risk = 0;
    
    // RSI extremes indicate higher risk
    if (technicalData.rsi > 80 || technicalData.rsi < 20) {
      risk += 0.3;
    }
    
    // MACD divergence
    if (Math.abs(technicalData.macdHistogram) > 0.1) {
      risk += 0.2;
    }
    
    // Support/resistance proximity
    if (technicalData.nearResistance || technicalData.nearSupport) {
      risk += 0.2;
    }
    
    return Math.min(1, risk);
  }

  calculateSentimentRisk(technicalData) {
    // Extreme sentiment indicates higher risk
    const sentimentScore = Math.abs(technicalData.sentimentScore || 0);
    return sentimentScore;
  }

  calculateMarketRisk(marketData) {
    // Market-wide factors
    let risk = 0;
    
    // Large price movements
    if (Math.abs(marketData.change24h) > 10) {
      risk += 0.4;
    }
    
    // High/low proximity
    const range = marketData.high24h - marketData.low24h;
    const currentPosition = (marketData.price - marketData.low24h) / range;
    
    if (currentPosition > 0.9 || currentPosition < 0.1) {
      risk += 0.3;
    }
    
    return Math.min(1, risk);
  }

  getRiskLevel() {
    if (this.riskScore < 0.3) return 'Low';
    if (this.riskScore < 0.6) return 'Medium';
    if (this.riskScore < 0.8) return 'High';
    return 'Very High';
  }

  getRecommendations() {
    const recommendations = [];
    
    switch (this.riskLevel) {
      case 'Low':
        recommendations.push('Consider increasing position size');
        recommendations.push('Good time for entry');
        break;
      case 'Medium':
        recommendations.push('Maintain current position size');
        recommendations.push('Monitor closely');
        break;
      case 'High':
        recommendations.push('Consider reducing position size');
        recommendations.push('Set tight stop losses');
        break;
      case 'Very High':
        recommendations.push('Consider exiting positions');
        recommendations.push('Wait for better entry points');
        break;
    }
    
    return recommendations;
  }

  getRiskColor() {
    switch (this.riskLevel) {
      case 'Low': return '#10b981';
      case 'Medium': return '#f59e0b';
      case 'High': return '#ef4444';
      case 'Very High': return '#dc2626';
      default: return '#6b7280';
    }
  }
}