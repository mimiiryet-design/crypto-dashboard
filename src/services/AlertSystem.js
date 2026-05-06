/**
 * Advanced Alert System for Personal Trading
 * Price alerts, technical alerts, and portfolio alerts
 */

export class AlertSystem {
  constructor() {
    this.alerts = new Map();
    this.activeAlerts = new Set();
    this.alertHistory = [];
    this.listeners = new Set();
    this.soundEnabled = true;
    this.notificationPermission = 'default';
    
    this.requestNotificationPermission();
  }

  // Request browser notification permission
  async requestNotificationPermission() {
    if ('Notification' in window) {
      this.notificationPermission = await Notification.requestPermission();
    }
  }

  // Create price alert
  createPriceAlert(symbol, targetPrice, condition = 'above', message = '') {
    const alertId = `price-${symbol}-${Date.now()}`;
    const alert = {
      id: alertId,
      type: 'price',
      symbol,
      targetPrice,
      condition, // 'above', 'below'
      message: message || `${symbol} ${condition} $${targetPrice}`,
      created: Date.now(),
      triggered: false,
      active: true
    };

    this.alerts.set(alertId, alert);
    this.notifyListeners();
    return alertId;
  }

  // Create technical indicator alert
  createTechnicalAlert(symbol, indicator, condition, value, message = '') {
    const alertId = `tech-${symbol}-${indicator}-${Date.now()}`;
    const alert = {
      id: alertId,
      type: 'technical',
      symbol,
      indicator, // 'rsi', 'macd', 'volume', etc.
      condition, // 'above', 'below', 'crosses'
      value,
      message: message || `${symbol} ${indicator} ${condition} ${value}`,
      created: Date.now(),
      triggered: false,
      active: true
    };

    this.alerts.set(alertId, alert);
    this.notifyListeners();
    return alertId;
  }

  // Create portfolio alert
  createPortfolioAlert(type, threshold, message = '') {
    const alertId = `portfolio-${type}-${Date.now()}`;
    const alert = {
      id: alertId,
      type: 'portfolio',
      portfolioType: type, // 'total_value', 'total_pnl', 'position_pnl'
      threshold,
      message: message || `Portfolio ${type} alert`,
      created: Date.now(),
      triggered: false,
      active: true
    };

    this.alerts.set(alertId, alert);
    this.notifyListeners();
    return alertId;
  }

  // Check price alerts
  checkPriceAlerts(symbol, currentPrice) {
    const priceAlerts = Array.from(this.alerts.values()).filter(
      alert => alert.type === 'price' && alert.symbol === symbol && alert.active && !alert.triggered
    );

    priceAlerts.forEach(alert => {
      let shouldTrigger = false;

      if (alert.condition === 'above' && currentPrice >= alert.targetPrice) {
        shouldTrigger = true;
      } else if (alert.condition === 'below' && currentPrice <= alert.targetPrice) {
        shouldTrigger = true;
      }

      if (shouldTrigger) {
        this.triggerAlert(alert, { currentPrice });
      }
    });
  }

  // Check technical alerts
  checkTechnicalAlerts(symbol, technicalData) {
    const techAlerts = Array.from(this.alerts.values()).filter(
      alert => alert.type === 'technical' && alert.symbol === symbol && alert.active && !alert.triggered
    );

    techAlerts.forEach(alert => {
      const currentValue = technicalData[alert.indicator];
      if (currentValue === undefined) return;

      let shouldTrigger = false;

      if (alert.condition === 'above' && currentValue >= alert.value) {
        shouldTrigger = true;
      } else if (alert.condition === 'below' && currentValue <= alert.value) {
        shouldTrigger = true;
      }

      if (shouldTrigger) {
        this.triggerAlert(alert, { currentValue, technicalData });
      }
    });
  }

  // Check portfolio alerts
  checkPortfolioAlerts(portfolioData) {
    const portfolioAlerts = Array.from(this.alerts.values()).filter(
      alert => alert.type === 'portfolio' && alert.active && !alert.triggered
    );

    portfolioAlerts.forEach(alert => {
      let currentValue;
      let shouldTrigger = false;

      switch (alert.portfolioType) {
        case 'total_value':
          currentValue = portfolioData.totalValue;
          break;
        case 'total_pnl':
          currentValue = portfolioData.totalPnL;
          break;
        case 'total_pnl_percent':
          currentValue = portfolioData.totalPnLPercent;
          break;
        default:
          return;
      }

      if (alert.condition === 'above' && currentValue >= alert.threshold) {
        shouldTrigger = true;
      } else if (alert.condition === 'below' && currentValue <= alert.threshold) {
        shouldTrigger = true;
      }

      if (shouldTrigger) {
        this.triggerAlert(alert, { currentValue, portfolioData });
      }
    });
  }

