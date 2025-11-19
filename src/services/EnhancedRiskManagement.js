// Enhanced Risk Management System
export class EnhancedRiskManagement {
  constructor() {
    // Default risk management settings
    this.settings = {
      // Maximum drawdown settings
      maxAccountDrawdown: 0.15, // 15% maximum account drawdown
      maxPositionDrawdown: 0.25, // 25% maximum position drawdown
      
      // Position sizing settings
      defaultRiskPerTrade: 0.02, // 2% of account per trade by default
      maxRiskPerTrade: 0.05, // Maximum 5% risk per trade
      maxPositionSize: 0.20, // Maximum 20% of account in a single position
      
      // Stop loss settings
      baseStopLossPercent: 0.05, // 5% base stop loss
      volatilityMultiplier: 1.5, // Multiplier for volatility-based stops
      minStopLossPercent: 0.02, // Minimum 2% stop loss
      maxStopLossPercent: 0.15, // Maximum 15% stop loss
      
      // Correlation settings
      maxCorrelatedExposure: 0.30, // Maximum 30% in correlated assets
      correlationThreshold: 0.7, // Assets with correlation above 0.7 are considered correlated
      
      // Recovery mode settings
      recoveryModeThreshold: 0.10, // Enter recovery mode after 10% drawdown
      recoveryModeRiskReduction: 0.5, // Reduce risk by 50% in recovery mode
    };
    
    // Internal state
    this.state = {
      isRecoveryModeActive: false,
      peakAccountValue: 0,
      currentDrawdown: 0,
      riskLevel: 'Low',
      activePositions: [],
      correlationMatrix: {},
      lastUpdate: null
    };
  }
  
