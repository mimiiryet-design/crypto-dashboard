import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import viteCompression from 'vite-plugin-compression';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const plugins = [react()];
  
  // Add compression plugin for production builds
  if (mode === 'production') {
    plugins.push(
      viteCompression({
        algorithm: 'gzip',
        ext: '.gz',
      }),
      viteCompression({
        algorithm: 'brotliCompress',
        ext: '.br',
      })
    );
  }
  
  // Add bundle analyzer in analyze mode
  if (mode === 'analyze') {
    plugins.push(
      visualizer({
        open: true,
        filename: 'dist/stats.html',
        gzipSize: true,
        brotliSize: true,
      })
    );
  }
  
  return {
    plugins,
    server: {
      proxy: {
        '/api/bot': {
          target: 'http://localhost:3001',
          changeOrigin: true,
          secure: false
        },
        '/api/coinbase-pro': {
          target: 'https://api.exchange.coinbase.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/coinbase-pro/, ''),
          secure: true,
          headers: {
            'User-Agent': 'crypto-dashboard/1.0.0'
          }
        },
        '/api/coinbase-advanced': {
          target: 'https://api.coinbase.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/coinbase-advanced/, ''),
          secure: true,
          headers: {
            'User-Agent': 'crypto-dashboard/1.0.0'
          },
          configure: (proxy, options) => {
            proxy.on('error', (err, req, res) => {
              console.log('Coinbase Advanced proxy error:', err);
            });
            proxy.on('proxyReq', (proxyReq, req, res) => {
              console.log('Coinbase Advanced proxy request:', req.method, req.url, '->', proxyReq.path);
            });
            proxy.on('proxyRes', (proxyRes, req, res) => {
              console.log('Coinbase Advanced proxy response:', proxyRes.statusCode, req.url);
            });
          }
        },
        '/api/binance': {
          target: 'https://api.binance.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/binance/, ''),
          secure: true,
          headers: {
            'User-Agent': 'crypto-dashboard/1.0.0'
          }
        },
        '/api/coingecko': {
          target: 'https://api.coingecko.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/coingecko/, ''),
          secure: true,
          headers: {
            'User-Agent': 'crypto-dashboard/1.0.0'
          }
        }
      }
    },
    build: {
      minify: 'terser', // Use terser for better minification
      terserOptions: {
        compress: {
          drop_console: true, // Remove console.log statements
          drop_debugger: true, // Remove debugger statements
          pure_funcs: ['console.log', 'console.info', 'console.debug'], // Remove specific functions
        },
        mangle: {
          safari10: true, // for better Safari 10 compatibility
        },
        format: {
          comments: false, // Remove comments
        },
      },
      rollupOptions: {
        input: './index.html',
        output: {
          manualChunks: {
            // Split vendor code into separate chunks
            'vendor-react': ['react', 'react-dom'],
            'vendor-charts': ['chart.js', 'react-chartjs-2', 'recharts'],
            'vendor-utils': ['axios', 'crypto-js', 'use-debounce'],
            'vendor-ai': [
              './src/ai/AdvancedSentimentAnalysis.js',
              './src/ai/PatternRecognitionEngine.js',
              './src/ai/NeuralPricePrediction.js'
            ],
          },
          // Optimize chunk size
          chunkFileNames: 'assets/[name]-[hash].js',
          entryFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash].[ext]',
        },
      },
      chunkSizeWarningLimit: 1000, // Increase the warning limit
      sourcemap: false, // Disable sourcemaps in production
      // Reduce CSS size
      cssCodeSplit: true,
      cssMinify: true,
    },
    optimizeDeps: {
      include: [
        'react', 
        'react-dom',
        'chart.js',
        'react-chartjs-2',
        'recharts'
      ], // Pre-bundle these dependencies
      exclude: [
        'backup_extracted',
        'backup_full_before_api_cleanup.zip'
      ] // Exclude test/backup directories
    },
    // Tree shaking optimization
    esbuild: {
      treeShaking: true,
    },
  };
});