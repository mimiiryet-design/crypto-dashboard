// Notification Types and Priorities
export const NOTIFICATION_TYPES = {
  PRICE_ALERT: 'price_alert',
  VOLUME_SPIKE: 'volume_spike',
  TECHNICAL_SIGNAL: 'technical_signal',
  AI_PREDICTION: 'ai_prediction',
  PATTERN_DETECTED: 'pattern_detected',
  RISK_WARNING: 'risk_warning',
  NEWS_ALERT: 'news_alert',
  SYSTEM_STATUS: 'system_status'
};

export const NOTIFICATION_PRIORITIES = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical'
};

// Real-Time Notification Manager
export class NotificationManager {
  constructor() {
    this.notifications = [];
    this.subscribers = [];
    this.storageKey = 'crypto-dashboard-notifications';
    this.settingsStorageKey = 'crypto-dashboard-notification-settings';
    this.maxStoredNotifications = 500;
    this.settings = {
      enabled: true,
      soundEnabled: false,
      desktopEnabled: true,
      maxNotifications: 50,
      autoHideDelay: 5000,
      persistenceEnabled: true,
      priorities: {
        [NOTIFICATION_PRIORITIES.LOW]: { color: '#00aaff', sound: false, desktop: false },
        [NOTIFICATION_PRIORITIES.MEDIUM]: { color: '#ffaa00', sound: false, desktop: false },
        [NOTIFICATION_PRIORITIES.HIGH]: { color: '#ff6600', sound: false, desktop: true },
        [NOTIFICATION_PRIORITIES.CRITICAL]: { color: '#ff0000', sound: true, desktop: true }
      }
    };
    this.soundContext = null;
    this.audioInitialized = false;
    this.initializeAudioOnInteraction();
    this.requestNotificationPermission();
    this.loadSettings();
    this.loadNotifications();
  }

  // Initialize Web Audio API after user interaction (required by browser autoplay policy)
  initializeAudioOnInteraction() {
    const initAudio = () => {
      if (!this.audioInitialized) {
        try {
          const AudioContext = window.AudioContext || window.webkitAudioContext;
          if (AudioContext) {
            this.soundContext = new AudioContext();
            if (this.soundContext.state === 'suspended') {
              this.soundContext.resume();
            }
            this.audioInitialized = true;
          }
        } catch (error) {
          console.warn('Web Audio API not supported:', error);
        }
      }
      document.removeEventListener('click', initAudio);
      document.removeEventListener('touchstart', initAudio);
    };

    document.addEventListener('click', initAudio, { once: true });
    document.addEventListener('touchstart', initAudio, { once: true });
  }

