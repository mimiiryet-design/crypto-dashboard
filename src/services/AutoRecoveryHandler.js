/**
 * AutoRecoveryHandler.js
 * 
 * Orchestrates automatic recovery when trades fail silently:
 * 1. Executes trade
 * 2. Verifies it actually happened (detects phantom trades)
 * 3. If failed: Detects why (IQCent state)
 * 4. Triggers smart page refresh
 * 5. Retries the trade with backoff
 * 
 * Ties together: TradeExecutionValidator + IQCentStateMonitor + SmartPageRefresh
 */

import TradeExecutionValidator from './TradeExecutionValidator.js';
import IQCentStateMonitor from './IQCentStateMonitor.js';
import SmartPageRefresh from './SmartPageRefresh.js';

export class AutoRecoveryHandler {
  constructor(puppeteerPage, options = {}) {
    this.page = puppeteerPage;
    this.options = {
      maxRetries: options.maxRetries || 3,
      retryBackoffMs: options.retryBackoffMs || 1000, // Exponential backoff
      enableAutoRecovery: options.enableAutoRecovery !== false,
      debug: options.debug || false,
    };

    // Initialize sub-services
    this.validator = new TradeExecutionValidator(puppeteerPage, {
      debug: options.debug,
    });
    this.monitor = new IQCentStateMonitor(puppeteerPage, {
      debug: options.debug,
    });
    this.refresher = new SmartPageRefresh(puppeteerPage, {
      debug: options.debug,
    });

    // Track recovery attempts and history
    this.recoveryHistory = [];
    this.failedTrades = [];
    this.successfulTrades = [];
  }

  /**
   * Execute trade with automatic verification and recovery
   * This is the main entry point
   */
  async executeTradeWithRecovery(tradeExecutor, tradeParams, skipRecovery = false) {
    const startTime = Date.now();
    const tradeKey = `${tradeParams.symbol}_${tradeParams.direction}_${tradeParams.amount}`;

    this.log(`🚀 Executing trade with recovery: ${tradeKey}`);

    const recovery = {
      tradeKey,
      startTime,
      attempts: 0,
      phases: [],
      finalStatus: null,
      error: null,
    };

    try {
      // Attempt the trade with retries
      for (let attempt = 1; attempt <= this.options.maxRetries; attempt++) {
        recovery.attempts = attempt;
        const phase = `Attempt ${attempt}/${this.options.maxRetries}`;

        this.log(`📍 ${phase}`);

        recovery.phases.push({
          phase,
          startTime: Date.now(),
        });

        try {
          // Step 1: Execute the trade
          const executionResult = await tradeExecutor(tradeParams);
          this.log(`✅ Trade API call returned: ${executionResult.status || 'OK'}`);

          recovery.phases[recovery.phases.length - 1].execution = executionResult;

          // Step 2: Verify it actually happened (key step!)
          const verification = await this.validator.verifyTradeExecution(
            tradeParams.symbol,
            tradeParams.direction,
            tradeParams.amount,
            5000 // Wait 5s for trade to appear
          );

          recovery.phases[recovery.phases.length - 1].verification = verification;

          if (verification.executed) {
            // SUCCESS!
            recovery.finalStatus = 'SUCCESS';
            this.log(`✅ Trade successfully verified and executed`);
            this.successfulTrades.push(tradeKey);
            recovery.duration = Date.now() - startTime;
            this.recoveryHistory.push(recovery);
            return { success: true, recovery, verification };
          } else {
            // Phantom trade detected
            this.log(`⚠️ PHANTOM TRADE DETECTED - API said OK but trade didn't appear`);
            recovery.phases[recovery.phases.length - 1].phantomDetected = true;

            // Only retry if we have attempts left and recovery is enabled
            if (attempt < this.options.maxRetries && this.options.enableAutoRecovery) {
              await this.recoverFromPhantomTrade(recovery, attempt);
            } else {
              recovery.finalStatus = 'FAILED_PHANTOM_TRADE';
              this.failedTrades.push(tradeKey);
              recovery.duration = Date.now() - startTime;
              this.recoveryHistory.push(recovery);
              return { success: false, recovery, verification };
            }
          }
        } catch (error) {
          // API call or verification threw error
          this.log(`❌ Trade execution error: ${error.message}`);
          recovery.phases[recovery.phases.length - 1].error = error.message;

          if (attempt < this.options.maxRetries && this.options.enableAutoRecovery) {
            await this.recoverFromError(recovery, attempt, error);
          } else {
            recovery.finalStatus = 'FAILED_ERROR';
            recovery.error = error.message;
            this.failedTrades.push(tradeKey);
            recovery.duration = Date.now() - startTime;
            this.recoveryHistory.push(recovery);
            return { success: false, recovery, error: error.message };
          }
        }

        // Wait before retry with exponential backoff
        if (attempt < this.options.maxRetries) {
          const waitTime = this.options.retryBackoffMs * Math.pow(2, attempt - 1);
          this.log(`⏳ Waiting ${waitTime}ms before retry...`);
          await this.sleep(waitTime);
        }
      }

      // All retries exhausted
      recovery.finalStatus = 'FAILED_MAX_RETRIES';
      this.failedTrades.push(tradeKey);
      recovery.duration = Date.now() - startTime;
      this.recoveryHistory.push(recovery);

      return {
        success: false,
        recovery,
        reason: 'Max retries exhausted',
      };
    } catch (error) {
      recovery.finalStatus = 'FAILED_UNEXPECTED';
      recovery.error = error.message;
      recovery.duration = Date.now() - startTime;
      this.recoveryHistory.push(recovery);

      this.log(`❌ Unexpected error: ${error.message}`);
      return { success: false, recovery, error: error.message };
    }
  }

