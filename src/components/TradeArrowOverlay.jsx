import React, { useState, useEffect, useRef } from 'react';
import { tradeArrowManager } from '../services/TradeArrowManager';

/**
 * TradeArrowOverlay - Draggable arrows for BUY/UP and SELL/DOWN
 * Allows user to position arrows over actual buttons for bot to click
 */
const TradeArrowOverlay = ({ isVisible = true }) => {
  const [positions, setPositions] = useState(tradeArrowManager.getPositions());
  const [dragging, setDragging] = useState(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const buyArrowRef = useRef(null);
  const sellArrowRef = useRef(null);

  // Subscribe to position updates from other sources
  useEffect(() => {
    const unsubscribe = tradeArrowManager.subscribe((newPositions) => {
      setPositions(newPositions);
    });
    return unsubscribe;
  }, []);

  const handleMouseDown = (direction, e) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;
    setOffset({ x: offsetX, y: offsetY });
    setDragging(direction);
  };

  const handleMouseMove = (e) => {
    if (!dragging) return;

    const newX = e.clientX - offset.x;
    const newY = e.clientY - offset.y;

    // Keep within viewport
    const clampedX = Math.max(0, Math.min(newX, window.innerWidth - 60));
    const clampedY = Math.max(0, Math.min(newY, window.innerHeight - 60));

    setPositions((prev) => ({
      ...prev,
      [dragging]: { x: clampedX, y: clampedY }
    }));
  };

  const handleMouseUp = () => {
    if (dragging) {
      tradeArrowManager.updatePosition(dragging, positions[dragging].x, positions[dragging].y);
    }
    setDragging(null);
  };

  useEffect(() => {
    if (dragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [dragging, offset]);

  if (!isVisible) return null;

  const ArrowIcon = ({ direction }) => {
    if (direction === 'buy') {
      return (
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* UP arrow */}
          <circle cx="20" cy="20" r="18" fill="#10b981" opacity="0.9" stroke="#059669" strokeWidth="2" />
          <path
            d="M 20 10 L 28 22 L 24 22 L 24 30 L 16 30 L 16 22 L 12 22 Z"
            fill="white"
          />
        </svg>
      );
    } else {
      return (
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* DOWN arrow */}
          <circle cx="20" cy="20" r="18" fill="#ef4444" opacity="0.9" stroke="#dc2626" strokeWidth="2" />
          <path
            d="M 20 30 L 12 18 L 16 18 L 16 10 L 24 10 L 24 18 L 28 18 Z"
            fill="white"
          />
        </svg>
      );
    }
  };

  const Arrow = ({ direction, position }) => (
    <div
      ref={direction === 'buy' ? buyArrowRef : sellArrowRef}
      onMouseDown={(e) => handleMouseDown(direction, e)}
      style={{
        position: 'fixed',
        left: `${position.x}px`,
        top: `${position.y}px`,
        cursor: dragging === direction ? 'grabbing' : 'grab',
        zIndex: 9999,
        userSelect: 'none',
        transition: dragging === direction ? 'none' : 'all 0.2s ease'
      }}
    >
      <div style={{ position: 'relative' }}>
        <ArrowIcon direction={direction} />
        {/* Coordinates display */}
        <div
          style={{
            position: 'absolute',
            top: '45px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(0, 0, 0, 0.8)',
            color: 'white',
            padding: '4px 8px',
            borderRadius: '4px',
            fontSize: '10px',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            fontWeight: 'bold'
          }}
        >
          ({Math.round(position.x)}, {Math.round(position.y)})
        </div>
        {/* Direction label */}
        <div
          style={{
            position: 'absolute',
            top: '-20px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: direction === 'buy' ? '#10b981' : '#ef4444',
            color: 'white',
            padding: '2px 6px',
            borderRadius: '3px',
            fontSize: '10px',
            fontWeight: 'bold',
            pointerEvents: 'none'
          }}
        >
          {direction === 'buy' ? 'UP/BUY' : 'DOWN/SELL'}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <Arrow direction="buy" position={positions.buy} />
      <Arrow direction="sell" position={positions.sell} />

      {/* Control Panel */}
      <div
        style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          background: 'rgba(0, 0, 0, 0.9)',
          color: 'white',
          padding: '12px 16px',
          borderRadius: '8px',
          fontSize: '11px',
          zIndex: 9998,
          border: '1px solid #444',
          maxWidth: '250px'
        }}
      >
        <div style={{ marginBottom: '8px', fontWeight: 'bold', color: '#10b981' }}>
          🎯 Bot Arrow Positions
        </div>
        <div style={{ marginBottom: '6px' }}>
          <div style={{ color: '#10b981', marginBottom: '2px' }}>
            ▲ BUY/UP: ({Math.round(positions.buy.x)}, {Math.round(positions.buy.y)})
          </div>
          <div style={{ color: '#ef4444' }}>
            ▼ SELL/DOWN: ({Math.round(positions.sell.x)}, {Math.round(positions.sell.y)})
          </div>
        </div>
        <div style={{ fontSize: '10px', color: '#888', borderTop: '1px solid #444', paddingTop: '6px', marginTop: '6px' }}>
          💡 Drag arrows to position them over actual buttons. Bot will click here.
        </div>
        <button
          onClick={() => tradeArrowManager.reset()}
          style={{
            marginTop: '8px',
            width: '100%',
            padding: '4px',
            background: '#444',
            color: 'white',
            border: '1px solid #666',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '10px'
          }}
        >
          Reset Positions
        </button>
      </div>
    </>
  );
};

export default TradeArrowOverlay;