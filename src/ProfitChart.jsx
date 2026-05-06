import React, { useEffect, useRef } from 'react';

function TradingViewWidget({ symbol = 'BTCUSDT', theme = 'dark' }) {
  const containerRef = useRef(null);
  const widgetRef = useRef(null);

  useEffect(() => {
    // Clear previous widget
    if (containerRef.current) {
      containerRef.current.innerHTML = '';
    }

    // Create new widget container
    const widgetContainer = document.createElement('div');
    widgetContainer.className = 'tradingview-widget-container';
    widgetContainer.style.height = '100%';
    widgetContainer.style.width = '100%';
    
    const widgetDiv = document.createElement('div');
    widgetDiv.className = 'tradingview-widget';
    widgetDiv.style.height = '100%';
    widgetDiv.style.width = '100%';
    
    widgetContainer.appendChild(widgetDiv);
    
    if (containerRef.current) {
      containerRef.current.appendChild(widgetContainer);
    }

    // Create and configure the script
    const script = document.createElement('script');
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.async = true;
    script.type = 'text/javascript';
    
    // Convert symbol format for TradingView (BTC-USDT, BTCUSDT, etc.)
    let tradingViewSymbol = symbol;
    if (symbol.includes('-')) {
      // Coinbase format (BTC-USDT)
      tradingViewSymbol = `COINBASE:${symbol}`;
    } else if (symbol.endsWith('USDT')) {
      // Binance format (BTCUSDT)
      tradingViewSymbol = `BINANCE:${symbol}`;
    } else if (symbol.endsWith('USD')) {
      tradingViewSymbol = `COINBASE:${symbol}`;
    }

    const widgetConfig = {
      autosize: true,
      symbol: tradingViewSymbol,
      interval: "1", // 1 minute for live data
      timezone: "Etc/UTC",
      theme: theme === 'dark' ? 'dark' : 'light',
      style: "1", // Candlestick style
      locale: "en",
      enable_publishing: false,
      allow_symbol_change: true,
      container_id: widgetDiv.className,
      // Enable real-time data
      datafeed: undefined, // Use default TradingView datafeed for live data
      library_path: undefined,
      // Additional settings for better live data experience
      studies: [
        "Volume@tv-basicstudies",
        "RSI@tv-basicstudies",
        "MACD@tv-basicstudies"
      ],
      // Enable live data features
      enabled_features: [
        "study_templates",
        "use_localstorage_for_settings",
        "save_chart_properties_to_local_storage"
      ],
      disabled_features: [
        "header_symbol_search",
        "header_compare"
      ],
      // Ensure real-time updates
      debug: false,
      snapshot_url: undefined,
      // Force live data mode
      custom_css_url: undefined,
      loading_screen: { backgroundColor: theme === 'dark' ? '#131722' : '#ffffff' }
    };

    script.innerHTML = JSON.stringify(widgetConfig);
    
    widgetContainer.appendChild(script);
    widgetRef.current = widgetContainer;

    // Cleanup function
    return () => {
      if (widgetRef.current && widgetRef.current.parentNode) {
        widgetRef.current.parentNode.removeChild(widgetRef.current);
      }
    };
  }, [symbol, theme]); // Re-run when symbol or theme changes

  return (
    <div 
      ref={containerRef} 
      style={{ 
        height: '100%', 
        width: '100%',
        backgroundColor: theme === 'dark' ? '#131722' : '#ffffff'
      }}
    />
  );
}

// Also export the old component name for backward compatibility
export const TradingChart = TradingViewWidget;

export default TradingViewWidget;