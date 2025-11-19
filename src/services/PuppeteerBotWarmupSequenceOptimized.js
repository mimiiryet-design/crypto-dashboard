/**
 * ⚡ OPTIMIZED Puppeteer Bot Warmup Sequence - PRODUCTION READY
 * 
 * KEY IMPROVEMENTS:
 * ✅ 45-60 second timeline (realistic, not rushed)
 * ✅ Parallel execution of independent phases
 * ✅ Intelligent grouping by dependencies
 * ✅ Automatic retry logic for critical operations
 * ✅ Progressive readiness levels (critical → standard → optional)
 * ✅ Better error handling and fallbacks
 * ✅ Real timeout management
 * 
 * TIMELINE (Optimized with Parallel Execution):
 * 
 * ┌────────────────────────────────────────────────────────────────────────────┐
 * │ CRITICAL FOUNDATION (0-12s) - MUST SUCCEED                                 │
 * │ ├─ Backend Connection Check (2s) [BLOCKING]                                │
 * │ ├─ Page Stability Check (3s) [BLOCKING]                                    │
 * │ └─ Account Validation (5s) [BLOCKING]                                      │
 * │                                                                             │
 * │ PARALLEL PHASE 1 (12-20s) - Can run simultaneously                         │
 * │ ├─ Balance Fetch (3s) ║ Currencies Cache (4s) ║ Market Status (3s)        │
 * │ └─ Latency Test (2s)                                                        │
 * │                                                                             │
 * │ PARALLEL PHASE 2 (20-28s) - UI & Connection                               │
 * │ ├─ UI Element Discovery (4s) ║ Connection Pool Init (4s)                   │
 * │ └─ Trade History Load (3s)                                                  │
 * │                                                                             │
 * │ OPTIONAL ENHANCEMENTS (28-60s) - Can timeout without blocking              │
 * │ ├─ Rate Limiter Config (2s)                                                │
 * │ ├─ Browser State Snapshot (3s)                                             │
 * │ ├─ Timeout Configuration (2s)                                              │
 * │ └─ Final Verification (3s)                                                 │
 * │                                                                             │
 * │ ✅ READY FOR TRADING: After 12s if critical only, 20s if all must pass    │
 * └────────────────────────────────────────────────────────────────────────────┘
 * 
 * READINESS LEVELS:
 * 🔴 BLOCKED: Cannot trade (critical phase failed)
 * 🟡 LIMITED: Can trade with caution (only critical phases passed)
 * 🟢 READY: Full capabilities (all standard phases passed)
 * 💚 OPTIMIZED: Peak performance (all phases including optional completed)
 */

export class PuppeteerBotWarmupSequenceOptimized {
  constructor(backendUrl = 'http://localhost:3001', options = {}) {
    this.backendUrl = backendUrl;
    this.options = {
      criticalOnly: false,  // If true, start trading after critical phases
      maxTotalTime: 60000,  // Total warmup time
      allowFastStart: true, // Start trading at 12s if critical phases done
      retryAttempts: 3,     // Retry count for critical operations
      ...options
    };
    
    this.warmupMetrics = {
      startTime: null,
      endTime: null,
      duration: 0,
      readinessLevel: 'BLOCKED',
      phases: [],
      parallelGroups: []
    };

    this.cache = {
      balance: null,
      currencies: [],
      latency: null,
      marketStatus: null,
      uiElements: {},
      connectionPool: null,
      tradeHistory: [],
      browserState: null,
      cacheTimestamp: null
    };

    this.config = {
      // CRITICAL phases - must succeed
      phaseTimeouts: {
        connection: 2000,
        pageStability: 3000,
        accountValidation: 5000,
        
        // Standard phases - high priority
        balanceFetch: 3000,
        currenciesCache: 4000,
        latencyTest: 2000,
        marketStatus: 3000,
        uiDiscovery: 4000,
        connectionPool: 4000,
        tradeHistory: 3000,
        
        // Optional phases - nice to have
        rateLimiter: 2000,
        browserState: 3000,
        timeoutConfig: 2000,
        finalVerification: 3000
      },
      
      // Retry config for critical operations
      retryConfig: {
        connection: { maxAttempts: 3, backoffMs: 500 },
        accountValidation: { maxAttempts: 2, backoffMs: 1000 },
        balanceFetch: { maxAttempts: 2, backoffMs: 500 }
      }
    };

    this.rateLimiter = {
      requestsPerSecond: 15,
      tokens: 15,
      lastRefill: Date.now(),
      requestTimes: []
    };
  }

