import React, { useState } from 'react';
import PerformanceTrackerPanel from './PerformanceTrackerPanel';

const PerformanceTrackerIntegration = ({ isOpen, onClose }) => {
  const [isMinimized, setIsMinimized] = useState(false);

  // No demo data generation - use only real trading data

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: '90%',
        maxWidth: '1200px',
        maxHeight: '90vh',
        overflowY: 'auto',
        backgroundColor: '#1a1a2e',
        borderRadius: '10px',
        boxShadow: '0 0 20px rgba(0, 0, 0, 0.5)',
        zIndex: 1000,
        padding: isMinimized ? '0' : '20px',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '12px 16px',
          background: 'linear-gradient(90deg, rgba(0,100,255,0.1), rgba(100,0,255,0.1))',
          borderBottom: isMinimized ? 'none' : '1px solid rgba(255,255,255,0.1)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ fontSize: '16px' }}>📊</div>
          <strong style={{ fontSize: '14px', color: 'white' }}>Performance Tracker</strong>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            style={{
              background: 'none',
              border: 'none',
              color: 'white',
              cursor: 'pointer',
              fontSize: '14px',
              padding: '4px',
            }}
          >
            {isMinimized ? '⬆️' : '⬇️'}
          </button>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255, 0, 0, 0.2)',
              border: '1px solid rgba(255, 0, 0, 0.3)',
              color: 'white',
              borderRadius: '50%',
              width: '30px',
              height: '30px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              fontSize: '18px'
            }}
          >
            ×
          </button>
        </div>
      </div>

      {/* Content */}
      {!isMinimized && (
        <div style={{ padding: '0 10px' }}>
          <PerformanceTrackerPanel />
        </div>
      )}
    </div>
  );
};

export default PerformanceTrackerIntegration;