/**
 * Fast Symbol Selector - Fixes Slow Loading Issues
 * Smart symbol selection with auto-suggestions and performance monitoring
 */

import React, { useState, useEffect } from 'react';
import { optimizedMarketDataService } from '../services/OptimizedMarketDataService';
import { validateSymbol, sanitizeInput } from '../utils/validation';

function FastSymbolSelector({ selectedSymbol, onSymbolChange, marketData, connectionStatus }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [popularSymbols, setPopularSymbols] = useState([]);
  const [loadingTimes, setLoadingTimes] = useState(new Map());

  // 🚀 COMPREHENSIVE SYMBOL INFO - ALL MAJOR CRYPTOCURRENCIES
  const symbolInfo = {
    // 🏆 TOP TIER
    'BTCUSDT': { name: 'Bitcoin', icon: '₿', color: '#f7931a', category: 'Top Tier' },
    'ETHUSDT': { name: 'Ethereum', icon: 'Ξ', color: '#627eea', category: 'Top Tier' },
    
    // 🥇 LARGE CAP
    'BNBUSDT': { name: 'Binance Coin', icon: '⬡', color: '#f3ba2f', category: 'Large Cap' },
    'SOLUSDT': { name: 'Solana', icon: '◎', color: '#9945ff', category: 'Large Cap' },
    'XRPUSDT': { name: 'Ripple', icon: '◉', color: '#23292f', category: 'Large Cap' },
    'ADAUSDT': { name: 'Cardano', icon: '₳', color: '#0033ad', category: 'Large Cap' },
    'AVAXUSDT': { name: 'Avalanche', icon: '🔺', color: '#e84142', category: 'Large Cap' },
    'DOTUSDT': { name: 'Polkadot', icon: '●', color: '#e6007a', category: 'Large Cap' },
    'TRXUSDT': { name: 'TRON', icon: '🔴', color: '#ff0013', category: 'Large Cap' },
    'LINKUSDT': { name: 'Chainlink', icon: '🔗', color: '#375bd2', category: 'Large Cap' },
    'MATICUSDT': { name: 'Polygon', icon: '⬟', color: '#8247e5', category: 'Large Cap' },
    'LTCUSDT': { name: 'Litecoin', icon: 'Ł', color: '#bfbbbb', category: 'Large Cap' },
    'TONUSDT': { name: 'Toncoin', icon: '💎', color: '#0088cc', category: 'Large Cap' },
    'BCHUSDT': { name: 'Bitcoin Cash', icon: '₿', color: '#8dc351', category: 'Large Cap' },
    'XLMUSDT': { name: 'Stellar', icon: '⭐', color: '#14b6e7', category: 'Large Cap' },
    'ATOMUSDT': { name: 'Cosmos', icon: '⚛️', color: '#2e3148', category: 'Large Cap' },
    'ETCUSDT': { name: 'Ethereum Classic', icon: '⟠', color: '#328332', category: 'Large Cap' },
    'FILUSDT': { name: 'Filecoin', icon: '📁', color: '#0090ff', category: 'Large Cap' },
    'LDOUSDT': { name: 'Lido DAO', icon: '🌊', color: '#00a3ff', category: 'Large Cap' },
    'APTUSDT': { name: 'Aptos', icon: '🅰️', color: '#00d4aa', category: 'Large Cap' },
    'NEARUSDT': { name: 'NEAR Protocol', icon: '🌐', color: '#00c08b', category: 'Large Cap' },
    'VETUSDT': { name: 'VeChain', icon: '✅', color: '#15bdff', category: 'Large Cap' },
    'ICPUSDT': { name: 'Internet Computer', icon: '∞', color: '#29abe2', category: 'Large Cap' },
    'HBARUSDT': { name: 'Hedera', icon: '♦️', color: '#000000', category: 'Large Cap' },
    'ALGOUSDT': { name: 'Algorand', icon: '◇', color: '#000000', category: 'Large Cap' },
    'QNTUSDT': { name: 'Quant', icon: '🔮', color: '#1a1a1a', category: 'Large Cap' },
    'FLOWUSDT': { name: 'Flow', icon: '🌊', color: '#00ef8b', category: 'Large Cap' },
    'EGLDUSDT': { name: 'MultiversX', icon: '⚡', color: '#1b46c2', category: 'Large Cap' },
    'XTZUSDT': { name: 'Tezos', icon: '🔷', color: '#2c7df7', category: 'Large Cap' },
    'AAVEUSDT': { name: 'Aave', icon: '👻', color: '#b6509e', category: 'DeFi' },
    'EOSUSDT': { name: 'EOS', icon: '⚫', color: '#000000', category: 'Large Cap' },
    'AXSUSDT': { name: 'Axie Infinity', icon: '🗡️', color: '#0055d4', category: 'Gaming' },
    'SANDUSDT': { name: 'The Sandbox', icon: '🏖️', color: '#00adef', category: 'Gaming' },
    'MANAUSDT': { name: 'Decentraland', icon: '🏝️', color: '#ff2d55', category: 'Gaming' },
    'THETAUSDT': { name: 'Theta Network', icon: '📺', color: '#2ab8e6', category: 'Large Cap' },
    'FTMUSDT': { name: 'Fantom', icon: '👻', color: '#1969ff', category: 'Large Cap' },
    'KLAYUSDT': { name: 'Klaytn', icon: '🔶', color: '#ff6600', category: 'Large Cap' },
    'XMRUSDT': { name: 'Monero', icon: '🔒', color: '#ff6600', category: 'Privacy' },
    'NEOUSDT': { name: 'Neo', icon: '🟢', color: '#58bf00', category: 'Large Cap' },
    'KSMUSDT': { name: 'Kusama', icon: '🐦', color: '#000000', category: 'Large Cap' },
    'ZILUSDT': { name: 'Zilliqa', icon: '⚡', color: '#49c1bf', category: 'Large Cap' },
    'WAVESUSDT': { name: 'Waves', icon: '🌊', color: '#0155ff', category: 'Large Cap' },
    
    // 🔥 DEFI TOKENS
    'MKRUSDT': { name: 'Maker', icon: '🏛️', color: '#1aab9b', category: 'DeFi' },
    'SNXUSDT': { name: 'Synthetix', icon: '⚡', color: '#5fcdf9', category: 'DeFi' },
    'COMPUSDT': { name: 'Compound', icon: '🏛️', color: '#00d395', category: 'DeFi' },
    'YFIUSDT': { name: 'yearn.finance', icon: '💰', color: '#006ae3', category: 'DeFi' },
    'UNIUSDT': { name: 'Uniswap', icon: '🦄', color: '#ff007a', category: 'DeFi' },
    'SUSHIUSDT': { name: 'SushiSwap', icon: '🍣', color: '#fa52a0', category: 'DeFi' },
    'CRVUSDT': { name: 'Curve DAO', icon: '📈', color: '#40649f', category: 'DeFi' },
    'BALUSDT': { name: 'Balancer', icon: '⚖️', color: '#1e1e1e', category: 'DeFi' },
    '1INCHUSDT': { name: '1inch', icon: '📐', color: '#94a6c8', category: 'DeFi' },
    'LRCUSDT': { name: 'Loopring', icon: '🔄', color: '#1c60ff', category: 'DeFi' },
    
    // 🎮 GAMING & METAVERSE
    'ENJUSDT': { name: 'Enjin Coin', icon: '🎮', color: '#624dbf', category: 'Gaming' },
    'CHZUSDT': { name: 'Chiliz', icon: '🌶️', color: '#cd212a', category: 'Gaming' },
    'GALAUSDT': { name: 'Gala', icon: '🎯', color: '#ffc000', category: 'Gaming' },
    'APEUSDT': { name: 'ApeCoin', icon: '🐵', color: '#0052ff', category: 'Gaming' },
    'GMTUSDT': { name: 'STEPN', icon: '👟', color: '#000000', category: 'Gaming' },
    'IMXUSDT': { name: 'Immutable X', icon: '❌', color: '#000000', category: 'Gaming' },
    'LOOKSUSDT': { name: 'LooksRare', icon: '👀', color: '#0ce466', category: 'Gaming' },
    'DYDXUSDT': { name: 'dYdX', icon: '📊', color: '#6966ff', category: 'DeFi' },
    'ENSUSDT': { name: 'Ethereum Name Service', icon: '🌐', color: '#5298ff', category: 'Web3' },
    'GRTUSDT': { name: 'The Graph', icon: '📊', color: '#6f4cff', category: 'Web3' },
    
    // 🐕 MEME COINS
    'DOGEUSDT': { name: 'Dogecoin', icon: '🐕', color: '#c2a633', category: 'Meme' },
    'SHIBUSDT': { name: 'Shiba Inu', icon: '🐕', color: '#ffa409', category: 'Meme' },
    'PEPEUSDT': { name: 'Pepe', icon: '🐸', color: '#00ff00', category: 'Meme' },
    'FLOKIUSDT': { name: 'Floki', icon: '🐕', color: '#f5b800', category: 'Meme' },
    'BONKUSDT': { name: 'Bonk', icon: '🐕', color: '#ff6b35', category: 'Meme' },
    'WIFUSDT': { name: 'dogwifhat', icon: '🐕', color: '#ff9500', category: 'Meme' },
    'BOMEUSDT': { name: 'Book of Meme', icon: '📚', color: '#ff4500', category: 'Meme' },
    'MEMEUSDT': { name: 'Memecoin', icon: '😂', color: '#ff69b4', category: 'Meme' },
    'DOGSUSDT': { name: 'Dogs', icon: '🐕', color: '#8b4513', category: 'Meme' },
    'NOTUSDT': { name: 'Notcoin', icon: '🚫', color: '#ff0000', category: 'Meme' },
    'HMSTRUSDT': { name: 'Hamster Kombat', icon: '🐹', color: '#ffa500', category: 'Meme' },
    'CATUSDT': { name: 'Cat in a Dogs World', icon: '🐱', color: '#ff1493', category: 'Meme' },
    'POPUSDT': { name: 'Popcat', icon: '🐱', color: '#ff6347', category: 'Meme' },
    'NEIROUSDT': { name: 'Neiro', icon: '🐕', color: '#daa520', category: 'Meme' },
    'MOODENGUSDT': { name: 'Moo Deng', icon: '🦛', color: '#ff69b4', category: 'Meme' },
    'GOATUSDT': { name: 'Goatseus Maximus', icon: '🐐', color: '#8b4513', category: 'Meme' },
    'ACTUSDT': { name: 'Achain', icon: '⛓️', color: '#4169e1', category: 'Blockchain' },
    'PNUTUSDT': { name: 'Peanut the Squirrel', icon: '🐿️', color: '#daa520', category: 'Meme' },
    'FREDUSDT': { name: 'Fred Energy', icon: '⚡', color: '#ffff00', category: 'Energy' },
    'CHILLGUYUSDT': { name: 'Just a Chill Guy', icon: '😎', color: '#00bfff', category: 'Meme' },
    'PONYUSDT': { name: 'Pony', icon: '🐴', color: '#ff1493', category: 'Meme' },
    
    // 🚀 AI & TECH
    'GRASSUSDT': { name: 'Grass', icon: '🌱', color: '#32cd32', category: 'AI' },
    'MOVEUSDT': { name: 'Move', icon: '🏃', color: '#ff4500', category: 'Tech' },
    'MEUSDT': { name: 'Me', icon: '👤', color: '#ff69b4', category: 'Social' },
    'HIPPOLUSDT': { name: 'Hippo', icon: '🦛', color: '#808080', category: 'Meme' },
    'KAIAUSDT': { name: 'Kaia', icon: '🌟', color: '#ffd700', category: 'Tech' },
    'SCRUSDT': { name: 'Scroll', icon: '📜', color: '#4169e1', category: 'Layer2' },
    'MORPHOUSDT': { name: 'Morpho', icon: '🔄', color: '#9370db', category: 'DeFi' },
    'VIRTUALUSDT': { name: 'Virtual Protocol', icon: '🌐', color: '#00ffff', category: 'AI' },
    'AIUSDT': { name: 'Sleepless AI', icon: '🤖', color: '#ff6347', category: 'AI' },
    'ZEUSUSDT': { name: 'Zeus Network', icon: '⚡', color: '#ffd700', category: 'Network' },
    'LQTYUSDT': { name: 'Liquity', icon: '💧', color: '#4169e1', category: 'DeFi' },
    'AEROUSDT': { name: 'Aerodrome Finance', icon: '✈️', color: '#87ceeb', category: 'DeFi' },
    'PENDLEUSDT': { name: 'Pendle', icon: '📈', color: '#ff4500', category: 'DeFi' },
    'JUPUSDT': { name: 'Jupiter', icon: '🪐', color: '#ffa500', category: 'DeFi' },
    'WLDUSDT': { name: 'Worldcoin', icon: '🌍', color: '#000000', category: 'AI' },
    'RENDERUSDT': { name: 'Render Token', icon: '🎨', color: '#ff6347', category: 'AI' },
    'ARKMUSDT': { name: 'Arkham', icon: '🔍', color: '#000000', category: 'Analytics' },
    'AGIXUSDT': { name: 'SingularityNET', icon: '🤖', color: '#4169e1', category: 'AI' },
    'FETUSDT': { name: 'Fetch.ai', icon: '🤖', color: '#0052ff', category: 'AI' },
    'OCEANUSDT': { name: 'Ocean Protocol', icon: '🌊', color: '#000000', category: 'AI' },
    'ARUSDT': { name: 'Arweave', icon: '📦', color: '#000000', category: 'Storage' },
    'STORJUSDT': { name: 'Storj', icon: '☁️', color: '#2683ff', category: 'Storage' },
    
    // 💰 STABLECOINS & OTHERS
    'USDCUSDT': { name: 'USD Coin', icon: '💵', color: '#2775ca', category: 'Stablecoin' },
    'BUSDUSDT': { name: 'Binance USD', icon: '💵', color: '#f0b90b', category: 'Stablecoin' },
    'TUSDUSDT': { name: 'TrueUSD', icon: '💵', color: '#002868', category: 'Stablecoin' },
    'DAIUSDT': { name: 'Dai', icon: '💵', color: '#f5ac37', category: 'Stablecoin' },
    'FRAXUSDT': { name: 'Frax', icon: '💵', color: '#000000', category: 'Stablecoin' },
    'LUSDUSDT': { name: 'Liquity USD', icon: '💵', color: '#745ddf', category: 'Stablecoin' },
    'PAXGUSDT': { name: 'PAX Gold', icon: '🥇', color: '#ffd700', category: 'Commodity' },
    'XAUTUSDT': { name: 'Tether Gold', icon: '🥇', color: '#ffd700', category: 'Commodity' },
    
    // 🏈 FAN TOKENS
    'PSGUSDT': { name: 'Paris Saint-Germain', icon: '⚽', color: '#004170', category: 'Fan Token' },
    'CITYUSDT': { name: 'Manchester City', icon: '⚽', color: '#6cabdd', category: 'Fan Token' },
    'BARUSDT': { name: 'FC Barcelona', icon: '⚽', color: '#a50044', category: 'Fan Token' },
    'JUVUSDT': { name: 'Juventus', icon: '⚽', color: '#000000', category: 'Fan Token' },
    'ACMUSDT': { name: 'AC Milan', icon: '⚽', color: '#fb090b', category: 'Fan Token' },
    'SANTOSUSDT': { name: 'Santos FC', icon: '⚽', color: '#000000', category: 'Fan Token' },
    
    // 🔒 PRIVACY COINS
    'ZECUSDT': { name: 'Zcash', icon: '🛡️', color: '#f4b728', category: 'Privacy' },
    'DASHUSDT': { name: 'Dash', icon: '💨', color: '#008de4', category: 'Privacy' },
    'DCRUSDT': { name: 'Decred', icon: '🔐', color: '#2ed6a1', category: 'Privacy' },
    
    // 🌐 EXCHANGE TOKENS
    'KCSUSDT': { name: 'KuCoin Shares', icon: '🔷', color: '#0093dd', category: 'Exchange' },
    'HTUSDT': { name: 'Huobi Token', icon: '🔶', color: '#1c6eff', category: 'Exchange' },
    'OKBUSDT': { name: 'OKB', icon: '🔵', color: '#3075ee', category: 'Exchange' },
    'CROUSDT': { name: 'Cronos', icon: '💎', color: '#103f68', category: 'Exchange' },
    'LEOUSDT': { name: 'LEO Token', icon: '🦁', color: '#ffa500', category: 'Exchange' },
    'NEXOUSDT': { name: 'Nexo', icon: '🏦', color: '#1a4199', category: 'Finance' }
  };

  useEffect(() => {
    setPopularSymbols(optimizedMarketDataService.getPopularSymbols());
  }, []);

  // Track loading performance
  useEffect(() => {
    if (connectionStatus === 'connecting') {
      const startTime = Date.now();
      setLoadingTimes(prev => new Map(prev.set(`${selectedSymbol}_start`, startTime)));
    } else if (connectionStatus === 'connected') {
      const startTime = loadingTimes.get(`${selectedSymbol}_start`);
      if (startTime) {
        const loadTime = Date.now() - startTime;
        setLoadingTimes(prev => {
          const newMap = new Map(prev);
          newMap.set(selectedSymbol, loadTime);
          newMap.delete(`${selectedSymbol}_start`);
          return newMap;
        });
      }
    }
  }, [connectionStatus, selectedSymbol, loadingTimes]);

  // State for validation
  const [symbolError, setSymbolError] = useState(null);

  // Handle search input with validation
  const handleSearchChange = (e) => {
    const rawValue = e.target.value;
    
    // Sanitize input to prevent XSS
    const value = sanitizeInput(rawValue);
    
    setSearchTerm(value);
    
    // Clear error when input changes
    setSymbolError(null);
    
    if (value.length > 0) {
      // Validate input for potentially harmful patterns
      if (/[<>{}()\\/]/.test(value)) {
        setSymbolError('Input contains invalid characters');
        return;
      }
      
      const filtered = popularSymbols.filter(symbol => {
        const info = symbolInfo[symbol];
        return symbol.toLowerCase().includes(value.toLowerCase()) ||
               info?.name?.toLowerCase().includes(value.toLowerCase());
      });
      
      // Add custom suggestions
      const customSuggestions = generateSuggestions(value);
      const allSuggestions = [...new Set([...filtered, ...customSuggestions])];
      
      setSuggestions(allSuggestions.slice(0, 8));
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  };

  // Generate smart suggestions
  const generateSuggestions = (input) => {
    const suggestions = [];
    const normalized = input.toLowerCase().replace(/[^a-z]/g, '');
    
    // Common crypto mappings
    const mappings = {
      'doge': 'DOGEUSDT',
      'dogecoin': 'DOGEUSDT',
      'bitcoin': 'BTCUSDT',
      'btc': 'BTCUSDT',
      'ethereum': 'ETHUSDT',
      'eth': 'ETHUSDT',
      'shiba': 'SHIBUSDT',
      'cardano': 'ADAUSDT',
      'ada': 'ADAUSDT',
      'solana': 'SOLUSDT',
      'sol': 'SOLUSDT',
      'ripple': 'XRPUSDT',
      'xrp': 'XRPUSDT',
      'bnb': 'BNBUSDT',
      'binance': 'BNBUSDT',
      'polygon': 'MATICUSDT',
      'matic': 'MATICUSDT',
      'avalanche': 'AVAXUSDT',
      'avax': 'AVAXUSDT',
      'chainlink': 'LINKUSDT',
      'link': 'LINKUSDT',
      'polkadot': 'DOTUSDT',
      'dot': 'DOTUSDT'
    };
    
    if (mappings[normalized]) {
      suggestions.push(mappings[normalized]);
    }
    
    // Add USDT suffix if not present
    if (!input.toUpperCase().includes('USDT') && !input.toUpperCase().includes('BUSD')) {
      suggestions.push(`${input.toUpperCase()}USDT`);
    }
    
    return suggestions;
  };

  // Handle symbol selection with validation
  const handleSymbolSelect = (symbol) => {
    // Validate and sanitize the symbol
    const { isValid, sanitized } = validateSymbol(symbol);
    
    if (!isValid) {
      setSymbolError(`Invalid symbol format. Using ${sanitized} instead.`);
      // Use the sanitized version instead
      symbol = sanitized;
    } else {
      setSymbolError(null);
    }
    
    setSearchTerm('');
    setShowSuggestions(false);
    onSymbolChange(symbol);
  };

  // Get loading time for display
  const getLoadingTime = (symbol) => {
    const time = loadingTimes.get(symbol);
    return time ? `${time}ms` : '';
  };

  // Get connection status color
  const getStatusColor = () => {
    switch (connectionStatus) {
      case 'connected': return 'text-green-400';
      case 'connecting': return 'text-yellow-400';
      case 'error': return 'text-red-400';
      case 'slow': return 'text-orange-400';
      default: return 'text-gray-400';
    }
  };

  return (
    <div className="space-y-4">
      {/* Current Symbol Display */}
      <div className="bg-gray-800 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="text-2xl">{symbolInfo[selectedSymbol]?.icon || '💰'}</span>
            <div>
              <h3 className="text-lg font-bold text-white">
                {symbolInfo[selectedSymbol]?.name || selectedSymbol}
              </h3>
              <div className="flex items-center space-x-2 text-sm">
                <span className="text-gray-400">{selectedSymbol}</span>
                <span className={`font-medium ${getStatusColor()}`}>
                  {connectionStatus}
                </span>
                {loadingTimes.get(selectedSymbol) && (
                  <span className="text-gray-500">
                    ({getLoadingTime(selectedSymbol)})
                  </span>
                )}
              </div>
            </div>
          </div>
          
          {marketData && (
            <div className="text-right">
              <div className="text-xl font-bold text-white">
                ${marketData.price?.toLocaleString()}
              </div>
              <div className={`text-sm ${marketData.change24h >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {marketData.change24h >= 0 ? '+' : ''}{marketData.change24h?.toFixed(2)}%
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <input
          type="text"
          value={searchTerm}
          onChange={handleSearchChange}
          placeholder="Search crypto (e.g., dogecoin, DOGE, bitcoin)..."
          className={`w-full bg-gray-700 border ${symbolError ? 'border-red-500' : 'border-gray-600'} rounded-lg px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 ${symbolError ? 'focus:ring-red-500' : 'focus:ring-blue-500'}`}
        />
        {symbolError && (
          <div className="text-red-500 text-xs mt-1 ml-1">
            {symbolError}
          </div>
        )}
        
        {/* Search Suggestions */}
        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-gray-800 border border-gray-600 rounded-lg shadow-lg z-10 max-h-64 overflow-y-auto">
            {suggestions.map((symbol) => (
              <button
                key={symbol}
                onClick={() => handleSymbolSelect(symbol)}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-700 transition-colors"
              >
                <div className="flex items-center space-x-3">
                  <span className="text-lg">{symbolInfo[symbol]?.icon || '💰'}</span>
                  <div>
                    <div className="text-white font-medium">
                      {symbolInfo[symbol]?.name || symbol}
                    </div>
                    <div className="text-gray-400 text-sm">{symbol}</div>
                  </div>
                </div>
                <div className="text-gray-500 text-sm">
                  {getLoadingTime(symbol)}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Popular Symbols Grid */}
      <div>
        <h4 className="text-gray-400 text-sm font-medium mb-3">Popular Cryptocurrencies</h4>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {popularSymbols.slice(0, 12).map((symbol) => (
            <button
              key={symbol}
              onClick={() => handleSymbolSelect(symbol)}
              className={`p-3 rounded-lg border transition-all ${
                selectedSymbol === symbol
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-gray-800 border-gray-600 text-gray-300 hover:bg-gray-700'
              }`}
            >
              <div className="flex items-center space-x-2">
                <span className="text-lg">{symbolInfo[symbol]?.icon || '💰'}</span>
                <div className="text-left">
                  <div className="text-sm font-medium">
                    {symbolInfo[symbol]?.name || symbol}
                  </div>
                  <div className="text-xs text-gray-400">{symbol}</div>
                </div>
              </div>
              {loadingTimes.get(symbol) && (
                <div className="text-xs text-gray-500 mt-1">
                  {getLoadingTime(symbol)}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Performance Tips */}
      <div className="bg-blue-900 border border-blue-700 rounded-lg p-4">
        <h4 className="text-blue-400 font-medium mb-2">💡 Performance Tips</h4>
        <ul className="text-blue-300 text-sm space-y-1">
          <li>• Use correct symbols: DOGEUSDT (not DODGECOIN)</li>
          <li>• Popular coins load faster due to caching</li>
          <li>• Data is cached for 5 seconds to improve speed</li>
          <li>• Multiple data sources ensure reliability</li>
        </ul>
      </div>

      {/* Common Issues Help */}
      {connectionStatus === 'error' && (
        <div className="bg-red-900 border border-red-700 rounded-lg p-4">
          <h4 className="text-red-400 font-medium mb-2">🚨 Common Issues</h4>
          <ul className="text-red-300 text-sm space-y-1">
            <li>• Check symbol format (e.g., DOGEUSDT not DOGE)</li>
            <li>• Some coins might not be available on Binance</li>
            <li>• Try popular alternatives from the grid above</li>
            <li>• Check your internet connection</li>
          </ul>
        </div>
      )}
    </div>
  );
}

export default FastSymbolSelector;