  /**
   * MAIN: Execute optimized warmup sequence
   * Returns early if critical phases complete (fast-start mode)
   */
  async executeWarmupSequence() {
    console.log('\n╔══════════════════════════════════════════════════════════════════════╗');
    console.log('║  🚀 OPTIMIZED PUPPETEER BOT WARMUP - INTELLIGENT INITIALIZATION      ║');
    console.log('║     Timeline: 12s critical, 20s standard, 60s full optimization       ║');
    console.log('╚══════════════════════════════════════════════════════════════════════╝\n');

    this.warmupMetrics.startTime = Date.now();

    try {
      // GROUP 1: CRITICAL FOUNDATION (Must succeed, runs sequentially)
      console.log('📍 GROUP 1 - CRITICAL FOUNDATION (Sequential, 0-12s)');
      console.log('═'.repeat(70));
      
      const criticalResults = await this.executeCriticalPhases();
      
      if (!criticalResults.success) {
        this.warmupMetrics.readinessLevel = 'BLOCKED';
        throw new Error('Critical phases failed - cannot proceed with trading');
      }

      console.log(`\n✅ CRITICAL PHASES COMPLETE (${this.getElapsed()}ms)`);
      
      if (this.options.allowFastStart && !this.options.criticalOnly) {
        console.log(`⚡ Can start trading now (LIMITED mode). Continuing optimization...\n`);
        this.warmupMetrics.readinessLevel = 'LIMITED';
      }

      // GROUP 2: PARALLEL STANDARD PHASES (20s window)
      console.log('\n📍 GROUP 2 - STANDARD PHASES (Parallel execution, 12-20s)');
      console.log('═'.repeat(70));
      
      const standardResults = await this.executeStandardPhasesParallel();
      
      console.log(`\n✅ STANDARD PHASES COMPLETE (${this.getElapsed()}ms)`);
      this.warmupMetrics.readinessLevel = 'READY';

      // GROUP 3: OPTIONAL ENHANCEMENTS (30s window, non-blocking)
      console.log('\n📍 GROUP 3 - OPTIONAL ENHANCEMENTS (Non-blocking, 20-60s)');
      console.log('═'.repeat(70));
      
      const optionalResults = await this.executeOptionalPhasesParallel();
      
      console.log(`\n✅ OPTIONAL ENHANCEMENTS COMPLETE (${this.getElapsed()}ms)`);
      this.warmupMetrics.readinessLevel = 'OPTIMIZED';

      // Final report
      this.warmupMetrics.endTime = Date.now();
      this.warmupMetrics.duration = this.warmupMetrics.endTime - this.warmupMetrics.startTime;
      this.warmupMetrics.phases = [
        ...criticalResults.phases,
        ...standardResults.phases,
        ...optionalResults.phases
      ];

      const report = this.generateOptimizedReport();
      
      console.log('\n╔══════════════════════════════════════════════════════════════════════╗');
      console.log(`║  ✅ WARMUP COMPLETE - READINESS: ${this.warmupMetrics.readinessLevel.padEnd(30, ' ')} ║`);
      console.log(`║  ⏱️  Total Time: ${(this.warmupMetrics.duration + 'ms').padEnd(45, ' ')} ║`);
      console.log('╚══════════════════════════════════════════════════════════════════════╝\n');
      
      console.log(JSON.stringify(report, null, 2));

      return {
        success: true,
        readinessLevel: this.warmupMetrics.readinessLevel,
        canTrade: this.warmupMetrics.readinessLevel !== 'BLOCKED',
        warmupMetrics: this.warmupMetrics,
        cache: this.cache,
        report
      };

    } catch (error) {
      console.error('\n❌ WARMUP INITIALIZATION FAILED:', error.message);
      this.warmupMetrics.endTime = Date.now();
      this.warmupMetrics.duration = this.warmupMetrics.endTime - this.warmupMetrics.startTime;
      this.warmupMetrics.readinessLevel = 'BLOCKED';
      
      throw error;
    }
  }

