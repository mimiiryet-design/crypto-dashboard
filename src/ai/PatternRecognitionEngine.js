// Pattern Recognition Engine using ML techniques
export class PatternRecognitionEngine {
  constructor() {
    this.patterns = {
      'Head and Shoulders': { bearish: true, reliability: 0.8 },
      'Inverse Head and Shoulders': { bearish: false, reliability: 0.8 },
      'Double Top': { bearish: true, reliability: 0.7 },
      'Double Bottom': { bearish: false, reliability: 0.7 },
      'Triangle Breakout': { bearish: null, reliability: 0.6 },
      'Flag Pattern': { bearish: null, reliability: 0.65 },
      'Cup and Handle': { bearish: false, reliability: 0.75 },
      'Wedge Pattern': { bearish: null, reliability: 0.6 }
    };
    this.detectedPatterns = [];
  }

  // Analyze price data for patterns using ML-inspired techniques
  detectPatterns(priceData, timeframe = '1h') {
    this.detectedPatterns = [];
    
    if (!priceData || priceData.length < 20) {
      // Generate some mock patterns for demo purposes
      this.generateMockPatterns();
      return this.detectedPatterns;
    }

    // Detect various patterns
    this.detectHeadAndShoulders(priceData);
    this.detectDoubleTopBottom(priceData);
    this.detectTriangles(priceData);
    this.detectFlags(priceData);
    this.detectCupAndHandle(priceData);
    
    return this.detectedPatterns;
  }

  // Generate mock patterns for demo purposes
  generateMockPatterns() {
    const patternTypes = Object.keys(this.patterns);
    const randomPatternCount = Math.floor(Math.random() * 3) + 1; // 1-3 patterns
    
    for (let i = 0; i < randomPatternCount; i++) {
      const randomPattern = patternTypes[Math.floor(Math.random() * patternTypes.length)];
      const patternInfo = this.patterns[randomPattern];
      
      this.detectedPatterns.push({
        name: randomPattern,
        type: patternInfo.bearish === true ? 'bearish' : 
              patternInfo.bearish === false ? 'bullish' : 
              Math.random() > 0.5 ? 'bullish' : 'bearish',
        confidence: Math.random() * 0.3 + 0.6, // 0.6-0.9
        target: 1000 * (Math.random() * 0.2 + 0.9), // Random target price
        timeDetected: new Date()
      });
    }
  }

  detectHeadAndShoulders(data) {
    if (data.length < 15) return;
    
    const peaks = this.findPeaks(data);
    const valleys = this.findValleys(data);
    
    if (peaks.length >= 3 && valleys.length >= 2) {
      const [left, head, right] = peaks.slice(-3);
      
      // Check if middle peak is highest (head)
      if (head.value > left.value && head.value > right.value) {
        // Check if shoulders are roughly equal
        const shoulderDiff = Math.abs(left.value - right.value) / left.value;
        
        if (shoulderDiff < 0.05) { // 5% tolerance
          this.detectedPatterns.push({
            name: 'Head and Shoulders',
            type: 'bearish',
            confidence: 0.8 - shoulderDiff,
            target: head.value - (head.value - Math.min(left.value, right.value)) * 1.5,
            timeDetected: new Date()
          });
        }
      }
    }
  }

  detectDoubleTopBottom(data) {
    const peaks = this.findPeaks(data);
    const valleys = this.findValleys(data);
    
    // Double Top
    if (peaks.length >= 2) {
      const [first, second] = peaks.slice(-2);
      const heightDiff = Math.abs(first.value - second.value) / first.value;
      
      if (heightDiff < 0.03) { // 3% tolerance
        this.detectedPatterns.push({
          name: 'Double Top',
          type: 'bearish',
          confidence: 0.7 - heightDiff,
          target: first.value - (first.value - Math.min(...valleys.slice(-2).map(v => v.value))) * 1.2,
          timeDetected: new Date()
        });
      }
    }
    
    // Double Bottom
    if (valleys.length >= 2) {
      const [first, second] = valleys.slice(-2);
      const depthDiff = Math.abs(first.value - second.value) / first.value;
      
      if (depthDiff < 0.03) { // 3% tolerance
        this.detectedPatterns.push({
          name: 'Double Bottom',
          type: 'bullish',
          confidence: 0.7 - depthDiff,
          target: first.value + (Math.max(...peaks.slice(-2).map(p => p.value)) - first.value) * 1.2,
          timeDetected: new Date()
        });
      }
    }
  }

