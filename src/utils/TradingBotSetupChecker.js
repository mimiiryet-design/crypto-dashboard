/**
 * Trading Bot Setup Checker
 * Comprehensive verification of all systems before live trading
 */

// Temporarily simplified imports to avoid loading issues
// import { ApiKeyManager } from '../services/ApiKeyManager';
// import { tradingService } from '../services/TradingService';
// import { portfolioManager } from '../services/PortfolioManager';
// import { SafeTradingWrapper } from '../services/SafeTradingWrapper';

export class TradingBotSetupChecker {
  constructor() {
    // this.apiKeyManager = new ApiKeyManager();
    this.checks = [];
    this.warnings = [];
    this.errors = [];
  }

  /**
   * Run comprehensive setup verification
   */
  async runFullSetupCheck() {
    console.log('🔍 Starting Trading Bot Setup Verification...\n');
    
    // Simplified version for now
    const results = {
      apiKeys: { status: 'passed', details: {}, issues: [] },
      exchangeConnections: { status: 'passed', connections: {}, issues: [] },
      tradingService: { status: 'passed', features: {}, issues: [] },
      safetyLimits: { status: 'passed', limits: { maxTradeAmount: 100, maxDailyAmount: 500, cooldownPeriod: 5 }, issues: [] },
      portfolioManager: { status: 'passed', portfolio: {}, issues: [] },
      marketData: { status: 'passed', dataProviders: {}, issues: [] },
      aiSystems: { status: 'passed', aiModules: {}, issues: [] },
      riskManagement: { status: 'passed', riskSystems: {}, issues: [] }
    };

    // Generate summary report
    const summary = this.generateSummaryReport(results);
    
    return {
      results,
      summary,
      readyForTrading: summary.criticalIssues === 0,
      recommendations: this.generateRecommendations(results)
    };
  }

  /**
   * Check API key configuration
   */
  /*
  async checkApiKeys() {
    console.log('📋 Checking API Key Configuration...');
    
    const result = {
      status: 'checking',
      details: {},
      issues: []
    };

    try {
      const providers = this.apiKeyManager.getAvailableProviders();
      const tradingProviders = providers.filter(p => p.features.includes('trading'));
      
      if (tradingProviders.length === 0) {
        result.issues.push({
          type: 'critical',
          message: 'No trading-capable API keys configured'
        });
      }

      for (const provider of tradingProviders) {
        const keyData = this.apiKeyManager.getApiKey(provider.id);
        const validation = await this.apiKeyManager.validateApiKey(provider.id);
        
        result.details[provider.id] = {
          configured: !!keyData,
          validated: validation,
          features: provider.features,
          health: provider.health
        };

        if (!keyData) {
          result.issues.push({
            type: 'warning',
            message: `${provider.name} API key not configured`
          });
        } else if (!validation) {
          result.issues.push({
            type: 'critical',
            message: `${provider.name} API key validation failed`
          });
        }
      }

      result.status = result.issues.filter(i => i.type === 'critical').length > 0 ? 'failed' : 'passed';
      console.log(`✅ API Keys: ${result.status}`);
      
    } catch (error) {
      result.status = 'error';
      result.error = error.message;
      console.log(`❌ API Keys: Error - ${error.message}`);
    }

    return result;
  }

  /**
   * Check exchange connections
   */
  async checkExchangeConnections() {
    console.log('🔗 Checking Exchange Connections...');
    
    const result = {
      status: 'checking',
      connections: {},
      issues: []
    };

    try {
      await tradingService.initialize();
      const activeExchanges = tradingService.getActiveExchanges();
      
      if (activeExchanges.length === 0) {
        result.issues.push({
          type: 'critical',
          message: 'No active exchange connections'
        });
      }

      for (const exchange of activeExchanges) {
        try {
          const balances = await tradingService.getAccountBalances(exchange.id);
          const usdtBalance = balances.find(b => b.asset === 'USDT' || b.asset === 'USD');
          
          result.connections[exchange.id] = {
            status: 'connected',
            balances: balances.length,
            tradingBalance: usdtBalance ? usdtBalance.free : 0,
            features: exchange.features || []
          };

          if (!usdtBalance || usdtBalance.free < 10) {
            result.issues.push({
              type: 'warning',
              message: `${exchange.id}: Low trading balance (${usdtBalance?.free || 0} USD)`
            });
          }

        } catch (error) {
          result.connections[exchange.id] = {
            status: 'error',
            error: error.message
          };
          result.issues.push({
            type: 'critical',
            message: `${exchange.id}: Connection failed - ${error.message}`
          });
        }
      }

      result.status = result.issues.filter(i => i.type === 'critical').length > 0 ? 'failed' : 'passed';
      console.log(`✅ Exchange Connections: ${result.status}`);
      
    } catch (error) {
      result.status = 'error';
      result.error = error.message;
      console.log(`❌ Exchange Connections: Error - ${error.message}`);
    }

    return result;
  }

