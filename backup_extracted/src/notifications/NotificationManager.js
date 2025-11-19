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
    this.settings = {
      enabled: true,
      soundEnabled: true,
      desktopEnabled: true,
      maxNotifications: 50,
      autoHideDelay: 5000,
      priorities: {
        [NOTIFICATION_PRIORITIES.LOW]: { color: '#00aaff', sound: false, desktop: false },
        [NOTIFICATION_PRIORITIES.MEDIUM]: { color: '#ffaa00', sound: true, desktop: false },
        [NOTIFICATION_PRIORITIES.HIGH]: { color: '#ff6600', sound: true, desktop: true },
        [NOTIFICATION_PRIORITIES.CRITICAL]: { color: '#ff0000', sound: true, desktop: true }
      }
    };
    this.soundContext = null;
    this.initializeAudio();
    this.requestNotificationPermission();
  }

  // Initialize Web Audio API for notification sounds
  initializeAudio() {
    try {
      this.soundContext = new (window.AudioContext || window.webkitAudioContext)();
    } catch (error) {
      console.warn('Web Audio API not supported:', error);
    }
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
      timestamp: new Date(),
      data,
      read: false,
      dismissed: false
    };

    this.notifications.unshift(notification);
    
    // Limit notifications
    if (this.notifications.length > this.settings.maxNotifications) {
      this.notifications = this.notifications.slice(0, this.settings.maxNotifications);
    }

    // Handle notification based on priority
    this.handleNotificationPriority(notification);
    
    // Notify subscribers
    this.notifySubscribers();
    
    return notification;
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
  }
}