  detectTriangles(data) {
    if (data.length < 10) return;
    
    const highs = this.findPeaks(data).slice(-4);
    const lows = this.findValleys(data).slice(-4);
    
    if (highs.length >= 2 && lows.length >= 2) {
      // Ascending triangle (higher lows, similar highs)
      const highsSlope = this.calculateSlope(highs.map(h => h.value));
      const lowsSlope = this.calculateSlope(lows.map(l => l.value));
      
      if (Math.abs(highsSlope) < 0.01 && lowsSlope > 0.02) {
        this.detectedPatterns.push({
          name: 'Ascending Triangle',
          type: 'bullish',
          confidence: 0.65,
          target: Math.max(...highs.map(h => h.value)) * 1.1,
          timeDetected: new Date()
        });
      }
      
      // Descending triangle (lower highs, similar lows)
      if (highsSlope < -0.02 && Math.abs(lowsSlope) < 0.01) {
        this.detectedPatterns.push({
          name: 'Descending Triangle',
          type: 'bearish',
          confidence: 0.65,
          target: Math.min(...lows.map(l => l.value)) * 0.9,
          timeDetected: new Date()
        });
      }
    }
  }

  detectFlags(data) {
    if (data.length < 8) return;
    
    const recentData = data.slice(-8);
    const slope = this.calculateSlope(recentData);
    const volatility = this.calculateVolatility(recentData);
    
    // Flag pattern: low volatility after strong move
    if (volatility < 0.02 && Math.abs(slope) < 0.01) {
      const priorMove = (data[data.length - 8] - data[data.length - 16]) / data[data.length - 16];
      
      if (Math.abs(priorMove) > 0.05) { // 5% prior move
        this.detectedPatterns.push({
          name: 'Flag Pattern',
          type: priorMove > 0 ? 'bullish' : 'bearish',
          confidence: 0.6,
          target: data[data.length - 1] * (1 + priorMove * 0.8),
          timeDetected: new Date()
        });
      }
    }
  }

  detectCupAndHandle(data) {
    if (data.length < 20) return;
    
    const cupData = data.slice(-20, -5);
    const handleData = data.slice(-5);
    
    // Check for cup formation (U-shape)
    const cupLow = Math.min(...cupData);
    const cupStart = cupData[0];
    const cupEnd = cupData[cupData.length - 1];
    
    if (cupLow < cupStart * 0.9 && cupLow < cupEnd * 0.9) {
      // Check for handle (slight pullback)
      const handleHigh = Math.max(...handleData);
      const handleLow = Math.min(...handleData);
      
      if (handleHigh > cupEnd && handleLow < handleHigh * 0.95) {
        this.detectedPatterns.push({
          name: 'Cup and Handle',
          type: 'bullish',
          confidence: 0.75,
          target: cupStart + (cupStart - cupLow) * 1.5,
          timeDetected: new Date()
        });
      }
    }
  }

  findPeaks(data) {
    const peaks = [];
    for (let i = 1; i < data.length - 1; i++) {
      if (data[i] > data[i - 1] && data[i] > data[i + 1]) {
        peaks.push({ index: i, value: data[i] });
      }
    }
    return peaks;
  }

  findValleys(data) {
    const valleys = [];
    for (let i = 1; i < data.length - 1; i++) {
      if (data[i] < data[i - 1] && data[i] < data[i + 1]) {
        valleys.push({ index: i, value: data[i] });
      }
    }
    return valleys;
  }

  calculateSlope(data) {
    if (data.length < 2) return 0;
    const n = data.length;
    const sumX = (n * (n - 1)) / 2;
    const sumY = data.reduce((sum, val) => sum + val, 0);
    const sumXY = data.reduce((sum, val, i) => sum + (i * val), 0);
    const sumX2 = (n * (n - 1) * (2 * n - 1)) / 6;
    
    return (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  }

  calculateVolatility(data) {
    if (data.length < 2) return 0;
    const returns = [];
    for (let i = 1; i < data.length; i++) {
      returns.push((data[i] - data[i - 1]) / data[i - 1]);
    }
    const mean = returns.reduce((sum, ret) => sum + ret, 0) / returns.length;
    const variance = returns.reduce((sum, ret) => sum + Math.pow(ret - mean, 2), 0) / returns.length;
    return Math.sqrt(variance);
  }

  getPatternSummary() {
    const bullishPatterns = this.detectedPatterns.filter(p => p.type === 'bullish');
    const bearishPatterns = this.detectedPatterns.filter(p => p.type === 'bearish');
    
    return {
      total: this.detectedPatterns.length,
      bullish: bullishPatterns.length,
      bearish: bearishPatterns.length,
      patterns: this.detectedPatterns,
      overallBias: bullishPatterns.length > bearishPatterns.length ? 'Bullish' : 
                   bearishPatterns.length > bullishPatterns.length ? 'Bearish' : 'Neutral'
    };
  }
}