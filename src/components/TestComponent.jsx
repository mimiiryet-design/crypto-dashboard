import React from 'react';

const TestComponent = () => {
  console.log('TestComponent rendering...');
  
  return (
    <div style={{
      padding: '20px',
      background: 'white',
      color: 'black',
      border: '2px solid red',
      margin: '20px'
    }}>
      <h2>Test Component - This should be visible!</h2>
      <p>If you can see this, React is working.</p>
    </div>
  );
};

export default TestComponent;