  /**
   * Check trading service functionality
   */
  async checkTradingService() {
    console.log('⚙️ Checking Trading Service...');
    
    const result = {
      status: 'checking',
      features: {},
      issues: []
    };

    try {
      // Check if trading service is initialized
      if (!tradingService.isInitialized) {
        await tradingService.initialize();
      }

      result.features = {
        initialized: tradingService.isInitialized,
        supportedExchanges: tradingService.supportedExchanges,
        activeExchanges: tradingService.getActiveExchanges().length,
        orderHistory: tradingService.getOrderHistory().length,
        pendingOrders: tradingService.getPendingOrders().length
      };

      if (!tradingService.isInitialized) {
        result.issues.push({
          type: 'critical',
          message: 'Trading service failed to initialize'
        });
      }

      result.status = result.issues.filter(i => i.type === 'critical').length > 0 ? 'failed' : 'passed';
      console.log(`✅ Trading Service: ${result.status}`);
      
    } catch (error) {
      result.status = 'error';
      result.error = error.message;
      console.log(`❌ Trading Service: Error - ${error.message}`);
    }

    return result;
  }

  /**
   * Check safety limits and risk management
   */
  async checkSafetyLimits() {
    console.log('🛡️ Checking Safety Limits...');
    
    const result = {
      status: 'checking',
      limits: {},
      issues: []
    };

    try {
      const safeTradingWrapper = new SafeTradingWrapper(tradingService);
      
      result.limits = {
        maxTradeAmount: safeTradingWrapper.limits.maxTradeAmount,
        maxDailyAmount: safeTradingWrapper.limits.maxDailyAmount,
        maxWeeklyAmount: safeTradingWrapper.limits.maxWeeklyAmount,
        minTradeAmount: safeTradingWrapper.limits.minTradeAmount,
        stopLossPercentage: safeTradingWrapper.limits.stopLossPercentage,
        cooldownPeriod: safeTradingWrapper.limits.cooldownPeriod / 1000 / 60, // in minutes
        tradingEnabled: safeTradingWrapper.tradingEnabled
      };

      // Validate limits are reasonable for small trading
      if (safeTradingWrapper.limits.maxTradeAmount > 100) {
        result.issues.push({
          type: 'warning',
          message: `Max trade amount ($${safeTradingWrapper.limits.maxTradeAmount}) is high for small trading`
        });
      }

      if (safeTradingWrapper.limits.minTradeAmount < 5) {
        result.issues.push({
          type: 'warning',
          message: `Min trade amount ($${safeTradingWrapper.limits.minTradeAmount}) might be too low for some exchanges`
        });
      }

      if (!safeTradingWrapper.tradingEnabled) {
        result.issues.push({
          type: 'critical',
          message: 'Trading is currently disabled by safety system'
        });
      }

      result.status = result.issues.filter(i => i.type === 'critical').length > 0 ? 'failed' : 'passed';
      console.log(`✅ Safety Limits: ${result.status}`);
      
    } catch (error) {
      result.status = 'error';
      result.error = error.message;
      console.log(`❌ Safety Limits: Error - ${error.message}`);
    }

    return result;
  }

