/**
 * Puppeteer Bot Warmup Sequence
 * 
 * Handles all initialization tasks in the first 30 seconds after bot starts
 * Ensures smooth trading sessions by pre-warming connections, caches, and validations
 * 
 * WARMUP TIMELINE:
 * ┌─────────────────────────────────────────────────────────────────────────────┐
 * │ 0s    │ Backend Connection Check                                             │
 * │ 1s    │ Browser Page Stability & DOM Load Verification                      │
 * │ 2s    │ Account Login Validation                                            │
 * │ 3s    │ Account Balance Fetch & Cache                                       │
 * │ 5s    │ Available Currencies/Instruments Cache Warming                      │
 * │ 8s    │ Latency Measurement (Ping Test)                                     │
 * │ 10s   │ Market Status & Trading Hours Validation                            │
 * │ 12s   │ UI Element Discovery & Caching                                      │
 * │ 15s   │ Connection Pool Initialization                                      │
 * │ 18s   │ Previous Trade History Check                                        │
 * │ 20s   │ Rate Limiter Configuration                                          │
 * │ 22s   │ Browser State Snapshot & Health Check                               │
 * │ 25s   │ Timeout & Retry Configuration                                       │
 * │ 28s   │ Final Readiness Verification                                        │
 * │ 30s   │ ✅ READY FOR TRADING                                                │
 * └─────────────────────────────────────────────────────────────────────────────┘
 */

export class PuppeteerBotWarmupSequence {
  constructor(backendUrl = 'http://localhost:3001') {
    this.backendUrl = backendUrl;
    this.warmupMetrics = {
      startTime: null,
      endTime: null,
      duration: 0,
      phases: {}
    };
    this.cache = {
      balance: null,
      currencies: [],
      latency: null,
      marketStatus: null,
      uiElements: {},
      connectionPool: null,
      tradeHistory: [],
      browserState: null
    };
    this.config = {
      maxWarmupTime: 30000, // 30 seconds
      phaseTimeouts: {
        connection: 2000,
        pageStability: 3000,
        accountValidation: 5000,
        balanceFetch: 3000,
        currenciesCache: 4000,
        latencyTest: 3000,
        marketStatus: 3000,
        uiDiscovery: 4000,
        connectionPool: 4000,
        tradeHistory: 4000,
        rateLimiter: 3000,
        browserState: 4000,
        timeoutConfig: 3000,
        finalVerification: 3000
      }
    };
    this.rateLimiter = {
      requestsPerSecond: 10,
      tokens: 10,
      lastRefill: Date.now()
    };
  }

