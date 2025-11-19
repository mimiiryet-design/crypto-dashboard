import { NOTIFICATION_TYPES, NOTIFICATION_PRIORITIES } from './NotificationManager.js';

// Price Alert Manager for custom user alerts
export class PriceAlertManager {
  constructor(notificationManager) {
    this.notificationManager = notificationManager;
    this.alerts = new Map();
    this.loadAlertsFromStorage();
  }

  // Create price alert
  createPriceAlert(symbol, targetPrice, condition = 'above', label = '') {
    const alertId = Date.now() + Math.random();
    const alert = {
      id: alertId,
      symbol,
      targetPrice,
      condition, // 'above', 'below'
      label,
      created: new Date(),
      triggered: false,
      active: true
    };
    
    this.alerts.set(alertId, alert);
    this.saveAlertsToStorage();
    
    this.notificationManager.createNotification(
      NOTIFICATION_TYPES.SYSTEM_STATUS,
      '🎯 Price Alert Created',
      `Alert set for ${symbol} ${condition} $${targetPrice.toLocaleString()}`,
      NOTIFICATION_PRIORITIES.LOW
    );
    
    return alertId;
  }

  // Check price alerts
  checkPriceAlerts(symbol, currentPrice) {
    this.alerts.forEach((alert, alertId) => {
      if (alert.symbol !== symbol || !alert.active || alert.triggered) return;
      
      let shouldTrigger = false;
      
      if (alert.condition === 'above' && currentPrice >= alert.targetPrice) {
        shouldTrigger = true;
      } else if (alert.condition === 'below' && currentPrice <= alert.targetPrice) {
        shouldTrigger = true;
      }
      
      if (shouldTrigger) {
        alert.triggered = true;
        alert.triggeredAt = new Date();
        
        this.notificationManager.createNotification(
          NOTIFICATION_TYPES.PRICE_ALERT,
          '🎯 Price Alert Triggered',
          `${symbol} reached $${currentPrice.toLocaleString()} (${alert.condition} $${alert.targetPrice.toLocaleString()})`,
          NOTIFICATION_PRIORITIES.HIGH,
          { symbol, currentPrice, targetPrice: alert.targetPrice, condition: alert.condition }
        );
        
        this.saveAlertsToStorage();
      }
    });
  }

  // Remove price alert
  removeAlert(alertId) {
    this.alerts.delete(alertId);
    this.saveAlertsToStorage();
  }

  // Get active alerts
  getActiveAlerts() {
    return Array.from(this.alerts.values()).filter(alert => alert.active && !alert.triggered);
  }

  // Get triggered alerts
  getTriggeredAlerts() {
    return Array.from(this.alerts.values()).filter(alert => alert.triggered);
  }

  // Save to localStorage
  saveAlertsToStorage() {
    try {
      const alertsArray = Array.from(this.alerts.entries());
      localStorage.setItem('priceAlerts', JSON.stringify(alertsArray));
    } catch (error) {
      console.error('Error saving alerts to storage:', error);
    }
  }

  // Load from localStorage
  loadAlertsFromStorage() {
    try {
      const stored = localStorage.getItem('priceAlerts');
      if (stored) {
        const alertsArray = JSON.parse(stored);
        this.alerts = new Map(alertsArray);
      }
    } catch (error) {
      console.error('Error loading alerts from storage:', error);
    }
  }
}