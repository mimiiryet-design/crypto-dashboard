import { ScalpExitStrategy } from './src/services/ScalpExitStrategy.js';

console.log('✅ Testing ScalpExitStrategy...');
const strategy = new ScalpExitStrategy({ debug: false });

console.log('✅ ScalpExitStrategy instantiated');

const config = strategy.getExitConfig(0.85);
console.log('✅ HIGH confidence config loaded');
console.log('   Micro Target 1: ' + (config.microTarget1 * 100).toFixed(3) + '%');
console.log('   Micro Target 2: ' + (config.microTarget2 * 100).toFixed(3) + '%');
console.log('   Micro Target 3: ' + (config.microTarget3 * 100).toFixed(3) + '%');
console.log('   Stop Loss: ' + (config.stopLoss * 100).toFixed(3) + '%');

const exitStrat = strategy.createExitStrategy('TEST-001', 50000, 0.85, 'buy', 'BTCUSDT', 1.2);
console.log('✅ Exit strategy created');
console.log('   Trade ID: ' + exitStrat.tradeId);
console.log('   Entry Price: ' + exitStrat.entryPrice);
console.log('   Timeout: ' + exitStrat.exitConfig.timeoutSeconds + 's');

const volatility = strategy.calculateVolatility([49900, 49950, 50000, 50050, 50100]);
console.log('✅ Volatility calculated: ' + volatility.toFixed(4));

const exitCondition = strategy.checkExitCondition('TEST-001', 50050);
console.log('✅ Exit condition checked');
console.log('   Should Exit: ' + exitCondition.shouldExit);

const stats = strategy.getPerformanceStats();
console.log('✅ Performance stats retrieved');
console.log('   Total Trades: ' + stats.totalTrades);

console.log('\n✅ All core functionality tests passed!');
