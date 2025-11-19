/**
 * Demo Toggle Component
 * Simple toggle to switch between the original app and the unified data demo
 */

import React, { useState } from 'react';
import UnifiedDataDemo from './UnifiedDataDemo';

const DemoToggle = ({ children }) => {
  const [showDemo, setShowDemo] = useState(false);

  if (showDemo) {
    return (
      <div>
        {/* Demo Mode Header */}
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 9999,
          background: 'linear-gradient(90deg, rgba(0,255,136,0.9), rgba(0,153,255,0.9))',
          color: 'white',
          padding: '10px 20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          boxShadow: '0 2px 10px rgba(0,0,0,0.3)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '20px' }}>🚀</span>
            <span style={{ fontWeight: 'bold' }}>Unified Data Fetching Demo</span>
            <span style={{ 
              background: 'rgba(255,255,255,0.2)', 
              padding: '2px 8px', 
              borderRadius: '12px',
              fontSize: '12px'
            }}>
              DEMO MODE
            </span>
          </div>
          <button
            onClick={() => setShowDemo(false)}
            style={{
              background: 'rgba(255,255,255,0.2)',
              border: '1px solid rgba(255,255,255,0.3)',
              color: 'white',
              padding: '8px 16px',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            ← Back to Original App
          </button>
        </div>
        
        {/* Demo Content */}
        <div style={{ paddingTop: '60px' }}>
          <UnifiedDataDemo />
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Demo Toggle Button */}
      <button
        onClick={() => setShowDemo(true)}
        style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          zIndex: 1000,
          background: 'linear-gradient(45deg, #00ff88, #0099ff)',
          border: 'none',
          color: 'white',
          padding: '15px 20px',
          borderRadius: '50px',
          cursor: 'pointer',
          fontWeight: 'bold',
          fontSize: '14px',
          boxShadow: '0 4px 20px rgba(0,255,136,0.3)',
          transition: 'all 0.3s ease',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}
        onMouseEnter={(e) => {
          e.target.style.transform = 'scale(1.05)';
          e.target.style.boxShadow = '0 6px 25px rgba(0,255,136,0.4)';
        }}
        onMouseLeave={(e) => {
          e.target.style.transform = 'scale(1)';
          e.target.style.boxShadow = '0 4px 20px rgba(0,255,136,0.3)';
        }}
      >
        <span style={{ fontSize: '18px' }}>🚀</span>
        <span>View Unified Data Demo</span>
      </button>

      {/* Original App Content */}
      {children}
    </div>
  );
};

export default DemoToggle;