  // Request desktop notification permission
  async requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  }

  // Generate notification sound
  playNotificationSound(frequency = 800, duration = 200) {
    if (!this.settings.soundEnabled || !this.soundContext) return;

    try {
      if (this.soundContext.state === 'suspended') {
        this.soundContext.resume();
      }
      
      const oscillator = this.soundContext.createOscillator();
      const gainNode = this.soundContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(this.soundContext.destination);
      
      oscillator.frequency.setValueAtTime(frequency, this.soundContext.currentTime);
      oscillator.type = 'sine';
      
      gainNode.gain.setValueAtTime(0.1, this.soundContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, this.soundContext.currentTime + duration / 1000);
      
      oscillator.start(this.soundContext.currentTime);
      oscillator.stop(this.soundContext.currentTime + duration / 1000);
    } catch (error) {
      console.warn('Error playing notification sound:', error);
    }
  }

  // Create and dispatch notification
  createNotification(type, title, message, priority = NOTIFICATION_PRIORITIES.MEDIUM, data = {}) {
    if (!this.settings.enabled) return null;

    const notification = {
      id: Date.now() + Math.random(),
      type,
      title,
      message,
      priority,
      timestamp: new Date().toISOString(),
      data,
      read: false,
      dismissed: false
    };

    this.notifications.unshift(notification);
    
    // Limit notifications
    if (this.notifications.length > this.settings.maxNotifications) {
      this.notifications = this.notifications.slice(0, this.settings.maxNotifications);
    }

    // Save to localStorage
    if (this.settings.persistenceEnabled) {
      this.saveNotifications();
    }

    // Handle notification based on priority
    this.handleNotificationPriority(notification);
    
    // Notify subscribers
    this.notifySubscribers();
    
    return notification;
  }

  // Schedule a notification in the future
  scheduleNotification({ type, title, message, priority = NOTIFICATION_PRIORITIES.MEDIUM, data = {}, delayMs = 0 }) {
    if (!Number.isFinite(delayMs) || delayMs <= 0) {
      return this.createNotification(type, title, message, priority, data);
    }

    const timeoutId = setTimeout(() => {
      this.createNotification(type, title, message, priority, data);
    }, delayMs);

    return () => clearTimeout(timeoutId);
  }

  // Handle notification based on priority settings
  handleNotificationPriority(notification) {
    const prioritySettings = this.settings.priorities[notification.priority];
    
    // Play sound
    if (prioritySettings.sound) {
      const frequency = {
        [NOTIFICATION_PRIORITIES.MEDIUM]: 600,
        [NOTIFICATION_PRIORITIES.HIGH]: 800,
        [NOTIFICATION_PRIORITIES.CRITICAL]: 1000
      }[notification.priority] || 600;
      
      this.playNotificationSound(frequency);
    }
    
    // Show desktop notification
    if (prioritySettings.desktop && 'Notification' in window && Notification.permission === 'granted') {
      const desktopNotification = new Notification(notification.title, {
        body: notification.message,
        icon: '/favicon.ico',
        tag: notification.type,
        requireInteraction: notification.priority === NOTIFICATION_PRIORITIES.CRITICAL
      });
      
      desktopNotification.onclick = () => {
        window.focus();
        this.markAsRead(notification.id);
        desktopNotification.close();
      };
      
      // Auto-close after delay
      if (notification.priority !== NOTIFICATION_PRIORITIES.CRITICAL) {
        setTimeout(() => desktopNotification.close(), this.settings.autoHideDelay);
      }
    }
  }

  // Subscribe to notification updates
  subscribe(callback) {
    this.subscribers.push(callback);
    return () => {
      this.subscribers = this.subscribers.filter(sub => sub !== callback);
    };
  }

  // Notify all subscribers
  notifySubscribers() {
    this.subscribers.forEach(callback => {
      try {
        callback(this.notifications);
      } catch (error) {
        console.error('Error notifying subscriber:', error);
      }
    });
  }

  // Mark notification as read
  markAsRead(id) {
    const notification = this.notifications.find(n => n.id === id);
    if (notification) {
      notification.read = true;
      this.notifySubscribers();
    }
  }

  // Dismiss notification
  dismiss(id) {
    const notification = this.notifications.find(n => n.id === id);
    if (notification) {
      notification.dismissed = true;
      this.notifySubscribers();
    }
  }

  // Clear all notifications
  clearAll() {
    this.notifications = [];
    this.notifySubscribers();
  }

  // Get unread count
  getUnreadCount() {
    return this.notifications.filter(n => !n.read && !n.dismissed).length;
  }

  // Get notifications by priority
  getByPriority(priority) {
    return this.notifications.filter(n => n.priority === priority && !n.dismissed);
  }

  // Update settings
  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    this.saveSettings();
  }

  // Save notifications to localStorage
  saveNotifications() {
    try {
      const toStore = this.notifications.slice(0, this.maxStoredNotifications);
      localStorage.setItem(this.storageKey, JSON.stringify(toStore));
    } catch (err) {
      console.warn('Failed to save notifications to localStorage:', err);
    }
  }

  // Load notifications from localStorage
  loadNotifications() {
    try {
      const stored = localStorage.getItem(this.storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        this.notifications = Array.isArray(parsed) ? parsed : [];
        console.log(`✅ Loaded ${this.notifications.length} notifications from localStorage`);
      }
    } catch (err) {
      console.warn('Failed to load notifications from localStorage:', err);
      this.notifications = [];
    }
  }

  // Save settings to localStorage
  saveSettings() {
    try {
      localStorage.setItem(this.settingsStorageKey, JSON.stringify(this.settings));
    } catch (err) {
      console.warn('Failed to save notification settings to localStorage:', err);
    }
  }

  // Load settings from localStorage
  loadSettings() {
    try {
      const stored = localStorage.getItem(this.settingsStorageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        this.settings = { ...this.settings, ...parsed };
        console.log('✅ Loaded notification settings from localStorage');
      }
    } catch (err) {
      console.warn('Failed to load notification settings from localStorage:', err);
    }
  }

  // Clear all notifications and history
  clearHistory() {
    this.notifications = [];
    try {
      localStorage.removeItem(this.storageKey);
      this.notifySubscribers();
      console.log('✅ Notification history cleared');
    } catch (err) {
      console.warn('Failed to clear notification history:', err);
    }
  }

  // Export notifications as JSON
  exportNotifications() {
    try {
      const exportData = {
        exportDate: new Date().toISOString(),
        count: this.notifications.length,
        notifications: this.notifications
      };
      
      const dataStr = JSON.stringify(exportData, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `notifications-export-${Date.now()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      console.log(`✅ Exported ${this.notifications.length} notifications`);
      return exportData;
    } catch (err) {
      console.warn('Failed to export notifications:', err);
      return null;
    }
  }

  // Get storage stats
  getStorageStats() {
    return {
      totalNotifications: this.notifications.length,
      maxStored: this.maxStoredNotifications,
      unreadCount: this.getUnreadCount(),
      storageKey: this.storageKey,
      settingsKey: this.settingsStorageKey
    };
  }
}