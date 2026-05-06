/**
 * ⚡ INFINITE MONITOR REAL-TIME ALERTS ⚡
 * 
 * Sends desktop/browser notifications for high-confidence signals
 * Integrates with browser Notification API and visual alerts
 */

export class InfiniteMonitorRealTimeAlerts {
  constructor() {
    this.isEnabled = true;
    this.notificationPermission = 'denied';
    this.confidenceThreshold = 0.50;
    this.directionAlerts = { BUY: true, SELL: true };
    this.soundAlerts = true;
    this.activeAlerts = new Map();
    this.alertCleanupInterval = null;
    this.maxAlertAge = 3600000;

    this.requestPermission();
    this.loadSettings();
    this.startAutoCleanup();
    console.log('✅ [InfiniteMonitorRealTimeAlerts] Initialized');
  }

  /**
   * Request notification permission
   */
  async requestPermission() {
    if (!('Notification' in window)) {
      console.log('⚠️ Browser notifications not supported');
      return;
    }

    if (Notification.permission === 'granted') {
      this.notificationPermission = 'granted';
      console.log('✅ Notification permission already granted');
      return;
    }

    if (Notification.permission !== 'denied') {
      try {
        const permission = await Notification.requestPermission();
        this.notificationPermission = permission;
        console.log(`📢 Notification permission: ${permission}`);
      } catch (err) {
        console.warn('Failed to request notification permission:', err);
      }
    }
  }

  /**
   * Send alert for high-confidence signal
   */
  sendSignalAlert(signal) {
    if (!this.isEnabled) return;

    // Check if signal meets criteria
    if (signal.confidence < this.confidenceThreshold) return;
    if (!this.directionAlerts[signal.direction]) return;

    const alertId = `alert_${signal.symbol}_${Date.now()}`;

    // Send desktop notification
    if (this.notificationPermission === 'granted') {
      this.sendDesktopNotification(signal);
    }

    // Send visual alert
    this.sendVisualAlert(signal);

    // Play sound
    if (this.soundAlerts) {
      this.playAlertSound(signal.direction);
    }

    // Log alert
    this.activeAlerts.set(alertId, {
      signal,
      timestamp: Date.now(),
      read: false
    });

    console.log(`📢 [Alerts] Signal alert sent for ${signal.symbol} ${signal.direction}`);

    return alertId;
  }

  /**
   * Send desktop notification
   */
  sendDesktopNotification(signal) {
    if (this.notificationPermission !== 'granted' || !('Notification' in window)) return;

    const title = `🚨 ${signal.symbol} - ${signal.direction}`;
    const options = {
      body: `Confidence: ${(signal.confidence * 100).toFixed(0)}% | Strength: ${(signal.strength * 100).toFixed(0)}%\nClick to view details`,
      icon: signal.direction === 'BUY' ? '📈' : '📉',
      tag: signal.symbol,
      requireInteraction: false,
      badge: '/favicon.ico'
    };

    try {
      const notification = new Notification(title, options);
      
      notification.onclick = () => {
        window.focus();
        notification.close();
        window.dispatchEvent(new CustomEvent('highlight-signal', { detail: { symbol: signal.symbol } }));
      };

      setTimeout(() => notification.close(), 8000);
    } catch (err) {
      console.warn('Failed to send notification:', err);
    }
  }

  /**
   * Send visual alert (browser toast/popup)
   */
  sendVisualAlert(signal) {
    const alertElement = document.createElement('div');
    const directionColor = signal.direction === 'BUY' ? '#22c55e' : '#f87171';
    const borderColor = signal.direction === 'BUY' ? 'rgba(34, 197, 94, 0.3)' : 'rgba(248, 113, 113, 0.3)';

    alertElement.innerHTML = `
      <div style="
        position: fixed;
        top: 20px;
        right: 20px;
        background: rgba(15, 23, 42, 0.95);
        border: 2px solid ${directionColor};
        border-radius: 12px;
        padding: 16px 20px;
        color: #e2e8f0;
        font-family: system-ui, -apple-system, sans-serif;
        z-index: 10000;
        max-width: 400px;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
        animation: slideIn 0.3s ease-out;
      ">
        <div style="
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 8px;
        ">
          <div style="
            font-size: 24px;
            font-weight: bold;
            color: ${directionColor};
          ">${signal.direction === 'BUY' ? '📈' : '📉'}</div>
          <div>
            <div style="
              font-weight: 700;
              font-size: 14px;
              color: ${directionColor};
            ">${signal.direction} ${signal.symbol}</div>
            <div style="
              font-size: 12px;
              color: #94a3b8;
              margin-top: 2px;
            ">${new Date().toLocaleTimeString()}</div>
          </div>
        </div>
        <div style="
          background: rgba(30, 41, 59, 0.6);
          border-radius: 8px;
          padding: 10px;
          margin-bottom: 8px;
          font-size: 12px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
        ">
          <div>
            <div style="color: #94a3b8; font-size: 10px; margin-bottom: 2px;">Confidence</div>
            <div style="color: #38bdf8; font-weight: 700;">${(signal.confidence * 100).toFixed(0)}%</div>
          </div>
          <div>
            <div style="color: #94a3b8; font-size: 10px; margin-bottom: 2px;">Strength</div>
            <div style="color: ${directionColor}; font-weight: 700;">${(signal.strength * 100).toFixed(0)}%</div>
          </div>
        </div>
        <div style="
          display: flex;
          justify-content: flex-end;
          gap: 8px;
        ">
          <button onclick="this.parentElement.parentElement.remove()" style="
            padding: 6px 12px;
            background: rgba(71, 85, 105, 0.3);
            border: 1px solid rgba(71, 85, 105, 0.5);
            border-radius: 6px;
            color: #94a3b8;
            cursor: pointer;
            font-size: 12px;
            font-weight: 600;
            transition: all 150ms ease;
          " onmouseover="this.style.background='rgba(71, 85, 105, 0.5)'" 
             onmouseout="this.style.background='rgba(71, 85, 105, 0.3)'">
            Dismiss
          </button>
        </div>
      </div>
      <style>
        @keyframes slideIn {
          from {
            transform: translateX(400px);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      </style>
    `;

    document.body.appendChild(alertElement);

    // Auto-remove after 8 seconds
    setTimeout(() => {
      alertElement.style.animation = 'slideOut 0.3s ease-in';
      setTimeout(() => alertElement.remove(), 300);
    }, 8000);
  }