  // Trigger an alert
  triggerAlert(alert, data = {}) {
    alert.triggered = true;
    alert.triggeredAt = Date.now();
    alert.triggerData = data;

    this.activeAlerts.add(alert.id);
    this.alertHistory.push({
      ...alert,
      triggerData: data
    });

    // Keep only last 100 alerts in history
    if (this.alertHistory.length > 100) {
      this.alertHistory = this.alertHistory.slice(-100);
    }

    // Show notification
    this.showNotification(alert, data);

    // Play sound
    if (this.soundEnabled) {
      this.playAlertSound();
    }

    // Notify listeners
    this.notifyListeners();

    console.log(`🚨 Alert triggered: ${alert.message}`, data);
  }

  // Show browser notification
  showNotification(alert, data) {
    if (this.notificationPermission === 'granted' && 'Notification' in window) {
      const notification = new Notification(`Crypto Alert: ${alert.symbol || 'Portfolio'}`, {
        body: alert.message,
        icon: '/favicon.ico',
        tag: alert.id,
        requireInteraction: true
      });

      notification.onclick = () => {
        window.focus();
        notification.close();
      };

      // Auto close after 10 seconds
      setTimeout(() => notification.close(), 10000);
    }
  }

  // Play alert sound
  playAlertSound() {
    try {
      const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIG2m98OScTgwOUarm7blmGgU7k9n1unEiBC13yO/eizEIHWq+8+OWT');
      audio.play().catch(() => {
        // Fallback: create beep sound
        const context = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = context.createOscillator();
        const gainNode = context.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(context.destination);
        
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.3, context.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.5);
        
        oscillator.start(context.currentTime);
        oscillator.stop(context.currentTime + 0.5);
      });
    } catch (error) {
      console.log('Could not play alert sound:', error);
    }
  }

  // Process market data and check alerts
  processMarketData(marketData) {
    if (!marketData || !marketData.symbol || marketData.price === undefined) {
      return;
    }

    // Check price alerts for this symbol
    this.checkPriceAlerts(marketData.symbol, marketData.price);

    // Could also check technical alerts if needed
    // this.checkTechnicalAlerts(marketData.symbol, technicalData);
  }

  // Delete alert
  deleteAlert(alertId) {
    this.alerts.delete(alertId);
    this.activeAlerts.delete(alertId);
    this.notifyListeners();
  }

  // Dismiss active alert
  dismissAlert(alertId) {
    this.activeAlerts.delete(alertId);
    this.notifyListeners();
  }

  // Get all alerts
  getAllAlerts() {
    return Array.from(this.alerts.values());
  }

  // Get active alerts
  getActiveAlerts() {
    return Array.from(this.activeAlerts).map(id => this.alerts.get(id)).filter(Boolean);
  }

  // Get alert history
  getAlertHistory() {
    return this.alertHistory.slice().reverse();
  }

  // Toggle sound
  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    return this.soundEnabled;
  }

  // Subscribe to alert updates
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // Notify listeners
  notifyListeners() {
    this.listeners.forEach(listener => {
      try {
        listener({
          alerts: this.getAllAlerts(),
          activeAlerts: this.getActiveAlerts(),
          alertHistory: this.getAlertHistory()
        });
      } catch (error) {
        console.error('Error notifying alert listener:', error);
      }
    });
  }

  // Save alerts to localStorage
  saveToStorage() {
    try {
      const data = {
        alerts: Array.from(this.alerts.entries()),
        activeAlerts: Array.from(this.activeAlerts),
        alertHistory: this.alertHistory,
        soundEnabled: this.soundEnabled
      };
      localStorage.setItem('crypto-alerts', JSON.stringify(data));
      return true;
    } catch (error) {
      console.error('Error saving alerts to storage:', error);
      return false;
    }
  }

  // Load alerts from localStorage
  loadFromStorage() {
    try {
      const data = localStorage.getItem('crypto-alerts');
      if (data) {
        const parsed = JSON.parse(data);
        this.alerts = new Map(parsed.alerts || []);
        this.activeAlerts = new Set(parsed.activeAlerts || []);
        this.alertHistory = parsed.alertHistory || [];
        this.soundEnabled = parsed.soundEnabled !== false;
        this.notifyListeners();
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error loading alerts from storage:', error);
      return false;
    }
  }
}

// Singleton instance
export const alertSystem = new AlertSystem();