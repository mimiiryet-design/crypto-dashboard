---
description: Repository Information Overview
alwaysApply: true
---

# Crypto Dashboard Information

## Summary
A React-based cryptocurrency dashboard application built with Vite, providing real-time market data, technical analysis, backtesting capabilities, and AI-powered trading suggestions. The application integrates with various cryptocurrency exchanges through APIs and includes advanced features like sentiment analysis, pattern recognition, and neural price prediction.

## Structure
- **src/**: Main source code directory containing React components, services, and utilities
- **src/components/**: UI components including dashboard, trading panels, and visualization tools
- **src/services/**: Service modules for data fetching, trading, and analysis
- **src/ai/**: AI and ML modules for price prediction, sentiment analysis, and pattern recognition
- **src/hooks/**: Custom React hooks for data fetching and state management
- **public/**: Static assets and public files
- **dist/**: Production build output directory

## Language & Runtime
**Language**: JavaScript (React)
**Version**: React 19.1.0
**Build System**: Vite 6.3.5
**Package Manager**: npm

## Dependencies
**Main Dependencies**:
- react, react-dom: UI framework and DOM manipulation
- chart.js, react-chartjs-2, recharts: Data visualization libraries
- axios: HTTP client for API requests
- binance-api-node, ccxt, coinbase-pro: Cryptocurrency exchange API clients
- crypto-js: Cryptographic functions
- react-window: Virtualized list component for performance

**Development Dependencies**:
- vite: Build tool and development server
- eslint: Code linting
- tailwindcss: Utility-first CSS framework
- rollup-plugin-visualizer: Bundle analysis
- vite-plugin-compression: Output compression

## Build & Installation
```bash
# Install dependencies
npm install

# Development server
npm run dev

# Production build
npm run build

# Preview production build
npm run previewcd

# Analyze bundle size
npm run analyze
```

## Main Components
**Entry Point**: src/main.jsx
**Core Components**:
- Dashboard.jsx: Main dashboard layout
- TradingPanel.jsx: Trading interface
- BacktestingPanel.jsx: Strategy backtesting
- AITradingBotPanel.jsx: AI-powered trading suggestions
- PerformanceTrackerPanel.jsx: Portfolio performance tracking

## AI/ML Features
**Neural Price Prediction**: Implements a neural network-inspired model for price predictions
**Sentiment Analysis**: Advanced sentiment analysis from multiple data sources
**Pattern Recognition**: Technical pattern detection using ML techniques
**Risk Assessment**: AI-powered risk evaluation for trading decisions

## Performance Optimization
- Code splitting with dynamic imports
- Bundle optimization with manual chunk splitting
- Compression with Brotli and Gzip
- Memoization for expensive calculations
- Virtualized lists for large datasets

## Styling
**Framework**: TailwindCSS 4.1.6
**Configuration**: Custom color palette and animations defined in tailwind.config.js