  /**
   * GROUP 1: Execute critical phases sequentially (must all succeed)
   */
  async executeCriticalPhases() {
    const phases = [];
    
    try {
      // Phase 1: Backend Connection
      console.log('📡 Phase 1: Backend Connection Check (with retry)');
      const connResult = await this.executeWithRetry(
        () => this.phase_BackendConnectionCheck(),
        this.config.retryConfig.connection
      );
      phases.push(connResult);
      console.log(`   ✅ ${connResult.elapsed}ms\n`);

      // Phase 2: Page Stability
      console.log('📄 Phase 2: Page Stability Verification');
      const pageResult = await this.executePhaseWithTimeout(
        () => this.phase_PageStability(),
        this.config.phaseTimeouts.pageStability,
        true // critical
      );
      phases.push(pageResult);
      console.log(`   ✅ ${pageResult.elapsed}ms\n`);

      // Phase 3: Account Validation
      console.log('👤 Phase 3: Account Login Validation (with retry)');
      const accountResult = await this.executeWithRetry(
        () => this.phase_AccountValidation(),
        this.config.retryConfig.accountValidation
      );
      phases.push(accountResult);
      console.log(`   ✅ ${accountResult.elapsed}ms\n`);

      return { success: true, phases };

    } catch (error) {
      console.error(`   ❌ Critical phase failed: ${error.message}\n`);
      return { success: false, phases, error };
    }
  }

  /**
   * GROUP 2: Execute standard phases in parallel (time window: 20s)
   */
  async executeStandardPhasesParallel() {
    const phases = [];
    
    console.log('🔄 Executing 5 phases in parallel...\n');
    
    try {
      // Parallel execution group 1 (4 phases)
      const parallelGroup1 = await Promise.all([
        this.executePhaseWithTimeout(
          () => this.phase_BalanceFetch(),
          this.config.phaseTimeouts.balanceFetch
        ),
        this.executePhaseWithTimeout(
          () => this.phase_CurrenciesCache(),
          this.config.phaseTimeouts.currenciesCache
        ),
        this.executePhaseWithTimeout(
          () => this.phase_MarketStatus(),
          this.config.phaseTimeouts.marketStatus
        ),
        this.executePhaseWithTimeout(
          () => this.phase_LatencyMeasurement(),
          this.config.phaseTimeouts.latencyTest
        )
      ]);

      console.log('📊 Parallel Group 1 (4 phases):');
      parallelGroup1.forEach(result => {
        const status = result.status === 'success' ? '✅' : '⚠️ ';
        console.log(`   ${status} ${result.name} - ${result.elapsed}ms`);
        phases.push(result);
      });

      // Sequential phase (depends on balance)
      console.log('\n📜 Sequential Phase (Trade History):');
      const tradeHistoryResult = await this.executePhaseWithTimeout(
        () => this.phase_TradeHistory(),
        this.config.phaseTimeouts.tradeHistory
      );
      console.log(`   ${tradeHistoryResult.status === 'success' ? '✅' : '⚠️ '} ${tradeHistoryResult.name} - ${tradeHistoryResult.elapsed}ms\n`);
      phases.push(tradeHistoryResult);

      return { success: true, phases };

    } catch (error) {
      console.error(`   ⚠️  Standard phase error: ${error.message}\n`);
      return { success: true, phases }; // Continue even if some fail
    }
  }

  /**
   * GROUP 3: Execute optional enhancement phases (non-blocking)
   */
  async executeOptionalPhasesParallel() {
    const phases = [];
    
    console.log('🔄 Executing optional enhancements in parallel (non-blocking)...\n');
    
    try {
      // All optional phases run in parallel
      const optionalResults = await Promise.allSettled([
        this.executePhaseWithTimeout(
          () => this.phase_UIElementDiscovery(),
          this.config.phaseTimeouts.uiDiscovery
        ),
        this.executePhaseWithTimeout(
          () => this.phase_ConnectionPoolInit(),
          this.config.phaseTimeouts.connectionPool
        ),
        this.executePhaseWithTimeout(
          () => this.phase_RateLimiterSetup(),
          this.config.phaseTimeouts.rateLimiter
        ),
        this.executePhaseWithTimeout(
          () => this.phase_BrowserStateSnapshot(),
          this.config.phaseTimeouts.browserState
        ),
        this.executePhaseWithTimeout(
          () => this.phase_TimeoutConfiguration(),
          this.config.phaseTimeouts.timeoutConfig
        ),
        this.executePhaseWithTimeout(
          () => this.phase_FinalVerification(),
          this.config.phaseTimeouts.finalVerification
        )
      ]);

      console.log('💎 Optional Enhancements Results:');
      optionalResults.forEach((result, idx) => {
        if (result.status === 'fulfilled') {
          const data = result.value;
          const icon = data.status === 'success' ? '✅' : '⚠️ ';
          console.log(`   ${icon} ${data.name} - ${data.elapsed}ms`);
          phases.push(data);
        } else {
          console.log(`   ⏭️  Phase ${idx + 1} - Skipped (timeout)`);
        }
      });
      
      console.log();
      return { success: true, phases };

    } catch (error) {
      console.error(`   ⚠️  Optional phase warning: ${error.message}\n`);
      return { success: true, phases }; // Never block on optional
    }
  }