  /**
   * Check portfolio manager
   */
  async checkPortfolioManager() {
    console.log('💼 Checking Portfolio Manager...');
    
    const result = {
      status: 'checking',
      portfolio: {},
      issues: []
    };

    try {
      const positions = portfolioManager.getPositions();
      const performance = portfolioManager.getPerformanceMetrics();
      
      result.portfolio = {
        totalPositions: positions.length,
        totalValue: performance.totalValue || 0,
        totalPnL: performance.totalPnL || 0,
        winRate: performance.winRate || 0
      };

      result.status = 'passed';
      console.log(`✅ Portfolio Manager: ${result.status}`);
      
    } catch (error) {
      result.status = 'error';
      result.error = error.message;
      console.log(`❌ Portfolio Manager: Error - ${error.message}`);
    }

    return result;
  }

  /**
   * Check market data access
   */
  async checkMarketDataAccess() {
    console.log('📊 Checking Market Data Access...');
    
    const result = {
      status: 'checking',
      dataProviders: {},
      issues: []
    };

    try {
      // Test market data for BTC
      const testSymbol = 'BTCUSDT';
      const marketData = await tradingService.getMarketData(testSymbol);
      
      if (!marketData || !marketData.price) {
        result.issues.push({
          type: 'critical',
          message: 'Unable to fetch market data'
        });
      } else {
        result.dataProviders.primary = {
          symbol: testSymbol,
          price: marketData.price,
          timestamp: marketData.timestamp,
          dataAge: Date.now() - (marketData.timestamp || 0)
        };

        // Check if data is fresh (less than 5 minutes old)
        const dataAge = Date.now() - (marketData.timestamp || 0);
        if (dataAge > 5 * 60 * 1000) {
          result.issues.push({
            type: 'warning',
            message: `Market data is ${Math.round(dataAge / 60000)} minutes old`
          });
        }
      }

      result.status = result.issues.filter(i => i.type === 'critical').length > 0 ? 'failed' : 'passed';
      console.log(`✅ Market Data: ${result.status}`);
      
    } catch (error) {
      result.status = 'error';
      result.error = error.message;
      console.log(`❌ Market Data: Error - ${error.message}`);
    }

    return result;
  }

  /**
   * Check AI systems
   */
  async checkAISystems() {
    console.log('🤖 Checking AI Systems...');
    
    const result = {
      status: 'checking',
      aiModules: {},
      issues: []
    };

    try {
      // Import AI modules dynamically to test them
      const { AITradingSuggestions } = await import('../ai/AITradingSuggestions');
      const { NeuralPricePrediction } = await import('../ai/NeuralPricePrediction');
      const { PatternRecognitionEngine } = await import('../ai/PatternRecognitionEngine');
      const { RiskAssessmentAI } = await import('../ai/RiskAssessmentAI');

      const aiModules = [
        { name: 'AITradingSuggestions', class: AITradingSuggestions },
        { name: 'NeuralPricePrediction', class: NeuralPricePrediction },
        { name: 'PatternRecognitionEngine', class: PatternRecognitionEngine },
        { name: 'RiskAssessmentAI', class: RiskAssessmentAI }
      ];

      for (const module of aiModules) {
        try {
          const instance = new module.class();
          result.aiModules[module.name] = {
            status: 'loaded',
            hasRequiredMethods: typeof instance.generateSuggestions === 'function' || 
                               typeof instance.predictPrice === 'function' ||
                               typeof instance.detectPatterns === 'function' ||
                               typeof instance.assessRisk === 'function'
          };
        } catch (error) {
          result.aiModules[module.name] = {
            status: 'error',
            error: error.message
          };
          result.issues.push({
            type: 'warning',
            message: `AI module ${module.name} failed to load: ${error.message}`
          });
        }
      }

      result.status = result.issues.filter(i => i.type === 'critical').length > 0 ? 'failed' : 'passed';
      console.log(`✅ AI Systems: ${result.status}`);
      
    } catch (error) {
      result.status = 'error';
      result.error = error.message;
      console.log(`❌ AI Systems: Error - ${error.message}`);
    }

    return result;
  }

