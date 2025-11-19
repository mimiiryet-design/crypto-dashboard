/**
 * Shared Puppeteer Bot Instance
 * Ensures only ONE Puppeteer bot window is created app-wide
 * All components use this single instance
 * 
 * Features:
 * - Singleton pattern for single bot instance
 * - Event listener system for bot state changes
 * - Automatic cleanup on app unload
 * - Recovery callbacks
 */

import { PuppeteerBotClient, BOT_STATES, setupCleanup } from './PuppeteerBotClient.js';

class SharedPuppeteerBotManager {
  constructor() {
    this.bot = null;
    this.initPromise = null;
    this.listeners = new Set();
    this.cleanupHandlers = new Set();
    this.isCleaningUp = false;
    
    // Setup page lifecycle cleanup
    this._setupLifecycleCleanup();
  }

  /**
   * Setup automatic cleanup on page unload/visibility change
   */
  _setupLifecycleCleanup() {
    if (typeof window === 'undefined') {
      return;
    }

    // Page unload
    const unloadHandler = async () => {
      if (!this.isCleaningUp && this.bot) {
        console.log('[SharedPuppeteerBotManager] 🧹 Page unload detected');
        await this.close();
      }
    };

    // Page visibility change
    const visibilityHandler = () => {
      if (document.hidden && this.bot?.isConnected) {
        console.warn('[SharedPuppeteerBotManager] ⚠️ Page hidden - bot connection may be stalled');
      } else if (!document.hidden && this.bot?.isOperational?.()) {
        console.log('[SharedPuppeteerBotManager] ✅ Page visible - bot ready');
      }
    };

    window.addEventListener('beforeunload', unloadHandler);
    window.addEventListener('unload', unloadHandler);
    document.addEventListener('visibilitychange', visibilityHandler);

    // Store handlers for potential cleanup
    this.cleanupHandlers.add(() => {
      window.removeEventListener('beforeunload', unloadHandler);
      window.removeEventListener('unload', unloadHandler);
      document.removeEventListener('visibilitychange', visibilityHandler);
    });
  }

  /**
   * Get or create the shared bot instance with configurable options
   */
  getInstance(options = {}) {
    if (!this.bot) {
      console.log('[SharedPuppeteerBotManager] Creating new bot instance...');
      this.bot = new PuppeteerBotClient('http://localhost:3001', options);
      
      // Setup recovery callbacks
      this.bot.onRecoverySuccess(() => {
        this.notifyListeners({ type: 'recovery_success', state: this.bot.state });
      });

      this.bot.onRecoveryFailed((error) => {
        this.notifyListeners({ 
          type: 'recovery_failed', 
          state: this.bot.state,
          error: error.message 
        });
      });
    }
    return this.bot;
  }

  /**
   * Initialize the bot (idempotent - only initializes once)
   */
  async initialize(options = {}) {
    if (this.initPromise) {
      console.log('[SharedPuppeteerBotManager] Init already in progress, returning existing promise');
      return this.initPromise;
    }

    this.initPromise = (async () => {
      try {
        const client = this.getInstance(options);
        console.log('[SharedPuppeteerBotManager] 🚀 Initializing single bot instance...');
        console.log(`[SharedPuppeteerBotManager] State: ${client.getState()}`);
        
        const result = await client.initialize();
        
        console.log('✅ [SharedPuppeteerBotManager] Bot initialized successfully');
        console.log(`[SharedPuppeteerBotManager] New state: ${client.getState()}`);
        this.notifyListeners({ 
          type: 'initialized', 
          state: client.getState(),
          fallback: result.fallback
        });
        return true;
      } catch (error) {
        console.error('❌ [SharedPuppeteerBotManager] Initialization failed:', error.message);
        this.initPromise = null; // Reset promise on error to allow retry
        this.notifyListeners({ 
          type: 'initialization_error', 
          error: error.message 
        });
        throw error;
      }
    })();

    return this.initPromise;
  }

  /**
   * Check if bot is initialized and operational
   * Returns state info for detailed checks
   */
  getStatus() {
    if (!this.bot) {
      return {
        initialized: false,
        operational: false,
        state: BOT_STATES.DISCONNECTED,
        message: 'Bot not created yet'
      };
    }

    return {
      initialized: this.bot.isConnected,
      operational: this.bot.isOperational(),
      state: this.bot.getState(),
      inFallback: this.bot.inFallback,
      message: this.bot.inFallback ? 'Using fallback mode' : this.bot.getState()
    };
  }

  /**
   * Check if bot is initialized (legacy compatibility)
   */
  isInitialized() {
    const status = this.getStatus();
    console.log(`[SharedPuppeteerBotManager.isInitialized()] State: ${status.state}, Operational: ${status.operational}`);
    return status.operational;
  }

  /**
   * Close the bot and cleanup resources
   */
  async close() {
    if (this.isCleaningUp) {
      console.warn('[SharedPuppeteerBotManager] Already cleaning up');
      return;
    }

    this.isCleaningUp = true;
    
    if (this.bot) {
      try {
        console.log('[SharedPuppeteerBotManager] 🛑 Closing bot and cleaning up...');
        await this.bot.close();
        this.notifyListeners({ type: 'closed', state: BOT_STATES.DISCONNECTED });
      } catch (error) {
        console.error('[SharedPuppeteerBotManager] Error closing bot:', error.message);
        this.notifyListeners({ type: 'close_error', error: error.message });
      } finally {
        this.bot = null;
        this.initPromise = null;
        this.isCleaningUp = false;
      }
    }

    // Cleanup event listeners
    this.cleanupHandlers.forEach(handler => {
      try {
        handler();
      } catch (error) {
        console.error('[SharedPuppeteerBotManager] Error in cleanup handler:', error);
      }
    });
  }

  /**
   * Register callback for recovery success
   */
  onRecoverySuccess(callback) {
    const client = this.getInstance();
    client.onRecoverySuccess(() => {
      console.log('[SharedPuppeteerBotManager] 🔔 Recovery success event');
      callback();
    });
  }

  /**
   * Register callback for recovery failure
   */
  onRecoveryFailed(callback) {
    const client = this.getInstance();
    client.onRecoveryFailed((error) => {
      console.log('[SharedPuppeteerBotManager] 🔴 Recovery failed event');
      callback(error);
    });
  }

  /**
   * Get diagnostic information
   */
  getDiagnostics() {
    if (!this.bot) {
      return { status: 'No bot instance' };
    }
    return this.bot.getDiagnostics();
  }

  /**
   * Add event listener
   */
  addListener(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  /**
   * Notify all listeners of bot events
   */
  notifyListeners(event) {
    this.listeners.forEach(listener => {
      try {
        listener(event);
      } catch (error) {
        console.error('[SharedPuppeteerBotManager] Listener error:', error.message);
      }
    });
  }
}

// Create single global instance
const sharedBotManager = new SharedPuppeteerBotManager();

// Export bot states for use throughout the app
export { BOT_STATES };
export default sharedBotManager;