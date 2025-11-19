import React, { useState, useEffect } from 'react';

/* -------------------------------
   Strategy Optimization Engine
---------------------------------*/

class StrategyOptimizer {
  constructor(backtestingEngine) {
    this.backtestingEngine = backtestingEngine;
    this.optimizationResults = new Map();
    this.isOptimizing = false;
    this.currentProgress = 0;
    this.totalIterations = 0;
  }

  // Optimize strategy parameters using grid search
  async optimizeStrategy(strategyName, parameterRanges, optimizationTarget = 'sharpeRatio') {
    this.isOptimizing = true;
    this.currentProgress = 0;
    
    const strategy = this.backtestingEngine.strategies.get(strategyName);
    if (!strategy) {
      throw new Error(`Strategy ${strategyName} not found`);
    }

    // Generate parameter combinations
    const parameterCombinations = this.generateParameterCombinations(parameterRanges);
    this.totalIterations = parameterCombinations.length;
    
    const results = [];
    
    for (let i = 0; i < parameterCombinations.length; i++) {
      const params = parameterCombinations[i];
      
      try {
        // Run backtest with current parameter combination
        const result = await this.backtestingEngine.runBacktest(strategyName, params);
        
        results.push({
          parameters: params,
          metrics: result.metrics,
          score: this.calculateOptimizationScore(result.metrics, optimizationTarget),
          result
        });
        
        this.currentProgress = ((i + 1) / this.totalIterations) * 100;
        
        // Allow UI to update
        await new Promise(resolve => setTimeout(resolve, 10));
        
      } catch (error) {
        console.error(`Error optimizing parameters ${JSON.stringify(params)}:`, error);
      }
    }

    // Sort results by optimization score
    results.sort((a, b) => b.score - a.score);
    
    const optimizationResult = {
      strategyName,
      optimizationTarget,
      totalCombinations: parameterCombinations.length,
      results: results.slice(0, 50), // Keep top 50 results
      bestParameters: results[0]?.parameters,
      bestScore: results[0]?.score,
      bestMetrics: results[0]?.metrics,
      parameterRanges,
      timestamp: new Date()
    };

    this.optimizationResults.set(`${strategyName}_${Date.now()}`, optimizationResult);
    this.isOptimizing = false;
    
    return optimizationResult;
  }

  // Generate all parameter combinations for grid search
  generateParameterCombinations(parameterRanges) {
    const paramNames = Object.keys(parameterRanges);
    const combinations = [];

    const generateCombos = (index, currentCombo) => {
      if (index === paramNames.length) {
        combinations.push({ ...currentCombo });
        return;
      }

      const paramName = paramNames[index];
      const range = parameterRanges[paramName];
      
      if (range.type === 'range') {
        for (let value = range.min; value <= range.max; value += range.step) {
          currentCombo[paramName] = value;
          generateCombos(index + 1, currentCombo);
        }
      } else if (range.type === 'list') {
        for (const value of range.values) {
          currentCombo[paramName] = value;
          generateCombos(index + 1, currentCombo);
        }
      }
    };

    generateCombos(0, {});
    return combinations;
  }

  // Calculate optimization score based on target metric
  calculateOptimizationScore(metrics, target) {
    switch (target) {
      case 'sharpeRatio':
        return metrics.sharpeRatio;
      case 'totalReturn':
        return metrics.totalReturn;
      case 'profitFactor':
        return metrics.profitFactor;
      case 'winRate':
        return metrics.winRate;
      case 'composite':
        // Composite score combining multiple metrics
        return (
          metrics.sharpeRatio * 0.3 +
          (metrics.totalReturn / 100) * 0.25 +
          metrics.profitFactor * 0.2 +
          (metrics.winRate / 100) * 0.15 +
          (1 - metrics.maxDrawdown / 100) * 0.1
        );
      default:
        return metrics.sharpeRatio;
    }
  }

