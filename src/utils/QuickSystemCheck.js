/**
 * Quick System Check
 * Fast verification of critical systems before trading
 */

export class QuickSystemCheck {
  static async runQuickCheck() {
    const results = {
      timestamp: new Date().toISOString(),
      checks: {},
      overall: 'unknown',
      criticalIssues: [],
      warnings: []
    };

    console.log('🔍 Running Quick System Check...');

    // 1. Check if required modules can be imported
    try {
      const { ApiKeyManager } = await import('../services/ApiKeyManager');
      const apiKeyManager = new ApiKeyManager();
      const providers = apiKeyManager.getAvailableProviders();
      
      results.checks.apiKeyManager = {
        status: 'ok',
        providers: providers.length,
        tradingProviders: providers.filter(p => p.features.includes('trading')).length
      };

      if (providers.filter(p => p.features.includes('trading')).length === 0) {
        results.criticalIssues.push('No trading providers configured');
      }
    } catch (error) {
      results.checks.apiKeyManager = { status: 'error', error: error.message };
      results.criticalIssues.push('API Key Manager failed to load');
    }

    // 2. Check trading service
    try {
      const { tradingService } = await import('../services/TradingService');
      results.checks.tradingService = {
        status: 'ok',
        initialized: tradingService.isInitialized || false
      };
    } catch (error) {
      results.checks.tradingService = { status: 'error', error: error.message };
      results.criticalIssues.push('Trading Service not available');
    }

    // 3. Check AI modules
    try {
      const aiModules = [
        'AITradingSuggestions',
        'NeuralPricePrediction', 
        'PatternRecognitionEngine',
        'RiskAssessmentAI'
      ];

      let loadedModules = 0;
      for (const moduleName of aiModules) {
        try {
          await import(`../ai/${moduleName}`);
          loadedModules++;
        } catch (error) {
          console.warn(`AI module ${moduleName} not available:`, error.message);
        }
      }

      results.checks.aiModules = {
        status: loadedModules > 0 ? 'ok' : 'warning',
        loaded: loadedModules,
        total: aiModules.length
      };

      if (loadedModules === 0) {
        results.warnings.push('No AI modules available');
      }
    } catch (error) {
      results.checks.aiModules = { status: 'error', error: error.message };
      results.warnings.push('AI modules check failed');
    }

    // 4. Check safety wrapper
    try {
      const { SafeTradingWrapper } = await import('../services/SafeTradingWrapper');
      results.checks.safetyWrapper = { status: 'ok' };
    } catch (error) {
      results.checks.safetyWrapper = { status: 'error', error: error.message };
      results.criticalIssues.push('Safety wrapper not available');
    }

    // 5. Check portfolio manager
    try {
      const { portfolioManager } = await import('../services/PortfolioManager');
      results.checks.portfolioManager = { status: 'ok' };
    } catch (error) {
      results.checks.portfolioManager = { status: 'error', error: error.message };
      results.warnings.push('Portfolio manager not available');
    }

    // Determine overall status
    if (results.criticalIssues.length > 0) {
      results.overall = 'critical';
    } else if (results.warnings.length > 0) {
      results.overall = 'warning';
    } else {
      results.overall = 'ok';
    }

    console.log('✅ Quick System Check Complete:', results.overall);
    return results;
  }

  static async testMarketDataConnection() {
    console.log('📊 Testing Market Data Connection...');
    
    try {
      // Test via proxy to avoid CORS issues
      const proxyUrl = `${window.location.protocol}//${window.location.hostname}:3001/api/coingecko/api/v3/ping`;
      const response = await fetch(proxyUrl, {
        signal: AbortSignal.timeout(5000)
      });
      
      if (response.ok) {
        console.log('✅ Market Data Connection: OK');
        return { status: 'ok', provider: 'CoinGecko' };
      } else {
        console.log('⚠️ Market Data Connection: Issues detected');
        return { status: 'warning', error: `HTTP ${response.status}` };
      }
    } catch (error) {
      console.log('❌ Market Data Connection: Failed');
      return { status: 'error', error: error.message };
    }
  }

  static generateQuickReport(results) {
    const report = {
      summary: `System Status: ${results.overall.toUpperCase()}`,
      details: [],
      recommendations: []
    };

    // Add check details
    Object.entries(results.checks).forEach(([check, result]) => {
      const status = result.status === 'ok' ? '✅' : result.status === 'warning' ? '⚠️' : '❌';
      report.details.push(`${status} ${check}: ${result.status}`);
    });

    // Add issues
    results.criticalIssues.forEach(issue => {
      report.details.push(`🚨 CRITICAL: ${issue}`);
    });

    results.warnings.forEach(warning => {
      report.details.push(`⚠️ WARNING: ${warning}`);
    });

    // Add recommendations
    if (results.criticalIssues.length > 0) {
      report.recommendations.push('❌ System not ready for trading - resolve critical issues first');
      report.recommendations.push('🔧 Run full setup verification for detailed diagnostics');
    } else if (results.warnings.length > 0) {
      report.recommendations.push('⚠️ System ready with warnings - monitor closely');
      report.recommendations.push('🔍 Consider running full setup check for optimization');
    } else {
      report.recommendations.push('✅ All systems operational - ready for trading');
      report.recommendations.push('🚀 You can proceed with confidence');
    }

    return report;
  }
}

// Export for use in components
export default QuickSystemCheck;