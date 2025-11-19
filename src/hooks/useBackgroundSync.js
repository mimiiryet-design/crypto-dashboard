import { useEffect, useCallback } from 'react';

export const useBackgroundSync = (onSyncComplete) => {
  const handleSyncComplete = useCallback((event) => {
    console.log('[useBackgroundSync] Sync completed with data:', event.detail);
    if (onSyncComplete) {
      onSyncComplete(event.detail);
    }
  }, [onSyncComplete]);

  useEffect(() => {
    window.addEventListener('backgroundSyncComplete', handleSyncComplete);
    
    return () => {
      window.removeEventListener('backgroundSyncComplete', handleSyncComplete);
    };
  }, [handleSyncComplete]);

  const requestSync = useCallback(async (tag = 'sync-bot-data') => {
    if (!('serviceWorker' in navigator) || !('sync' in navigator.serviceWorker.registration)) {
      console.warn('[useBackgroundSync] Background Sync not supported');
      return false;
    }

    try {
      await navigator.serviceWorker.ready;
      const registration = await navigator.serviceWorker.getRegistration();
      
      if (registration) {
        await registration.sync.register(tag);
        console.log('[useBackgroundSync] ✅ Sync requested:', tag);
        return true;
      }
    } catch (error) {
      console.error('[useBackgroundSync] Error requesting sync:', error);
      return false;
    }
  }, []);

  return { requestSync };
};
