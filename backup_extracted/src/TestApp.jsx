import React from 'react';

function TestApp() {
  console.log('TestApp rendering...');
  
  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '20px',
      color: 'white'
    }}>
      <h1>🚀 Test App - This should be visible!</h1>
      <p>If you can see this, the basic React setup is working.</p>
      <div style={{
        background: 'rgba(255,255,255,0.1)',
        padding: '20px',
        borderRadius: '10px',
        marginTop: '20px'
      }}>
        <h2>Test Panel</h2>
        <p>This is a test panel to verify rendering.</p>
      </div>
    </div>
  );
}

export default TestApp;