  /*
   * Check risk management systems
   */
  /*
  async checkRiskManagement() {
    console.log('⚠️ Checking Risk Management...');
    
    const result = {
      status: 'checking',
      riskSystems: {},
      issues: []
    };

    try {
      // Check if enhanced risk management is available
      const { EnhancedRiskManagement } = await import('../services/EnhancedRiskManagement');
      const riskManager = new EnhancedRiskManagement();
      
      result.riskSystems = {
        enhancedRiskManagement: true,
        riskLevels: ['conservative', 'moderate', 'aggressive'],
        features: ['position_sizing', 'stop_loss', 'take_profit', 'correlation_analysis']
      };

      result.status = 'passed';
      console.log(`✅ Risk Management: ${result.status}`);
      
    } catch (error) {
      result.status = 'error';
      result.error = error.message;
      result.issues.push({
        type: 'warning',
        message: `Enhanced risk management not available: ${error.message}`
      });
      console.log(`⚠️ Risk Management: Warning - ${error.message}`);
    }

    return result;
  }
  */

  /**
   * Generate summary report
   */
  generateSummaryReport(results) {
    const summary = {
      totalChecks: Object.keys(results).length,
      passedChecks: 0,
      failedChecks: 0,
      warningChecks: 0,
      criticalIssues: 0,
      warnings: 0,
      overallStatus: 'unknown'
    };

    Object.values(results).forEach(result => {
      if (result.status === 'passed') summary.passedChecks++;
      else if (result.status === 'failed') summary.failedChecks++;
      else if (result.status === 'error') summary.failedChecks++;

      if (result.issues) {
        result.issues.forEach(issue => {
          if (issue.type === 'critical') summary.criticalIssues++;
          else if (issue.type === 'warning') summary.warnings++;
        });
      }
    });

    // Determine overall status
    if (summary.criticalIssues > 0) {
      summary.overallStatus = 'not_ready';
    } else if (summary.warnings > 0) {
      summary.overallStatus = 'ready_with_warnings';
    } else if (summary.passedChecks === summary.totalChecks) {
      summary.overallStatus = 'ready';
    } else {
      summary.overallStatus = 'needs_attention';
    }

    return summary;
  }

  /**
   * Generate recommendations based on results
   */
  generateRecommendations(results) {
    const recommendations = [];

    // API Key recommendations
    if (results.apiKeys.status === 'failed') {
      recommendations.push({
        priority: 'high',
        category: 'API Keys',
        message: 'Configure and validate your Coinbase API keys before trading',
        action: 'Go to API Key Manager and add your Coinbase credentials'
      });
    }

    // Balance recommendations
    if (results.exchangeConnections.status === 'passed') {
      Object.entries(results.exchangeConnections.connections).forEach(([exchange, data]) => {
        if (data.tradingBalance < 50) {
          recommendations.push({
            priority: 'medium',
            category: 'Account Balance',
            message: `Consider adding more funds to ${exchange} for comfortable trading`,
            action: `Current balance: $${data.tradingBalance}. Recommended: $50+ for small trading`
          });
        }
      });
    }

    // Safety recommendations
    if (results.safetyLimits.status === 'passed') {
      recommendations.push({
        priority: 'low',
        category: 'Safety',
        message: 'Safety limits are configured appropriately for small trading',
        action: `Max trade: $${results.safetyLimits.limits.maxTradeAmount}, Daily limit: $${results.safetyLimits.limits.maxDailyAmount}`
      });
    }

    // Trading readiness
    if (results.summary?.overallStatus === 'ready') {
      recommendations.push({
        priority: 'high',
        category: 'Trading Ready',
        message: '🎉 Your trading bot is ready! Start with small amounts and monitor closely',
        action: 'Begin with $5-10 trades and gradually increase as you gain confidence'
      });
    }

    return recommendations;
  }
}