  /**
   * Play alert sound
   */
  playAlertSound(direction) {
    try {
      // Create audio context
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      
      // Frequency based on direction (BUY=higher, SELL=lower)
      const frequency = direction === 'BUY' ? 800 : 600;
      const duration = 0.3; // 300ms
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;

      // Envelope: fast attack, decay
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + duration);
    } catch (err) {
      // Silently fail - audio context might not be available
      console.debug('Could not play alert sound:', err.message);
    }
  }

  /**
   * Get active alerts
   */
  getActiveAlerts() {
    return Array.from(this.activeAlerts.values()).sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Mark alert as read
   */
  markAsRead(alertId) {
    const alert = this.activeAlerts.get(alertId);
    if (alert) {
      alert.read = true;
    }
  }

  /**
   * Start automatic alert cleanup
   */
  startAutoCleanup() {
    if (this.alertCleanupInterval) return;
    this.alertCleanupInterval = setInterval(() => {
      this.clearOldAlerts(this.maxAlertAge);
    }, 300000);
  }

  /**
   * Stop automatic alert cleanup
   */
  stopAutoCleanup() {
    if (this.alertCleanupInterval) {
      clearInterval(this.alertCleanupInterval);
      this.alertCleanupInterval = null;
    }
  }

  /**
   * Clear old alerts
   */
  clearOldAlerts(maxAge = 3600000) {
    const now = Date.now();
    let cleaned = 0;
    for (const [id, alert] of this.activeAlerts.entries()) {
      if (now - alert.timestamp > maxAge) {
        this.activeAlerts.delete(id);
        cleaned++;
      }
    }
    if (cleaned > 0) {
      console.log(`🧹 [Alerts] Cleaned ${cleaned} old alerts`);
    }
  }

  /**
   * Set confidence threshold
   */
  setConfidenceThreshold(threshold) {
    this.confidenceThreshold = Math.max(0, Math.min(1, threshold));
    this.saveSettings();
    console.log(`📊 Confidence threshold set to ${(this.confidenceThreshold * 100).toFixed(0)}%`);
  }

  /**
   * Toggle alerts
   */
  setEnabled(enabled) {
    this.isEnabled = enabled;
    this.saveSettings();
    console.log(`📢 Alerts ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Toggle sound
   */
  setSoundAlerts(enabled) {
    this.soundAlerts = enabled;
    this.saveSettings();
    console.log(`🔊 Sound alerts ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Toggle direction alerts
   */
  setDirectionAlerts(direction, enabled) {
    this.directionAlerts[direction] = enabled;
    this.saveSettings();
    console.log(`📢 ${direction} alerts ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Save settings to localStorage
   */
  saveSettings() {
    try {
      localStorage.setItem('infinite-monitor-alerts-settings', JSON.stringify({
        isEnabled: this.isEnabled,
        confidenceThreshold: this.confidenceThreshold,
        directionAlerts: this.directionAlerts,
        soundAlerts: this.soundAlerts
      }));
    } catch (err) {
      console.warn('Failed to save alert settings:', err);
    }
  }

  /**
   * Load settings from localStorage
   */
  loadSettings() {
    try {
      const settings = localStorage.getItem('infinite-monitor-alerts-settings');
      if (settings) {
        const parsed = JSON.parse(settings);
        this.isEnabled = parsed.isEnabled ?? this.isEnabled;
        this.confidenceThreshold = parsed.confidenceThreshold ?? this.confidenceThreshold;
        this.directionAlerts = parsed.directionAlerts ?? this.directionAlerts;
        this.soundAlerts = parsed.soundAlerts ?? this.soundAlerts;
        console.log('✅ Alert settings loaded from localStorage');
      }
    } catch (err) {
      console.warn('Failed to load alert settings:', err);
    }
  }
}

// Singleton instance
let alertsInstance = null;

export function getRealTimeAlerts() {
  if (!alertsInstance) {
    alertsInstance = new InfiniteMonitorRealTimeAlerts();
  }
  return alertsInstance;
}