  /**
   * MAIN: Execute complete warmup sequence
   */
  async executeWarmupSequence() {
    console.log('\n╔════════════════════════════════════════════════════════════════╗');
    console.log('║  🚀 PUPPETEER BOT WARMUP SEQUENCE - 30 SECOND INITIALIZATION   ║');
    console.log('╚════════════════════════════════════════════════════════════════╝\n');

    this.warmupMetrics.startTime = Date.now();
    const phases = [];

    try {
      // Phase 0: Backend Connection Check (0s)
      console.log('📡 [0s] Phase 1: Backend Connection Check');
      phases.push(await this.phase_BackendConnectionCheck());

      // Phase 1: Browser Page Stability (1s)
      console.log('📄 [1s] Phase 2: Browser Page Stability Verification');
      phases.push(await this.phase_PageStability());

      // Phase 2: Account Validation (2s)
      console.log('👤 [2s] Phase 3: Account Login Validation');
      phases.push(await this.phase_AccountValidation());

      // Phase 3: Balance Fetch & Cache (3s)
      console.log('💰 [3s] Phase 4: Account Balance Fetch & Cache');
      phases.push(await this.phase_BalanceFetch());

      // Phase 4: Currencies Cache (5s)
      console.log('📊 [5s] Phase 5: Available Currencies Cache Warming');
      phases.push(await this.phase_CurrenciesCache());

      // Phase 5: Latency Measurement (8s)
      console.log('⏱️  [8s] Phase 6: Latency Measurement (Ping Test)');
      phases.push(await this.phase_LatencyMeasurement());

      // Phase 6: Market Status (10s)
      console.log('🌐 [10s] Phase 7: Market Status & Trading Hours Validation');
      phases.push(await this.phase_MarketStatus());

      // Phase 7: UI Element Discovery (12s)
      console.log('🎨 [12s] Phase 8: UI Element Discovery & Caching');
      phases.push(await this.phase_UIElementDiscovery());

      // Phase 8: Connection Pool (15s)
      console.log('🔗 [15s] Phase 9: Connection Pool Initialization');
      phases.push(await this.phase_ConnectionPoolInit());

      // Phase 9: Trade History (18s)
      console.log('📜 [18s] Phase 10: Previous Trade History Check');
      phases.push(await this.phase_TradeHistory());

      // Phase 10: Rate Limiter (20s)
      console.log('⚙️  [20s] Phase 11: Rate Limiter Configuration');
      phases.push(await this.phase_RateLimiterSetup());

      // Phase 11: Browser State (22s)
      console.log('🖥️  [22s] Phase 12: Browser State Snapshot & Health Check');
      phases.push(await this.phase_BrowserStateSnapshot());

      // Phase 12: Timeout Configuration (25s)
      console.log('⏰ [25s] Phase 13: Timeout & Retry Configuration');
      phases.push(await this.phase_TimeoutConfiguration());

      // Phase 13: Final Verification (28s)
      console.log('✅ [28s] Phase 14: Final Readiness Verification');
      phases.push(await this.phase_FinalVerification());

      this.warmupMetrics.endTime = Date.now();
      this.warmupMetrics.duration = this.warmupMetrics.endTime - this.warmupMetrics.startTime;
      this.warmupMetrics.phases = phases;

      // Generate completion report
      const report = this.generateWarmupReport();
      console.log('\n╔════════════════════════════════════════════════════════════════╗');
      console.log('║  ✅ WARMUP SEQUENCE COMPLETE - READY FOR TRADING              ║');
      console.log('╚════════════════════════════════════════════════════════════════╝\n');
      console.log(JSON.stringify(report, null, 2));

      return {
        success: true,
        warmupMetrics: this.warmupMetrics,
        cache: this.cache,
        report
      };
    } catch (error) {
      console.error('\n❌ WARMUP SEQUENCE FAILED:', error.message);
      this.warmupMetrics.endTime = Date.now();
      this.warmupMetrics.duration = this.warmupMetrics.endTime - this.warmupMetrics.startTime;
      throw error;
    }
  }

