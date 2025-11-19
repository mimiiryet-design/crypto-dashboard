// AI-Powered Alert System
export class AIAlertSystem {
  constructor() {
    this.alerts = [];
    this.alertHistory = [];
    this.alertThresholds = {
      priceChange: 0.05, // 5%
      volumeSpike: 2.0, // 2x normal volume
      rsiExtreme: { oversold: 25, overbought: 75 },
      patternConfidence: 0.7,
      sentimentShift: 0.4
    };
  }

  checkAlerts(marketData, aiResults) {
    this.alerts = [];
    const timestamp = new Date();

    // Price movement alerts
    if (Math.abs(marketData.change24) > this.alertThresholds.priceChange * 100) {
      this.alerts.push({
        type: 'price',
        severity: Math.abs(marketData.change24) > 10 ? 'high' : 'medium',
        message: `${marketData.change24 > 0 ? 'Strong rally' : 'Sharp decline'}: ${marketData.change24.toFixed(2)}%`,
        timestamp,
        action: marketData.change24 > 0 ? 'Consider taking profits' : 'Look for buying opportunity'
      });
    }

    // Volume spike alerts
    if (marketData.volumeRatio > this.alertThresholds.volumeSpike) {
      this.alerts.push({
        type: 'volume',
        severity: 'medium',
        message: `Volume spike detected: ${(marketData.volumeRatio * 100).toFixed(0)}% above normal`,
        timestamp,
        action: 'Monitor for breakout or breakdown'
      });
    }

    // RSI extreme alerts
    if (aiResults.technicalData?.rsi) {
      const rsi = aiResults.technicalData.rsi;
      if (rsi < this.alertThresholds.rsiExtreme.oversold) {
        this.alerts.push({
          type: 'technical',
          severity: 'medium',
          message: `Oversold condition: RSI ${rsi.toFixed(1)}`,
          timestamp,
          action: 'Potential buying opportunity'
        });
      } else if (rsi > this.alertThresholds.rsiExtreme.overbought) {
        this.alerts.push({
          type: 'technical',
          severity: 'medium',
          message: `Overbought condition: RSI ${rsi.toFixed(1)}`,
          timestamp,
          action: 'Consider taking profits'
        });
      }
    }

    // Pattern detection alerts
    if (aiResults.patternData?.patterns) {
      const highConfidencePatterns = aiResults.patternData.patterns.filter(
        p => p.confidence > this.alertThresholds.patternConfidence
      );
      
      highConfidencePatterns.forEach(pattern => {
        this.alerts.push({
          type: 'pattern',
          severity: 'high',
          message: `${pattern.name} detected (${(pattern.confidence * 100).toFixed(0)}% confidence)`,
          timestamp,
          action: `${pattern.type === 'bullish' ? 'Consider buying' : 'Consider selling'} - Target: $${pattern.target?.toFixed(2)}`
        });
      });
    }

    // Sentiment shift alerts
    if (aiResults.sentimentData?.score) {
      const sentimentScore = Math.abs(aiResults.sentimentData.score);
      if (sentimentScore > this.alertThresholds.sentimentShift) {
        this.alerts.push({
          type: 'sentiment',
          severity: sentimentScore > 0.7 ? 'high' : 'medium',
          message: `Strong sentiment shift: ${aiResults.sentimentData.label}`,
          timestamp,
          action: 'Monitor market reaction closely'
        });
      }
    }

    // Neural network high confidence alerts
    if (aiResults.neuralPrediction?.confidence > 0.8) {
      this.alerts.push({
        type: 'ai',
        severity: 'high',
        message: `High confidence AI prediction: ${aiResults.neuralPrediction.signal}`,
        timestamp,
        action: `Neural network suggests ${aiResults.neuralPrediction.signal.toLowerCase()}`
      });
    }

    // Add to history
    this.alerts.forEach(alert => {
      this.alertHistory.push(alert);
    });

    // Keep only last 50 alerts in history
    if (this.alertHistory.length > 50) {
      this.alertHistory = this.alertHistory.slice(-50);
    }

    return this.alerts;
  }

  getActiveAlerts() {
    return this.alerts;
  }

  getAlertHistory() {
    return this.alertHistory;
  }

  clearAlerts() {
    this.alerts = [];
  }
}