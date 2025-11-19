import { NOTIFICATION_TYPES, NOTIFICATION_PRIORITIES } from './NotificationManager.js';

// Real-Time Alert Monitor
export class RealTimeAlertMonitor {
  constructor(notificationManager) {
    this.notificationManager = notificationManager;
    this.previousData = {};
    this.alertRules = new Map();
    this.isMonitoring = false;
    this.monitoringInterval = null;
    
    // Default alert rules
    this.setupDefaultAlertRules();
  }

  // Setup default alert rules
  setupDefaultAlertRules() {
    // Price movement alerts
    this.addAlertRule('price_spike_up', {
      condition: (current, previous) => {
        const change = ((current.price - previous.price) / previous.price) * 100;
        return change > 5; // 5% increase
      },
      notification: (data) => ({
        type: NOTIFICATION_TYPES.PRICE_ALERT,
        title: '🚀 Price Spike Alert',
        message: `${data.symbol} surged ${data.change.toFixed(2)}% to $${data.price.toLocaleString()}`,
        priority: NOTIFICATION_PRIORITIES.HIGH,
        data: { symbol: data.symbol, price: data.price, change: data.change }
      })
    });

    this.addAlertRule('price_drop', {
      condition: (current, previous) => {
        const change = ((current.price - previous.price) / previous.price) * 100;
        return change < -5; // 5% decrease
      },
      notification: (data) => ({
        type: NOTIFICATION_TYPES.PRICE_ALERT,
        title: '📉 Price Drop Alert',
        message: `${data.symbol} dropped ${Math.abs(data.change).toFixed(2)}% to $${data.price.toLocaleString()}`,
        priority: NOTIFICATION_PRIORITIES.HIGH,
        data: { symbol: data.symbol, price: data.price, change: data.change }
      })
    });

    // Volume spike alerts
    this.addAlertRule('volume_spike', {
      condition: (current, previous) => {
        return current.volume > previous.volume * 2; // 2x volume increase
      },
      notification: (data) => ({
        type: NOTIFICATION_TYPES.VOLUME_SPIKE,
        title: '📊 Volume Spike',
        message: `${data.symbol} volume increased ${((data.volumeRatio - 1) * 100).toFixed(0)}%`,
        priority: NOTIFICATION_PRIORITIES.MEDIUM,
        data: { symbol: data.symbol, volume: data.volume, ratio: data.volumeRatio }
      })
    });

    // RSI extreme alerts
    this.addAlertRule('rsi_oversold', {
      condition: (current) => current.rsi < 20,
      notification: (data) => ({
        type: NOTIFICATION_TYPES.TECHNICAL_SIGNAL,
        title: '📈 Oversold Signal',
        message: `${data.symbol} RSI at ${data.rsi.toFixed(1)} - Potential buying opportunity`,
        priority: NOTIFICATION_PRIORITIES.MEDIUM,
        data: { symbol: data.symbol, rsi: data.rsi }
      })
    });

    this.addAlertRule('rsi_overbought', {
      condition: (current) => current.rsi > 80,
      notification: (data) => ({
        type: NOTIFICATION_TYPES.TECHNICAL_SIGNAL,
        title: '📉 Overbought Signal',
        message: `${data.symbol} RSI at ${data.rsi.toFixed(1)} - Consider taking profits`,
        priority: NOTIFICATION_PRIORITIES.MEDIUM,
        data: { symbol: data.symbol, rsi: data.rsi }
      })
    });

    // AI prediction alerts
    this.addAlertRule('ai_high_confidence', {
      condition: (current) => current.aiConfidence > 0.8,
      notification: (data) => ({
        type: NOTIFICATION_TYPES.AI_PREDICTION,
        title: '🧠 High Confidence AI Signal',
        message: `AI predicts ${data.aiSignal} for ${data.symbol} with ${(data.aiConfidence * 100).toFixed(0)}% confidence`,
        priority: NOTIFICATION_PRIORITIES.HIGH,
        data: { symbol: data.symbol, signal: data.aiSignal, confidence: data.aiConfidence }
      })
    });

    // Pattern detection alerts
    this.addAlertRule('pattern_detected', {
      condition: (current) => current.patterns && current.patterns.length > 0,
      notification: (data) => ({
        type: NOTIFICATION_TYPES.PATTERN_DETECTED,
        title: '📊 Chart Pattern Detected',
        message: `${data.patterns[0].name} pattern detected for ${data.symbol}`,
        priority: NOTIFICATION_PRIORITIES.MEDIUM,
        data: { symbol: data.symbol, patterns: data.patterns }
      })
    });

    // Risk warning alerts
    this.addAlertRule('high_risk', {
      condition: (current) => current.riskLevel === 'High' || current.riskLevel === 'Extreme',
      notification: (data) => ({
        type: NOTIFICATION_TYPES.RISK_WARNING,
        title: '⚠️ High Risk Warning',
        message: `${data.symbol} risk level: ${data.riskLevel} - Consider reducing position size`,
        priority: NOTIFICATION_PRIORITIES.HIGH,
        data: { symbol: data.symbol, riskLevel: data.riskLevel }
      })
    });
  }

  // Add custom alert rule
  addAlertRule(id, rule) {
    this.alertRules.set(id, rule);
  }

  // Remove alert rule
  removeAlertRule(id) {
    this.alertRules.delete(id);
  }

  // Start monitoring
  startMonitoring(interval = 5000) {
    if (this.isMonitoring) return;
    
    this.isMonitoring = true;
    this.monitoringInterval = setInterval(() => {
      // This will be called by the main app with current data
    }, interval);
    
    this.notificationManager.createNotification(
      NOTIFICATION_TYPES.SYSTEM_STATUS,
      '🔄 Monitoring Started',
      'Real-time alert monitoring is now active',
      NOTIFICATION_PRIORITIES.LOW
    );
  }

  // Stop monitoring
  stopMonitoring() {
    if (!this.isMonitoring) return;
    
    this.isMonitoring = false;
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    
    this.notificationManager.createNotification(
      NOTIFICATION_TYPES.SYSTEM_STATUS,
      '⏸️ Monitoring Stopped',
      'Real-time alert monitoring has been paused',
      NOTIFICATION_PRIORITIES.LOW
    );
  }

  // Process new data and check alerts
  processData(symbol, currentData) {
    if (!this.isMonitoring) return;

    const previousData = this.previousData[symbol];
    
    // Check each alert rule
    this.alertRules.forEach((rule, ruleId) => {
      try {
        let shouldAlert = false;
        
        if (previousData) {
          shouldAlert = rule.condition(currentData, previousData);
        } else {
          // For rules that don't need previous data
          shouldAlert = rule.condition(currentData);
        }
        
        if (shouldAlert) {
          const notificationData = rule.notification({
            symbol,
            ...currentData
          });
          
          this.notificationManager.createNotification(
            notificationData.type,
            notificationData.title,
            notificationData.message,
            notificationData.priority,
            notificationData.data
          );
        }
      } catch (error) {
        console.error(`Error processing alert rule ${ruleId}:`, error);
      }
    });
    
    // Store current data as previous for next iteration
    this.previousData[symbol] = { ...currentData };
  }

  // Get monitoring status
  getStatus() {
    return {
      isMonitoring: this.isMonitoring,
      rulesCount: this.alertRules.size,
      symbolsTracked: Object.keys(this.previousData).length
    };
  }
}