  /**
   * Recovery from phantom trade (silent failure)
   */
  async recoverFromPhantomTrade(recovery, attemptNumber) {
    this.log(`🔧 Recovering from phantom trade...`);

    const recoveryPhase = {
      type: 'PHANTOM_RECOVERY',
      attemptNumber,
      startTime: Date.now(),
      steps: [],
    };

    try {
      // Step 1: Check IQCent state
      this.log(`1️⃣ Checking IQCent state...`);
      const health = await this.monitor.checkHealth();
      recoveryPhase.steps.push({
        step: 'health_check',
        result: health,
      });

      this.log(`   State: ${health.status}`);
      if (health.issues.length > 0) {
        this.log(`   Issues: ${health.issues.join(', ')}`);
      }

      // Step 2: If critical, trigger page refresh
      if (health.status === 'CRITICAL' || health.issues.length > 0) {
        this.log(`2️⃣ IQCent is not healthy - triggering page refresh...`);

        // Choose refresh strategy based on issues
        let refreshResult;
        if (health.issues.some(i => i.includes('frozen'))) {
          this.log(`   Using soft reload for frozen UI...`);
          refreshResult = await this.refresher.softReload();
        } else if (health.issues.some(i => i.includes('Price'))) {
          this.log(`   Using hard refresh for price issues...`);
          refreshResult = await this.refresher.hardRefresh();
        } else {
          this.log(`   Using standard page refresh...`);
          refreshResult = await this.refresher.refreshPage();
        }

        recoveryPhase.steps.push({
          step: 'page_refresh',
          result: refreshResult,
        });

        if (!refreshResult.success) {
          this.log(`   ⚠️ Refresh failed: ${refreshResult.error}`);
        } else {
          this.log(`   ✅ Page refreshed successfully`);
        }
      } else {
        this.log(`2️⃣ IQCent is healthy, skipping refresh`);
      }

      // Step 3: Re-verify state after recovery
      this.log(`3️⃣ Re-checking IQCent state...`);
      const healthAfter = await this.monitor.checkHealth();
      recoveryPhase.steps.push({
        step: 'health_check_after_refresh',
        result: healthAfter,
      });

      this.log(`   State after recovery: ${healthAfter.status}`);

      // Step 4: Check if recovery was successful
      if (healthAfter.status === 'HEALTHY' || healthAfter.issues.length === 0) {
        this.log(`✅ Recovery successful - ready for retry`);
        recoveryPhase.successful = true;
      } else {
        this.log(`⚠️ Recovery partial - some issues remain`);
        recoveryPhase.successful = false;
      }

      recoveryPhase.duration = Date.now() - recoveryPhase.startTime;
      recovery.phases[recovery.phases.length - 1].recovery = recoveryPhase;
    } catch (error) {
      this.log(`❌ Recovery failed: ${error.message}`);
      recoveryPhase.error = error.message;
      recoveryPhase.duration = Date.now() - recoveryPhase.startTime;
      recovery.phases[recovery.phases.length - 1].recovery = recoveryPhase;
    }
  }