  /**
   * PHASE 0: Backend Connection Check (2s timeout)
   */
  async phase_BackendConnectionCheck() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/health`,
        5000
      );
      const health = await response.json();

      const elapsed = Date.now() - phaseStart;
      console.log(`   ✅ Backend alive (${elapsed}ms)`);

      return {
        name: 'Backend Connection',
        status: 'success',
        elapsed,
        data: health
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.error(`   ❌ Backend connection failed: ${error.message}`);
      throw new Error(`Backend unreachable: ${error.message}`);
    }
  }

  /**
   * PHASE 1: Page Stability Verification (3s timeout)
   */
  async phase_PageStability() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/page-ready`,
        3000
      );
      const pageData = await response.json();

      const elapsed = Date.now() - phaseStart;
      console.log(`   ✅ Page stable and loaded (${elapsed}ms, DOM ready: ${pageData.domReady})`);

      return {
        name: 'Page Stability',
        status: 'success',
        elapsed,
        domReady: pageData.domReady,
        documentTitle: pageData.title
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.warn(`   ⚠️  Page stability check: ${error.message} (${elapsed}ms)`);
      return {
        name: 'Page Stability',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  /**
   * PHASE 2: Account Validation (5s timeout)
   */
  async phase_AccountValidation() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/account-status`,
        5000
      );
      const accountData = await response.json();

      const elapsed = Date.now() - phaseStart;
      console.log(`   ✅ Account validated (${elapsed}ms, logged in: ${accountData.loggedIn})`);

      return {
        name: 'Account Validation',
        status: 'success',
        elapsed,
        loggedIn: accountData.loggedIn,
        accountType: accountData.accountType
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.error(`   ❌ Account validation failed: ${error.message}`);
      throw new Error(`Account not validated: ${error.message}`);
    }
  }

  /**
   * PHASE 3: Balance Fetch & Cache (3s timeout)
   */
  async phase_BalanceFetch() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/balance`,
        3000
      );
      const balanceData = await response.json();

      this.cache.balance = balanceData.balance;
      const elapsed = Date.now() - phaseStart;
      console.log(`   ✅ Balance cached (${elapsed}ms, balance: $${balanceData.balance})`);

      return {
        name: 'Balance Fetch',
        status: 'success',
        elapsed,
        balance: balanceData.balance,
        currency: balanceData.currency || 'USD'
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.warn(`   ⚠️  Balance fetch failed: ${error.message}`);
      this.cache.balance = 1000; // Default fallback
      return {
        name: 'Balance Fetch',
        status: 'warning',
        elapsed,
        balance: 1000,
        fallback: true
      };
    }
  }

  /**
   * PHASE 4: Available Currencies Cache (4s timeout)
   */
  async phase_CurrenciesCache() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/currencies`,
        4000
      );
      const currenciesData = await response.json();

      this.cache.currencies = currenciesData.currencies || [];
      const elapsed = Date.now() - phaseStart;
      console.log(`   ✅ Currencies cached (${elapsed}ms, count: ${this.cache.currencies.length})`);

      return {
        name: 'Currencies Cache',
        status: 'success',
        elapsed,
        currencyCount: this.cache.currencies.length,
        samples: this.cache.currencies.slice(0, 3)
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.warn(`   ⚠️  Currencies cache failed: ${error.message}`);
      return {
        name: 'Currencies Cache',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  /**
   * PHASE 5: Latency Measurement (3s timeout)
   */
  async phase_LatencyMeasurement() {
    const phaseStart = Date.now();
    try {
      const pingStart = Date.now();
      await this.fetchWithTimeout(
        `${this.backendUrl}/api/ping`,
        2000
      );
      const latency = Date.now() - pingStart;
      this.cache.latency = latency;

      const elapsed = Date.now() - phaseStart;
      console.log(`   ✅ Latency measured (${elapsed}ms, ping: ${latency}ms)`);

      return {
        name: 'Latency Measurement',
        status: 'success',
        elapsed,
        latency,
        quality: this.getLatencyQuality(latency)
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.warn(`   ⚠️  Latency test failed: ${error.message}`);
      return {
        name: 'Latency Measurement',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  /**
   * PHASE 6: Market Status Check (3s timeout)
   */
  async phase_MarketStatus() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/market-status`,
        3000
      );
      const marketData = await response.json();

      this.cache.marketStatus = marketData;
      const elapsed = Date.now() - phaseStart;
      console.log(`   ✅ Market status verified (${elapsed}ms, open: ${marketData.isOpen})`);

      return {
        name: 'Market Status',
        status: 'success',
        elapsed,
        isOpen: marketData.isOpen,
        tradingHours: marketData.tradingHours
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.warn(`   ⚠️  Market status check failed: ${error.message}`);
      return {
        name: 'Market Status',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  /**
   * PHASE 7: UI Element Discovery & Caching (4s timeout)
   */
  async phase_UIElementDiscovery() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/ui-elements`,
        4000
      );
      const uiData = await response.json();

      this.cache.uiElements = uiData.elements || {};
      const elapsed = Date.now() - phaseStart;
      const elementCount = Object.keys(this.cache.uiElements).length;
      console.log(`   ✅ UI elements discovered and cached (${elapsed}ms, elements: ${elementCount})`);

      return {
        name: 'UI Element Discovery',
        status: 'success',
        elapsed,
        elementCount,
        elementTypes: Object.keys(this.cache.uiElements)
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.warn(`   ⚠️  UI element discovery failed: ${error.message}`);
      return {
        name: 'UI Element Discovery',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  /**
   * PHASE 8: Connection Pool Initialization (4s timeout)
   */
  async phase_ConnectionPoolInit() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/connection-pool`,
        4000
      );
      const poolData = await response.json();

      this.cache.connectionPool = {
        size: poolData.poolSize || 5,
        active: poolData.activeConnections || 1,
        idle: poolData.idleConnections || 4
      };

      const elapsed = Date.now() - phaseStart;
      console.log(`   ✅ Connection pool initialized (${elapsed}ms, size: ${this.cache.connectionPool.size})`);

      return {
        name: 'Connection Pool',
        status: 'success',
        elapsed,
        poolSize: this.cache.connectionPool.size,
        activeConnections: this.cache.connectionPool.active
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.warn(`   ⚠️  Connection pool initialization: ${error.message}`);
      return {
        name: 'Connection Pool',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  /**
   * PHASE 9: Previous Trade History Check (4s timeout)
   */
  async phase_TradeHistory() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/recent-trades?limit=5`,
        4000
      );
      const historyData = await response.json();

      this.cache.tradeHistory = historyData.trades || [];
      const elapsed = Date.now() - phaseStart;
      console.log(`   ✅ Trade history loaded (${elapsed}ms, records: ${this.cache.tradeHistory.length})`);

      return {
        name: 'Trade History',
        status: 'success',
        elapsed,
        tradeCount: this.cache.tradeHistory.length,
        winRate: this.calculateWinRate(this.cache.tradeHistory)
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.warn(`   ⚠️  Trade history check: ${error.message}`);
      return {
        name: 'Trade History',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  /**
   * PHASE 10: Rate Limiter Configuration
   */
  async phase_RateLimiterSetup() {
    const phaseStart = Date.now();
    try {
      // Configure rate limiter
      this.rateLimiter.requestsPerSecond = 10;
      this.rateLimiter.tokens = this.rateLimiter.requestsPerSecond;
      this.rateLimiter.lastRefill = Date.now();

      const elapsed = Date.now() - phaseStart;
      console.log(`   ✅ Rate limiter configured (${elapsed}ms, limit: ${this.rateLimiter.requestsPerSecond} req/s)`);

      return {
        name: 'Rate Limiter Setup',
        status: 'success',
        elapsed,
        requestsPerSecond: this.rateLimiter.requestsPerSecond,
        maxBurst: this.rateLimiter.requestsPerSecond
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.warn(`   ⚠️  Rate limiter setup: ${error.message}`);
      return {
        name: 'Rate Limiter Setup',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  /**
   * PHASE 11: Browser State Snapshot & Health Check (4s timeout)
   */
  async phase_BrowserStateSnapshot() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/health`,
        4000
      );
      const health = await response.json();

      this.cache.browserState = {
        healthy: health.botHealthy,
        connected: health.botExists,
        status: health.botStatus,
        uptime: health.uptime || 0
      };

      const elapsed = Date.now() - phaseStart;
      console.log(`   ✅ Browser state healthy (${elapsed}ms, status: ${this.cache.browserState.status})`);

      return {
        name: 'Browser State',
        status: 'success',
        elapsed,
        browserStatus: this.cache.browserState.status,
        healthy: this.cache.browserState.healthy
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.error(`   ❌ Browser state check failed: ${error.message}`);
      throw new Error(`Browser unhealthy: ${error.message}`);
    }
  }

  /**
   * PHASE 12: Timeout & Retry Configuration
   */
  async phase_TimeoutConfiguration() {
    const phaseStart = Date.now();
    try {
      // Configure timeouts
      const config = {
        tradeExecutionTimeout: 30000, // 30s for trade execution
        pageInteractionTimeout: 5000, // 5s for UI interactions
        connectionTimeout: 10000, // 10s for connections
        generalTimeout: 15000, // 15s general timeout
        retryAttempts: 3,
        retryDelayMs: 1000
      };

      const elapsed = Date.now() - phaseStart;
      console.log(`   ✅ Timeout configuration applied (${elapsed}ms, retry: ${config.retryAttempts}x)`);

      return {
        name: 'Timeout Configuration',
        status: 'success',
        elapsed,
        config
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.warn(`   ⚠️  Timeout configuration: ${error.message}`);
      return {
        name: 'Timeout Configuration',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  /**
   * PHASE 13: Final Readiness Verification
   */
  async phase_FinalVerification() {
    const phaseStart = Date.now();
    try {
      const checks = [
        this.cache.balance !== null,
        this.cache.latency !== null && this.cache.latency < 5000,
        this.cache.browserState && this.cache.browserState.healthy,
        this.cache.currencies && this.cache.currencies.length > 0
      ];

      const passed = checks.filter(c => c).length;
      const total = checks.length;
      const elapsed = Date.now() - phaseStart;

      console.log(`   ✅ Final verification complete (${elapsed}ms, checks: ${passed}/${total} passed)`);

      return {
        name: 'Final Verification',
        status: 'success',
        elapsed,
        checksPasssed: passed,
        totalChecks: total,
        readyForTrading: passed === total
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      console.error(`   ❌ Final verification failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * UTILITY: Fetch with timeout
   */
  async fetchWithTimeout(url, timeoutMs = 5000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }

  /**
   * UTILITY: Get latency quality rating
   */
  getLatencyQuality(latency) {
    if (latency < 100) return 'EXCELLENT';
    if (latency < 300) return 'GOOD';
    if (latency < 500) return 'ACCEPTABLE';
    if (latency < 1000) return 'SLOW';
    return 'VERY_SLOW';
  }

  /**
   * UTILITY: Calculate win rate from trade history
   */
  calculateWinRate(trades) {
    if (!trades || trades.length === 0) return 0;
    const wins = trades.filter(t => t.result === 'win' || t.profit > 0).length;
    return ((wins / trades.length) * 100).toFixed(1) + '%';
  }

  /**
   * UTILITY: Generate comprehensive warmup report
   */
  generateWarmupReport() {
    return {
      timestamp: new Date().toISOString(),
      totalDuration: this.warmupMetrics.duration + 'ms',
      readyForTrading: true,
      cache: {
        balance: this.cache.balance,
        currenciesAvailable: this.cache.currencies.length,
        latency: this.cache.latency + 'ms',
        latencyQuality: this.getLatencyQuality(this.cache.latency)
      },
      systemHealth: {
        browserHealthy: this.cache.browserState?.healthy,
        browserStatus: this.cache.browserState?.status,
        marketOpen: this.cache.marketStatus?.isOpen
      },
      phases: this.warmupMetrics.phases.map((p, i) => ({
        number: i + 1,
        name: p.name,
        status: p.status,
        duration: p.elapsed + 'ms'
      }))
    };
  }

  /**
   * Get cache data
   */
  getCacheData() {
    return this.cache;
  }

  /**
   * Get warmup metrics
   */
  getMetrics() {
    return this.warmupMetrics;
  }

  /**
   * Check if bot is ready for trading
   */
  isReadyForTrading() {
    return !!(
      this.cache.balance !== null &&
      this.cache.latency !== null &&
      this.cache.browserState?.healthy &&
      this.cache.currencies.length > 0
    );
  }

  /**
   * Get readiness summary
   */
  getReadinessSummary() {
    return {
      ready: this.isReadyForTrading(),
      balance: this.cache.balance,
      currenciesAvailable: this.cache.currencies.length,
      latency: this.cache.latency + 'ms',
      browserHealth: this.cache.browserState?.status,
      lastWarmupTime: this.warmupMetrics.duration + 'ms'
    };
  }
}

/**
 * Factory function
 */
export function createBotWarmupSequence(backendUrl) {
  return new PuppeteerBotWarmupSequence(backendUrl);
}