  // Update risk management settings
  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    return this.settings;
  }
  
  // Get current risk status
  getRiskStatus() {
    return {
      isRecoveryModeActive: this.state.isRecoveryModeActive,
      currentDrawdown: this.state.currentDrawdown,
      riskLevel: this.state.riskLevel,
      maxDrawdownSettings: {
        maxAccountDrawdown: this.settings.maxAccountDrawdown,
        maxPositionDrawdown: this.settings.maxPositionDrawdown
      },
      recoveryModeSettings: {
        threshold: this.settings.recoveryModeThreshold,
        riskReduction: this.settings.recoveryModeRiskReduction
      },
      lastUpdate: this.state.lastUpdate
    };
  }
  
  // Calculate position size based on risk parameters
  calculatePositionSize(params) {
    const { 
      symbol, 
      entryPrice, 
      stopLossPrice = null, 
      accountBalance, 
      marketData = null,
      riskPercent = null 
    } = params;
    
    // Get base risk percent, applying recovery mode if active
    let baseRiskPercent = riskPercent || this.settings.defaultRiskPerTrade;
    if (this.state.isRecoveryModeActive) {
      baseRiskPercent *= this.settings.recoveryModeRiskReduction;
    }
    
    // Ensure risk percent doesn't exceed maximum
    baseRiskPercent = Math.min(baseRiskPercent, this.settings.maxRiskPerTrade);
    
    // Calculate stop loss percentage
    let stopLossPercent;
    if (stopLossPrice) {
      // Use provided stop loss
      stopLossPercent = Math.abs((stopLossPrice - entryPrice) / entryPrice);
    } else {
      // Calculate dynamic stop loss
      stopLossPercent = this.calculateDynamicStopLoss(symbol, marketData);
    }
    
    // Calculate risk amount in account currency
    const riskAmount = accountBalance * baseRiskPercent;
    
    // Calculate position size based on risk and stop loss
    const positionSize = riskAmount / (entryPrice * stopLossPercent);
    const positionValue = positionSize * entryPrice;
    
    // Apply maximum position size constraint
    const maxPositionValue = accountBalance * this.settings.maxPositionSize;
    const adjustedPositionSize = positionValue > maxPositionValue 
      ? maxPositionValue / entryPrice 
      : positionSize;
    
    // Calculate final stop loss price if not provided
    const finalStopLossPrice = stopLossPrice || entryPrice * (1 - stopLossPercent);
    
    return {
      positionSize: adjustedPositionSize,
      positionValue: adjustedPositionSize * entryPrice,
      stopLossPrice: finalStopLossPrice,
      stopLossPercent: stopLossPercent,
      riskPercent: baseRiskPercent,
      maxPositionSize: maxPositionValue / entryPrice
    };
  }
  
  // Calculate dynamic stop loss based on market volatility
  calculateDynamicStopLoss(symbol, marketData) {
    // Base stop loss percentage
    let stopLossPercent = this.settings.baseStopLossPercent;
    
    // Adjust for volatility if we have the data
    if (marketData && marketData.volatility) {
      // Use ATR or other volatility measure to adjust stop loss
      const volatilityFactor = marketData.volatility * this.settings.volatilityMultiplier;
      stopLossPercent = Math.max(
        this.settings.minStopLossPercent,
        Math.min(this.settings.maxStopLossPercent, volatilityFactor)
      );
    }
    
    return stopLossPercent;
  }
  
  // Adjust stop loss based on price movement (trailing stop)
  adjustStopLoss(params) {
    const { 
      symbol, 
      entryPrice, 
      currentPrice, 
      currentStopLoss, 
      marketData = null,
      trailingPercent = 0.5 // Default to trailing 50% of the move
    } = params;
    
    // For long positions
    if (entryPrice < currentPrice) {
      // Calculate new stop loss based on trailing percentage
      const priceMove = currentPrice - entryPrice;
      const trailAmount = priceMove * trailingPercent;
      const newStopLoss = entryPrice + trailAmount;
      
      // Only adjust if new stop loss is higher than current
      if (newStopLoss > currentStopLoss) {
        return {
          isAdjusted: true,
          newStopLoss,
          adjustment: newStopLoss - currentStopLoss,
          reason: 'Trailing stop adjusted upward'
        };
      }
    }
    // For short positions
    else if (entryPrice > currentPrice) {
      // Calculate new stop loss based on trailing percentage
      const priceMove = entryPrice - currentPrice;
      const trailAmount = priceMove * trailingPercent;
      const newStopLoss = entryPrice - trailAmount;
      
      // Only adjust if new stop loss is lower than current
      if (newStopLoss < currentStopLoss) {
        return {
          isAdjusted: true,
          newStopLoss,
          adjustment: currentStopLoss - newStopLoss,
          reason: 'Trailing stop adjusted downward'
        };
      }
    }
    
    // No adjustment needed
    return {
      isAdjusted: false,
      newStopLoss: currentStopLoss,
      adjustment: 0,
      reason: 'No adjustment needed'
    };
  }
  
  // Validate trade against risk parameters
  validateTradeRisk(params) {
    const { 
      symbol, 
      side, 
      quantity, 
      entryPrice, 
      stopLossPrice, 
      accountBalance 
    } = params;
    
    const positionValue = quantity * entryPrice;
    const positionRisk = Math.abs((stopLossPrice - entryPrice) / entryPrice);
    const accountRiskAmount = positionValue * positionRisk;
    const accountRiskPercent = accountRiskAmount / accountBalance;
    
    const validations = [];
    let isValid = true;
    
    // Check if risk per trade exceeds maximum
    if (accountRiskPercent > this.settings.maxRiskPerTrade) {
      validations.push({
        check: 'maxRiskPerTrade',
        passed: false,
        message: `Risk per trade (${(accountRiskPercent * 100).toFixed(2)}%) exceeds maximum (${(this.settings.maxRiskPerTrade * 100).toFixed(2)}%)`
      });
      isValid = false;
    } else {
      validations.push({
        check: 'maxRiskPerTrade',
        passed: true,
        message: `Risk per trade (${(accountRiskPercent * 100).toFixed(2)}%) within limits`
      });
    }
    
    // Check if position size exceeds maximum
    const maxPositionValue = accountBalance * this.settings.maxPositionSize;
    if (positionValue > maxPositionValue) {
      validations.push({
        check: 'maxPositionSize',
        passed: false,
        message: `Position value (${positionValue.toFixed(2)}) exceeds maximum (${maxPositionValue.toFixed(2)})`
      });
      isValid = false;
    } else {
      validations.push({
        check: 'maxPositionSize',
        passed: true,
        message: `Position size within limits`
      });
    }
    
    // Check if stop loss is too far
    if (positionRisk > this.settings.maxStopLossPercent) {
      validations.push({
        check: 'stopLossDistance',
        passed: false,
        message: `Stop loss distance (${(positionRisk * 100).toFixed(2)}%) exceeds maximum (${(this.settings.maxStopLossPercent * 100).toFixed(2)}%)`
      });
      isValid = false;
    } else {
      validations.push({
        check: 'stopLossDistance',
        passed: true,
        message: `Stop loss distance within limits`
      });
    }
    
    // Check if in recovery mode
    if (this.state.isRecoveryModeActive) {
      validations.push({
        check: 'recoveryMode',
        passed: true,
        message: `Recovery mode is active, risk is reduced by ${(this.settings.recoveryModeRiskReduction * 100).toFixed(0)}%`
      });
    }
    
    return {
      isValid,
      validations,
      riskAmount: accountRiskAmount,
      riskPercent: accountRiskPercent,
      recoveryModeActive: this.state.isRecoveryModeActive
    };
  }
  
  // Update peak account value
  updatePeakAccountValue(currentValue) {
    if (currentValue > this.state.peakAccountValue) {
      this.state.peakAccountValue = currentValue;
    }
    
    // Update timestamp
    this.state.lastUpdate = new Date();
  }
  
  // Update portfolio and check drawdown
  onPortfolioUpdate(portfolioSummary) {
    // Update peak account value
    this.updatePeakAccountValue(portfolioSummary.totalValue);
    
    // Calculate current drawdown
    if (this.state.peakAccountValue > 0) {
      this.state.currentDrawdown = 1 - (portfolioSummary.totalValue / this.state.peakAccountValue);
      
      // Check if we need to enter recovery mode
      if (this.state.currentDrawdown >= this.settings.recoveryModeThreshold) {
        this.activateRecoveryMode();
      } else if (this.state.isRecoveryModeActive && this.state.currentDrawdown < this.settings.recoveryModeThreshold / 2) {
        // Exit recovery mode when drawdown is less than half the threshold
        this.deactivateRecoveryMode();
      }
      
      // Update risk level
      this.updateRiskLevel();
    }
    
    // Update active positions
    this.state.activePositions = portfolioSummary.positions || [];
  }
  
  // Activate recovery mode
  activateRecoveryMode() {
    if (!this.state.isRecoveryModeActive) {
      this.state.isRecoveryModeActive = true;
      console.log(`Recovery mode activated. Current drawdown: ${(this.state.currentDrawdown * 100).toFixed(2)}%`);
    }
  }
  
  // Deactivate recovery mode
  deactivateRecoveryMode() {
    if (this.state.isRecoveryModeActive) {
      this.state.isRecoveryModeActive = false;
      console.log(`Recovery mode deactivated. Current drawdown: ${(this.state.currentDrawdown * 100).toFixed(2)}%`);
    }
  }
  
  // Update risk level based on drawdown
  updateRiskLevel() {
    const drawdown = this.state.currentDrawdown;
    
    if (drawdown < 0.05) {
      this.state.riskLevel = 'Very Low';
    } else if (drawdown < 0.10) {
      this.state.riskLevel = 'Low';
    } else if (drawdown < 0.15) {
      this.state.riskLevel = 'Medium';
    } else if (drawdown < 0.20) {
      this.state.riskLevel = 'High';
    } else {
      this.state.riskLevel = 'Extreme';
    }
  }
  
  // Calculate correlation between assets
  updateCorrelationMatrix(correlationData) {
    this.state.correlationMatrix = correlationData;
  }
  
  // Check correlation risk for a symbol
  checkCorrelationRisk(symbol, positions, portfolioValue) {
    if (!positions || positions.length === 0) {
      return 1; // No adjustment needed
    }
    
    // Calculate total exposure to correlated assets
    let correlatedExposure = 0;
    
    for (const position of positions) {
      if (position.symbol !== symbol && 
          this.state.correlationMatrix[position.symbol] && 
          this.state.correlationMatrix[position.symbol][symbol] >= this.settings.correlationThreshold) {
        correlatedExposure += position.value / portfolioValue;
      }
    }
    
    // If correlated exposure exceeds threshold, reduce position size
    if (correlatedExposure > this.settings.maxCorrelatedExposure) {
      const reductionFactor = this.settings.maxCorrelatedExposure / correlatedExposure;
      return reductionFactor;
    }
    
    return 1; // No adjustment needed
  }
}

// Create singleton instance
export const enhancedRiskManagement = new EnhancedRiskManagement();