/**
 * Button Coordinate Configuration Component
 * Allows users to input UP/DOWN button coordinates for Puppeteer bot
 * Coordinates should be captured from IQCent website via browser inspect tool
 */

import React, { useState, useEffect } from 'react';
import axios from 'axios';

export default function ButtonCoordinateConfig() {
  const [buyX, setBuyX] = useState('');
  const [buyY, setBuyY] = useState('');
  const [sellX, setSellX] = useState('');
  const [sellY, setSellY] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('idle'); // idle, success, error

  // Load existing coordinates on mount
  useEffect(() => {
    loadCoordinates();
  }, []);

  const loadCoordinates = async () => {
    try {
      const response = await axios.get('/api/bot/coordinates');
      if (response.data.buy && response.data.buy.set) {
        setBuyX(response.data.buy.x);
        setBuyY(response.data.buy.y);
      }
      if (response.data.sell && response.data.sell.set) {
        setSellX(response.data.sell.x);
        setSellY(response.data.sell.y);
      }
    } catch (error) {
      console.log('No coordinates found yet or error loading');
    }
  };

  const handleSave = async () => {
    // Validation
    if (!buyX || !buyY || !sellX || !sellY) {
      setMessage('❌ All fields are required');
      setStatus('error');
      return;
    }

    const buyXNum = parseInt(buyX);
    const buyYNum = parseInt(buyY);
    const sellXNum = parseInt(sellX);
    const sellYNum = parseInt(sellY);

    if (isNaN(buyXNum) || isNaN(buyYNum) || isNaN(sellXNum) || isNaN(sellYNum)) {
      setMessage('❌ All values must be numbers');
      setStatus('error');
      return;
    }

    if (buyXNum <= 0 || buyYNum <= 0 || sellXNum <= 0 || sellYNum <= 0) {
      setMessage('❌ Coordinates must be positive numbers');
      setStatus('error');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post('/api/bot/coordinates', {
        buy: { x: buyXNum, y: buyYNum },
        sell: { x: sellXNum, y: sellYNum }
      });

      setMessage('✅ Coordinates saved successfully!');
      setStatus('success');
      setTimeout(() => setStatus('idle'), 3000);
    } catch (error) {
      setMessage(`❌ Error saving coordinates: ${error.response?.data?.error || error.message}`);
      setStatus('error');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (window.confirm('Are you sure you want to reset all coordinates?')) {
      try {
        await axios.post('/api/bot/coordinates/reset');
        setBuyX('');
        setBuyY('');
        setSellX('');
        setSellY('');
        setMessage('✅ Coordinates reset');
        setStatus('success');
        setTimeout(() => setStatus('idle'), 2000);
      } catch (error) {
        setMessage(`❌ Error resetting: ${error.message}`);
        setStatus('error');
      }
    }
  };

  return (
    <div style={{
      background: 'rgba(15, 23, 42, 0.85)',
      borderRadius: '16px',
      padding: '20px',
      border: '1px solid rgba(148, 163, 184, 0.25)',
      color: '#e2e8f0',
      boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.45)',
      display: 'flex',
      flexDirection: 'column',
      height: '100%'
    }}>
      <h2 style={{
        fontSize: '1.5rem',
        fontWeight: 'bold',
        marginBottom: '16px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      }}>
        <span>🎯</span> IQCent Button Coordinates
      </h2>

      <div style={{
        background: 'rgba(30, 41, 59, 0.6)',
        borderLeft: '4px solid rgba(96, 165, 250, 0.5)',
        padding: '16px',
        marginBottom: '24px',
        borderRadius: '8px',
        border: '1px solid rgba(148, 163, 184, 0.15)'
      }}>
        <p style={{
          fontSize: '0.875rem',
          color: 'rgba(226, 232, 240, 0.8)',
          marginBottom: '8px'
        }}>
          <strong>📍 How to find coordinates:</strong>
        </p>
        <ol style={{
          fontSize: '0.875rem',
          color: 'rgba(226, 232, 240, 0.7)',
          listStyleType: 'decimal',
          listStylePosition: 'inside',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px'
        }}>
          <li>Start the bot to launch Puppeteer browser</li>
          <li>Right-click on the UP button in IQCent → Inspect</li>
          <li>In Console tab, run: <code style={{
            background: 'rgba(15, 23, 42, 0.8)',
            padding: '4px 8px',
            borderRadius: '4px',
            color: '#fbbf24',
            fontSize: '0.75rem'
          }}>let r = document.querySelector('[your-selector]').getBoundingClientRect(); console.log(Math.round(r.left + r.width/2), Math.round(r.top + r.height/2))</code></li>
          <li>Copy the X and Y values into the fields below</li>
        </ol>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '16px',
        marginBottom: '24px'
      }}>
        {/* UP/BUY Button Coordinates */}
        <div style={{
          background: 'rgba(30, 41, 59, 0.6)',
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid rgba(74, 222, 128, 0.3)'
        }}>
          <h3 style={{
            fontSize: '1.125rem',
            fontWeight: '600',
            color: 'rgba(74, 222, 128, 0.8)',
            marginBottom: '12px'
          }}>▲ UP/BUY Button</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: '500',
                color: 'rgba(226, 232, 240, 0.8)',
                marginBottom: '4px'
              }}>
                X Coordinate:
              </label>
              <input
                type="number"
                value={buyX}
                onChange={(e) => setBuyX(e.target.value)}
                placeholder="e.g., 1850"
                disabled={loading}
                style={{
                  width: '100%',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  borderRadius: '6px',
                  padding: '8px 12px',
                  color: '#e2e8f0',
                  fontSize: '0.875rem',
                  outline: 'none',
                  transition: 'all 200ms ease',
                  opacity: loading ? 0.6 : 1
                }}
                onFocus={(e) => e.target.style.borderColor = 'rgba(74, 222, 128, 0.5)'}
                onBlur={(e) => e.target.style.borderColor = 'rgba(148, 163, 184, 0.25)'}
              />
            </div>
            <div>
              <label style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: '500',
                color: 'rgba(226, 232, 240, 0.8)',
                marginBottom: '4px'
              }}>
                Y Coordinate:
              </label>
              <input
                type="number"
                value={buyY}
                onChange={(e) => setBuyY(e.target.value)}
                placeholder="e.g., 420"
                disabled={loading}
                style={{
                  width: '100%',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  borderRadius: '6px',
                  padding: '8px 12px',
                  color: '#e2e8f0',
                  fontSize: '0.875rem',
                  outline: 'none',
                  transition: 'all 200ms ease',
                  opacity: loading ? 0.6 : 1
                }}
                onFocus={(e) => e.target.style.borderColor = 'rgba(74, 222, 128, 0.5)'}
                onBlur={(e) => e.target.style.borderColor = 'rgba(148, 163, 184, 0.25)'}
              />
            </div>
          </div>
        </div>

        {/* DOWN/SELL Button Coordinates */}
        <div style={{
          background: 'rgba(30, 41, 59, 0.6)',
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid rgba(248, 113, 113, 0.3)'
        }}>
          <h3 style={{
            fontSize: '1.125rem',
            fontWeight: '600',
            color: 'rgba(248, 113, 113, 0.8)',
            marginBottom: '12px'
          }}>▼ DOWN/SELL Button</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: '500',
                color: 'rgba(226, 232, 240, 0.8)',
                marginBottom: '4px'
              }}>
                X Coordinate:
              </label>
              <input
                type="number"
                value={sellX}
                onChange={(e) => setSellX(e.target.value)}
                placeholder="e.g., 1850"
                disabled={loading}
                style={{
                  width: '100%',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  borderRadius: '6px',
                  padding: '8px 12px',
                  color: '#e2e8f0',
                  fontSize: '0.875rem',
                  outline: 'none',
                  transition: 'all 200ms ease',
                  opacity: loading ? 0.6 : 1
                }}
                onFocus={(e) => e.target.style.borderColor = 'rgba(248, 113, 113, 0.5)'}
                onBlur={(e) => e.target.style.borderColor = 'rgba(148, 163, 184, 0.25)'}
              />
            </div>
            <div>
              <label style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: '500',
                color: 'rgba(226, 232, 240, 0.8)',
                marginBottom: '4px'
              }}>
                Y Coordinate:
              </label>
              <input
                type="number"
                value={sellY}
                onChange={(e) => setSellY(e.target.value)}
                placeholder="e.g., 480"
                disabled={loading}
                style={{
                  width: '100%',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  borderRadius: '6px',
                  padding: '8px 12px',
                  color: '#e2e8f0',
                  fontSize: '0.875rem',
                  outline: 'none',
                  transition: 'all 200ms ease',
                  opacity: loading ? 0.6 : 1
                }}
                onFocus={(e) => e.target.style.borderColor = 'rgba(248, 113, 113, 0.5)'}
                onBlur={(e) => e.target.style.borderColor = 'rgba(148, 163, 184, 0.25)'}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Status Message */}
      {message && (
        <div
          style={{
            padding: '12px',
            borderRadius: '8px',
            marginBottom: '16px',
            fontSize: '0.875rem',
            fontWeight: '500',
            border: '1px solid',
            background: status === 'success'
              ? 'rgba(34, 197, 94, 0.1)'
              : status === 'error'
              ? 'rgba(248, 113, 113, 0.1)'
              : 'rgba(96, 165, 250, 0.1)',
            borderColor: status === 'success'
              ? 'rgba(74, 222, 128, 0.3)'
              : status === 'error'
              ? 'rgba(248, 113, 113, 0.3)'
              : 'rgba(96, 165, 250, 0.3)',
            color: status === 'success'
              ? 'rgba(134, 239, 172, 0.9)'
              : status === 'error'
              ? 'rgba(252, 165, 165, 0.9)'
              : 'rgba(147, 197, 253, 0.9)'
          }}
        >
          {message}
        </div>
      )}

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
        <button
          onClick={handleSave}
          disabled={loading}
          style={{
            flex: 1,
            background: loading ? 'rgba(59, 130, 246, 0.5)' : 'rgba(59, 130, 246, 0.8)',
            color: '#e2e8f0',
            fontWeight: '600',
            padding: '10px 16px',
            borderRadius: '8px',
            border: '1px solid rgba(96, 165, 250, 0.3)',
            cursor: loading ? 'not-allowed' : 'pointer',
            transition: 'all 200ms ease',
            fontSize: '0.875rem',
            opacity: loading ? 0.7 : 1
          }}
          onMouseOver={(e) => !loading && (e.target.style.background = 'rgba(59, 130, 246, 1)')}
          onMouseOut={(e) => !loading && (e.target.style.background = 'rgba(59, 130, 246, 0.8)')}
        >
          {loading ? '💾 Saving...' : '💾 Save Coordinates'}
        </button>
        <button
          onClick={handleReset}
          disabled={loading}
          style={{
            background: loading ? 'rgba(248, 113, 113, 0.5)' : 'rgba(248, 113, 113, 0.8)',
            color: '#e2e8f0',
            fontWeight: '600',
            padding: '10px 16px',
            borderRadius: '8px',
            border: '1px solid rgba(248, 113, 113, 0.3)',
            cursor: loading ? 'not-allowed' : 'pointer',
            transition: 'all 200ms ease',
            fontSize: '0.875rem',
            opacity: loading ? 0.7 : 1
          }}
          onMouseOver={(e) => !loading && (e.target.style.background = 'rgba(248, 113, 113, 1)')}
          onMouseOut={(e) => !loading && (e.target.style.background = 'rgba(248, 113, 113, 0.8)')}
        >
          🔄 Reset
        </button>
      </div>

      <div style={{
        padding: '12px',
        background: 'rgba(30, 41, 59, 0.6)',
        borderRadius: '8px',
        fontSize: '0.75rem',
        color: 'rgba(226, 232, 240, 0.7)',
        border: '1px solid rgba(148, 163, 184, 0.15)'
      }}>
        <p>
          <strong>💡 Tip:</strong> Once saved, the bot will click at these exact coordinates
          when executing trades. Verify coordinates are accurate before running extended trading sessions.
        </p>
      </div>
    </div>
  );
}