  // Walk-forward optimization
  async walkForwardOptimization(strategyName, parameterRanges, {
    optimizationPeriod = 252, // Trading days for optimization
    testPeriod = 63, // Trading days for testing
    stepSize = 21, // Days to step forward
    optimizationTarget = 'sharpeRatio'
  } = {}) {
    
    const historicalData = this.backtestingEngine.historicalData;
    if (historicalData.length < optimizationPeriod + testPeriod) {
      throw new Error('Insufficient historical data for walk-forward optimization');
    }

    const results = [];
    let currentStart = 0;
    
    while (currentStart + optimizationPeriod + testPeriod <= historicalData.length) {
      const optimizationEnd = currentStart + optimizationPeriod;
      const testEnd = optimizationEnd + testPeriod;
      
      // Set data for optimization period
      const optimizationData = historicalData.slice(currentStart, optimizationEnd);
      this.backtestingEngine.historicalData = optimizationData;
      
      // Optimize on this period
      const optimizationResult = await this.optimizeStrategy(
        strategyName, 
        parameterRanges, 
        optimizationTarget
      );
      
      // Test on out-of-sample period
      const testData = historicalData.slice(optimizationEnd, testEnd);
      this.backtestingEngine.historicalData = testData;
      
      const testResult = await this.backtestingEngine.runBacktest(
        strategyName, 
        optimizationResult.bestParameters
      );
      
      results.push({
        optimizationPeriod: {
          start: optimizationData[0].timestamp,
          end: optimizationData[optimizationData.length - 1].timestamp
        },
        testPeriod: {
          start: testData[0].timestamp,
          end: testData[testData.length - 1].timestamp
        },
        optimizedParameters: optimizationResult.bestParameters,
        optimizationMetrics: optimizationResult.bestMetrics,
        testMetrics: testResult.metrics
      });
      
      currentStart += stepSize;
    }

    // Restore original data
    this.backtestingEngine.historicalData = historicalData;
    
    return {
      strategyName,
      walkForwardResults: results,
      averageTestMetrics: this.calculateAverageMetrics(results.map(r => r.testMetrics)),
      stability: this.calculateStability(results)
    };
  }

  calculateAverageMetrics(metricsArray) {
    if (metricsArray.length === 0) return {};
    
    const keys = Object.keys(metricsArray[0]);
    const averages = {};
    
    keys.forEach(key => {
      if (typeof metricsArray[0][key] === 'number') {
        averages[key] = metricsArray.reduce((sum, metrics) => sum + metrics[key], 0) / metricsArray.length;
      }
    });
    
    return averages;
  }

  calculateStability(results) {
    const returns = results.map(r => r.testMetrics.totalReturn);
    const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length;
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length;
    const standardDeviation = Math.sqrt(variance);
    
    return {
      meanReturn: mean,
      standardDeviation,
      coefficientOfVariation: mean !== 0 ? standardDeviation / Math.abs(mean) : Infinity,
      consistency: returns.filter(r => r > 0).length / returns.length
    };
  }

  // Monte Carlo simulation for robustness testing
  async monteCarloSimulation(strategyName, parameters, {
    simulations = 1000,
    randomSeed = null,
    noiseLevel = 0.01
  } = {}) {
    
    const originalData = [...this.backtestingEngine.historicalData];
    const results = [];
    
    for (let i = 0; i < simulations; i++) {
      // Add random noise to historical data
      const noisyData = this.addNoiseToData(originalData, noiseLevel);
      this.backtestingEngine.historicalData = noisyData;
      
      try {
        const result = await this.backtestingEngine.runBacktest(strategyName, parameters);
        results.push(result.metrics);
      } catch (error) {
        console.error(`Monte Carlo simulation ${i} failed:`, error);
      }
      
      // Progress update
      if (i % 100 === 0) {
        await new Promise(resolve => setTimeout(resolve, 1));
      }
    }
    
    // Restore original data
    this.backtestingEngine.historicalData = originalData;
    
    return {
      strategyName,
      parameters,
      simulations: results.length,
      statistics: this.calculateMonteCarloStatistics(results)
    };
  }