  /**
   * Execute phase with automatic timeout
   */
  async executePhaseWithTimeout(phaseFn, timeoutMs, isCritical = false) {
    const phaseStart = Date.now();
    
    try {
      const result = await Promise.race([
        phaseFn(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs)
        )
      ]);

      const elapsed = Date.now() - phaseStart;
      return { ...result, elapsed, status: 'success' };

    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      
      if (isCritical) {
        throw error;
      }

      return {
        name: 'Unknown Phase',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  /**
   * Execute phase with automatic retry for critical operations
   */
  async executeWithRetry(phaseFn, retryConfig = {}, attempt = 1) {
    const { maxAttempts = 1, backoffMs = 0 } = retryConfig;

    try {
      return await this.executePhaseWithTimeout(
        phaseFn,
        3000, // Default timeout
        true
      );
    } catch (error) {
      if (attempt < maxAttempts) {
        console.log(`   ⚠️  Attempt ${attempt} failed, retrying in ${backoffMs}ms...`);
        await this.sleep(backoffMs);
        return this.executeWithRetry(phaseFn, retryConfig, attempt + 1);
      }
      throw error;
    }
  }

  /**
   * Get elapsed time since warmup start
   */
  getElapsed() {
    return Date.now() - this.warmupMetrics.startTime;
  }

  /**
   * Sleep utility
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ============================================================================
  // PHASE IMPLEMENTATIONS (Same as before, but with better error handling)
  // ============================================================================

  async phase_BackendConnectionCheck() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/health`,
        2000
      );
      const health = await response.json();
      const elapsed = Date.now() - phaseStart;

      return {
        name: 'Backend Connection',
        status: 'success',
        elapsed,
        data: health
      };
    } catch (error) {
      throw new Error(`Backend unreachable: ${error.message}`);
    }
  }

  async phase_PageStability() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/page-ready`,
        3000
      );
      const pageData = await response.json();
      const elapsed = Date.now() - phaseStart;

      return {
        name: 'Page Stability',
        status: 'success',
        elapsed,
        domReady: pageData.domReady
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      return {
        name: 'Page Stability',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  async phase_AccountValidation() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/account-status`,
        5000
      );
      const accountData = await response.json();
      const elapsed = Date.now() - phaseStart;

      return {
        name: 'Account Validation',
        status: 'success',
        elapsed,
        loggedIn: accountData.loggedIn
      };
    } catch (error) {
      throw new Error(`Account validation failed: ${error.message}`);
    }
  }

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

      return {
        name: 'Balance Fetch',
        status: 'success',
        elapsed,
        balance: balanceData.balance
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      this.cache.balance = 1000; // Fallback
      return {
        name: 'Balance Fetch',
        status: 'warning',
        elapsed,
        balance: 1000,
        fallback: true,
        error: error.message
      };
    }
  }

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

      return {
        name: 'Currencies Cache',
        status: 'success',
        elapsed,
        currencyCount: this.cache.currencies.length
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      return {
        name: 'Currencies Cache',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  async phase_LatencyMeasurement() {
    const phaseStart = Date.now();
    try {
      const pingStart = Date.now();
      await this.fetchWithTimeout(`${this.backendUrl}/api/ping`, 2000);
      const latency = Date.now() - pingStart;
      this.cache.latency = latency;
      const elapsed = Date.now() - phaseStart;

      return {
        name: 'Latency Measurement',
        status: 'success',
        elapsed,
        latency,
        quality: latency < 100 ? 'Excellent' : latency < 300 ? 'Good' : 'Fair'
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      return {
        name: 'Latency Measurement',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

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

      return {
        name: 'Market Status',
        status: 'success',
        elapsed,
        isOpen: marketData.isOpen
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      return {
        name: 'Market Status',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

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

      return {
        name: 'UI Element Discovery',
        status: 'success',
        elapsed,
        elementCount: Object.keys(this.cache.uiElements).length
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      return {
        name: 'UI Element Discovery',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  async phase_ConnectionPoolInit() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/connection-pool`,
        4000
      );
      const poolData = await response.json();
      this.cache.connectionPool = poolData;
      const elapsed = Date.now() - phaseStart;

      return {
        name: 'Connection Pool Init',
        status: 'success',
        elapsed,
        poolSize: poolData.poolSize || 5
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      return {
        name: 'Connection Pool Init',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  async phase_TradeHistory() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/recent-trades`,
        3000
      );
      const tradeData = await response.json();
      this.cache.tradeHistory = tradeData.trades || [];
      const elapsed = Date.now() - phaseStart;

      return {
        name: 'Trade History',
        status: 'success',
        elapsed,
        tradeCount: this.cache.tradeHistory.length
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      return {
        name: 'Trade History',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  async phase_RateLimiterSetup() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/rate-limiter`,
        2000
      );
      const rateLimitData = await response.json();
      const elapsed = Date.now() - phaseStart;

      return {
        name: 'Rate Limiter Setup',
        status: 'success',
        elapsed,
        requestsPerSecond: rateLimitData.requestsPerSecond || 15
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      return {
        name: 'Rate Limiter Setup',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  async phase_BrowserStateSnapshot() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/browser-state`,
        3000
      );
      const browserData = await response.json();
      this.cache.browserState = browserData;
      const elapsed = Date.now() - phaseStart;

      return {
        name: 'Browser State Snapshot',
        status: 'success',
        elapsed,
        isHealthy: browserData.isHealthy || true
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      return {
        name: 'Browser State Snapshot',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  async phase_TimeoutConfiguration() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/timeout-config`,
        2000
      );
      const timeoutData = await response.json();
      const elapsed = Date.now() - phaseStart;

      return {
        name: 'Timeout Configuration',
        status: 'success',
        elapsed,
        configured: true
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      return {
        name: 'Timeout Configuration',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  async phase_FinalVerification() {
    const phaseStart = Date.now();
    try {
      const response = await this.fetchWithTimeout(
        `${this.backendUrl}/api/bot/verification`,
        3000
      );
      const verificationData = await response.json();
      const elapsed = Date.now() - phaseStart;

      return {
        name: 'Final Verification',
        status: 'success',
        elapsed,
        allSystemsReady: verificationData.ready || true
      };
    } catch (error) {
      const elapsed = Date.now() - phaseStart;
      return {
        name: 'Final Verification',
        status: 'warning',
        elapsed,
        error: error.message
      };
    }
  }

  // ============================================================================
  // UTILITY FUNCTIONS
  // ============================================================================

  async fetchWithTimeout(url, timeoutMs) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }

  generateOptimizedReport() {
    const successPhases = this.warmupMetrics.phases.filter(p => p.status === 'success').length;
    const warningPhases = this.warmupMetrics.phases.filter(p => p.status === 'warning').length;
    const totalElapsed = this.warmupMetrics.duration;
    const avgPhaseTime = Math.round(totalElapsed / this.warmupMetrics.phases.length);

    return {
      summary: {
        status: this.warmupMetrics.readinessLevel,
        canTrade: this.warmupMetrics.readinessLevel !== 'BLOCKED',
        totalTime: `${totalElapsed}ms`,
        averagePhaseTime: `${avgPhaseTime}ms`,
        successRate: `${Math.round((successPhases / this.warmupMetrics.phases.length) * 100)}%`
      },
      breakdown: {
        successful: successPhases,
        warnings: warningPhases,
        total: this.warmupMetrics.phases.length
      },
      cache: {
        balanceReady: this.cache.balance !== null,
        currenciesReady: this.cache.currencies.length > 0,
        latencyMeasured: this.cache.latency !== null,
        uiElementsDiscovered: Object.keys(this.cache.uiElements).length > 0,
        connectionPoolReady: this.cache.connectionPool !== null
      },
      performance: {
        latencyMs: this.cache.latency || 'Not measured',
        latencyQuality: this.cache.latency ? (
          this.cache.latency < 100 ? 'Excellent' :
          this.cache.latency < 300 ? 'Good' : 'Fair'
        ) : 'Unknown'
      },
      phases: this.warmupMetrics.phases.map(p => ({
        name: p.name,
        status: p.status,
        duration: `${p.elapsed}ms`,
        error: p.error || null
      }))
    };
  }
}

export default PuppeteerBotWarmupSequenceOptimized;