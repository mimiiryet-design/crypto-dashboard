export class ServiceWorkerManager {
  static async register() {
    if (!('serviceWorker' in navigator)) {
      console.log('[ServiceWorkerManager] Service Workers not supported');
      return;
    }

    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/'
      });

      console.log('[ServiceWorkerManager] ✅ Service Worker registered:', registration);

      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            console.log('[ServiceWorkerManager] ⚡ New Service Worker available');
            this.notifyUpdate();
          }
        });
      });

      await this.setupBackgroundSync(registration);

      return registration;
    } catch (error) {
      console.error('[ServiceWorkerManager] ❌ Registration failed:', error);
    }
  }

  static async setupBackgroundSync(registration) {
    if (!('sync' in registration)) {
      console.log('[ServiceWorkerManager] Background Sync not supported');
      return;
    }

    try {
      await registration.sync.register('sync-bot-data');
      console.log('[ServiceWorkerManager] ✅ Background Sync registered for: sync-bot-data');
    } catch (error) {
      console.warn('[ServiceWorkerManager] Background Sync registration failed:', error);
    }
  }

  static notifyUpdate() {
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: 'SKIP_WAITING'
      });
    }
  }

  static handleBackgroundSyncMessage(event) {
    if (event.data && event.data.type === 'BACKGROUND_SYNC_COMPLETE') {
      console.log('[ServiceWorkerManager] Received background sync data:', event.data.data);
      window.dispatchEvent(new CustomEvent('backgroundSyncComplete', {
        detail: event.data.data
      }));
    }
  }

  static init() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', this.handleBackgroundSyncMessage);
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        console.log('[ServiceWorkerManager] Service Worker controller changed');
      });
    }
    return this.register();
  }
}