  /**
   * Recovery from execution error (trade failed with error)
   */
  async recoverFromError(recovery, attemptNumber, originalError) {
    this.log(`🔧 Recovering from trade error...`);

    const recoveryPhase = {
      type: 'ERROR_RECOVERY',
      attemptNumber,
      originalError: originalError.message,
      startTime: Date.now(),
      steps: [],
    };

    try {
      // Step 1: Diagnose what went wrong
      this.log(`1️⃣ Diagnosing error...`);
      const diagnostics = await this.monitor.getDiagnostics();
      recoveryPhase.steps.push({
        step: 'diagnostics',
        result: diagnostics,
      });

      // Step 2: Determine recovery strategy
      this.log(`2️⃣ Determining recovery strategy...`);
      const strategy = this.selectRecoveryStrategy(diagnostics);
      recoveryPhase.strategy = strategy;

      this.log(`   Strategy: ${strategy}`);

      // Step 3: Execute recovery
      this.log(`3️⃣ Executing recovery: ${strategy}...`);

      let refreshResult;
      switch (strategy) {
        case 'SOFT_RELOAD':
          refreshResult = await this.refresher.softReload();
          break;
        case 'HARD_REFRESH':
          refreshResult = await this.refresher.hardRefresh();
          break;
        case 'CLOSE_MODALS':
          await this.refresher.closeStuckUIElements();
          refreshResult = { success: true, action: 'closed_modals' };
          break;
        default:
          refreshResult = await this.refresher.refreshPage();
      }

      recoveryPhase.steps.push({
        step: 'recovery_action',
        result: refreshResult,
      });

      if (refreshResult.success) {
        this.log(`✅ Recovery action successful`);
        recoveryPhase.successful = true;
      }

      recoveryPhase.duration = Date.now() - recoveryPhase.startTime;
      recovery.phases[recovery.phases.length - 1].recovery = recoveryPhase;
    } catch (error) {
      this.log(`❌ Recovery failed: ${error.message}`);
      recoveryPhase.error = error.message;
      recoveryPhase.duration = Date.now() - recoveryPhase.startTime;
      recovery.phases[recovery.phases.length - 1].recovery = recoveryPhase;
    }
  }

  /**
   * Select best recovery strategy based on diagnostics
   */
  selectRecoveryStrategy(diagnostics) {
    const issues = diagnostics.health.issues || [];
    const status = diagnostics.health.status;

    // Critical = needs hard refresh
    if (status === 'CRITICAL') {
      return 'HARD_REFRESH';
    }

    // Check specific issues
    if (issues.some(i => i.includes('frozen') || i.includes('stuck'))) {
      return 'SOFT_RELOAD';
    }

    if (issues.some(i => i.includes('Price') || i.includes('data'))) {
      return 'HARD_REFRESH';
    }

    if (issues.some(i => i.includes('modal') || i.includes('dropdown'))) {
      return 'CLOSE_MODALS';
    }

    // Default to soft reload
    return 'SOFT_RELOAD';
  }

  /**
   * Get recovery report
   */
  getRecoveryReport() {
    return {
      totalAttempts: this.recoveryHistory.reduce((sum, r) => sum + r.attempts, 0),
      totalRecoveries: this.recoveryHistory.length,
      successfulTrades: this.successfulTrades.length,
      failedTrades: this.failedTrades.length,
      successRate: this.recoveryHistory.length > 0
        ? (this.recoveryHistory.filter(r => r.finalStatus === 'SUCCESS').length / this.recoveryHistory.length * 100).toFixed(1) + '%'
        : 'N/A',
      recentHistory: this.recoveryHistory.slice(-10),
    };
  }

  /**
   * Get detailed recovery history
   */
  getDetailedHistory() {
    return {
      history: this.recoveryHistory,
      successfulTrades: this.successfulTrades,
      failedTrades: this.failedTrades,
    };
  }

  /**
   * Reset history
   */
  resetHistory() {
    this.recoveryHistory = [];
    this.failedTrades = [];
    this.successfulTrades = [];
    this.log('🔄 History reset');
  }

  /**
   * Helper: sleep
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Helper: logging
   */
  log(message, data = null) {
    if (this.options.debug) {
      if (data) {
        console.log(`[AutoRecoveryHandler] ${message}`, data);
      } else {
        console.log(`[AutoRecoveryHandler] ${message}`);
      }
    }
  }

  /**
   * Get component services for advanced usage
   */
  getServices() {
    return {
      validator: this.validator,
      monitor: this.monitor,
      refresher: this.refresher,
    };
  }
}

export default AutoRecoveryHandler;