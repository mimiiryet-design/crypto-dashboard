import { lazy } from 'react';

// Lazy load components to reduce initial bundle size
export const BacktestingPanel = lazy(() => import('./components/BacktestingPanel'));
export const StrategyComparison = lazy(() => import('./components/StrategyComparison'));
export const AdvancedBacktestingPanel = lazy(() => import('./components/AdvancedBacktestingPanel'));
export const SimpleApiKeyManager = lazy(() => import('./components/SimpleApiKeyManager'));

// Lazy load AI components which are likely large
export const NeuralPricePrediction = lazy(() => import('./services/NeuralPricePrediction').then(module => ({ 
  default: module.NeuralPricePrediction 
})));
export const AdvancedSentimentAnalysis = lazy(() => import('./ai/AdvancedSentimentAnalysis').then(module => ({ 
  default: module.AdvancedSentimentAnalysis 
})));
export const PatternRecognitionEngine = lazy(() => import('./ai/PatternRecognitionEngine').then(module => ({ 
  default: module.PatternRecognitionEngine 
})));