  addNoiseToData(data, noiseLevel) {
    return data.map(bar => ({
      ...bar,
      close: bar.close * (1 + (Math.random() - 0.5) * noiseLevel),
      high: bar.high * (1 + (Math.random() - 0.5) * noiseLevel * 0.5),
      low: bar.low * (1 + (Math.random() - 0.5) * noiseLevel * 0.5),
      volume: bar.volume * (1 + (Math.random() - 0.5) * noiseLevel)
    }));
  }

  calculateMonteCarloStatistics(results) {
    if (results.length === 0) return {};
    
    const metrics = Object.keys(results[0]);
    const statistics = {};
    
    metrics.forEach(metric => {
      if (typeof results[0][metric] === 'number') {
        const values = results.map(r => r[metric]).sort((a, b) => a - b);
        const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
        const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
        
        statistics[metric] = {
          mean,
          median: values[Math.floor(values.length / 2)],
          standardDeviation: Math.sqrt(variance),
          min: values[0],
          max: values[values.length - 1],
          percentile5: values[Math.floor(values.length * 0.05)],
          percentile95: values[Math.floor(values.length * 0.95)],
          probabilityPositive: values.filter(v => v > 0).length / values.length
        };
      }
    });
    
    return statistics;
  }

  // Genetic Algorithm optimization
  async geneticAlgorithmOptimization(strategyName, parameterRanges, {
    populationSize = 50,
    generations = 100,
    mutationRate = 0.1,
    crossoverRate = 0.8,
    elitismRate = 0.1,
    optimizationTarget = 'sharpeRatio'
  } = {}) {
    
    // Initialize population
    let population = this.initializePopulation(parameterRanges, populationSize);
    const results = [];
    
    for (let generation = 0; generation < generations; generation++) {
      // Evaluate fitness for each individual
      const evaluatedPopulation = [];
      
      for (const individual of population) {
        try {
          const result = await this.backtestingEngine.runBacktest(strategyName, individual);
          const fitness = this.calculateOptimizationScore(result.metrics, optimizationTarget);
          
          evaluatedPopulation.push({
            parameters: individual,
            fitness,
            metrics: result.metrics
          });
        } catch (error) {
          evaluatedPopulation.push({
            parameters: individual,
            fitness: -Infinity,
            metrics: null
          });
        }
      }
      
      // Sort by fitness
      evaluatedPopulation.sort((a, b) => b.fitness - a.fitness);
      
      // Record best of generation
      results.push({
        generation,
        bestFitness: evaluatedPopulation[0].fitness,
        bestParameters: evaluatedPopulation[0].parameters,
        bestMetrics: evaluatedPopulation[0].metrics,
        averageFitness: evaluatedPopulation.reduce((sum, ind) => sum + ind.fitness, 0) / evaluatedPopulation.length
      });
      
      // Create next generation
      const nextGeneration = [];
      
      // Elitism - keep best individuals
      const eliteCount = Math.floor(populationSize * elitismRate);
      for (let i = 0; i < eliteCount; i++) {
        nextGeneration.push(evaluatedPopulation[i].parameters);
      }
      
      // Crossover and mutation
      while (nextGeneration.length < populationSize) {
        const parent1 = this.tournamentSelection(evaluatedPopulation);
        const parent2 = this.tournamentSelection(evaluatedPopulation);
        
        let offspring1, offspring2;
        if (Math.random() < crossoverRate) {
          [offspring1, offspring2] = this.crossover(parent1.parameters, parent2.parameters, parameterRanges);
        } else {
          offspring1 = parent1.parameters;
          offspring2 = parent2.parameters;
        }
        
        if (Math.random() < mutationRate) {
          offspring1 = this.mutate(offspring1, parameterRanges);
        }
        if (Math.random() < mutationRate) {
          offspring2 = this.mutate(offspring2, parameterRanges);
        }
        
        nextGeneration.push(offspring1);
        if (nextGeneration.length < populationSize) {
          nextGeneration.push(offspring2);
        }
      }
      
      population = nextGeneration;
      
      // Progress update
      this.currentProgress = ((generation + 1) / generations) * 100;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    
    return {
      strategyName,
      optimizationTarget,
      generations: results.length,
      results,
      bestParameters: results[results.length - 1].bestParameters,
      bestFitness: results[results.length - 1].bestFitness,
      bestMetrics: results[results.length - 1].bestMetrics,
      convergence: this.analyzeConvergence(results)
    };
  }

  initializePopulation(parameterRanges, size) {
    const population = [];
    
    for (let i = 0; i < size; i++) {
      const individual = {};
      
      Object.keys(parameterRanges).forEach(param => {
        const range = parameterRanges[param];
        
        if (range.type === 'range') {
          const steps = Math.floor((range.max - range.min) / range.step) + 1;
          const randomStep = Math.floor(Math.random() * steps);
          individual[param] = range.min + randomStep * range.step;
        } else if (range.type === 'list') {
          individual[param] = range.values[Math.floor(Math.random() * range.values.length)];
        }
      });
      
      population.push(individual);
    }
    
    return population;
  }

  tournamentSelection(population, tournamentSize = 3) {
    const tournament = [];
    
    for (let i = 0; i < tournamentSize; i++) {
      tournament.push(population[Math.floor(Math.random() * population.length)]);
    }
    
    return tournament.reduce((best, current) => 
      current.fitness > best.fitness ? current : best
    );
  }

  crossover(parent1, parent2, parameterRanges) {
    const offspring1 = {};
    const offspring2 = {};
    
    Object.keys(parameterRanges).forEach(param => {
      if (Math.random() < 0.5) {
        offspring1[param] = parent1[param];
        offspring2[param] = parent2[param];
      } else {
        offspring1[param] = parent2[param];
        offspring2[param] = parent1[param];
      }
    });
    
    return [offspring1, offspring2];
  }

  mutate(individual, parameterRanges) {
    const mutated = { ...individual };
    
    Object.keys(parameterRanges).forEach(param => {
      if (Math.random() < 0.1) { // 10% chance to mutate each parameter
        const range = parameterRanges[param];
        
        if (range.type === 'range') {
          const steps = Math.floor((range.max - range.min) / range.step) + 1;
          const randomStep = Math.floor(Math.random() * steps);
          mutated[param] = range.min + randomStep * range.step;
        } else if (range.type === 'list') {
          mutated[param] = range.values[Math.floor(Math.random() * range.values.length)];
        }
      }
    });
    
    return mutated;
  }

  analyzeConvergence(results) {
    const bestFitnesses = results.map(r => r.bestFitness);
    const averageFitnesses = results.map(r => r.averageFitness);
    
    // Calculate improvement rate
    const improvements = [];
    for (let i = 1; i < bestFitnesses.length; i++) {
      improvements.push(bestFitnesses[i] - bestFitnesses[i - 1]);
    }
    
    const recentImprovements = improvements.slice(-10);
    const averageRecentImprovement = recentImprovements.reduce((sum, imp) => sum + imp, 0) / recentImprovements.length;
    
    return {
      finalBestFitness: bestFitnesses[bestFitnesses.length - 1],
      finalAverageFitness: averageFitnesses[averageFitnesses.length - 1],
      totalImprovement: bestFitnesses[bestFitnesses.length - 1] - bestFitnesses[0],
      averageRecentImprovement,
      hasConverged: Math.abs(averageRecentImprovement) < 0.001,
      diversity: averageFitnesses[averageFitnesses.length - 1] / bestFitnesses[bestFitnesses.length - 1]
    };
  }

  getOptimizationProgress() {
    return {
      isOptimizing: this.isOptimizing,
      progress: this.currentProgress,
      totalIterations: this.totalIterations
    };
  }

  getAllOptimizationResults() {
    return Array.from(this.optimizationResults.values());
  }
}

export { StrategyOptimizer };