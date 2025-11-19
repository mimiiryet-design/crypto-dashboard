# IQCent DOM Selectors Reference

## Complete List of IQCent Selectors (Verified Working)

### Currency Selection
- **Selector**: `button.asset-button`
- **How it works**: Horizontal list of clickable buttons showing "Option 95% EUR/USD OTC$0.00"
- **Example**: To find EUR/USD button, search button text containing "EUR/USD"

### Trade Direction (UP/DOWN)
- **UP Button**: `button.call.order-button`
  - Text content: " UP "
  - Type: submit button
  
- **DOWN Button**: `button.put.order-button`
  - Text content: " DOWN "
  - Type: submit button

### Trade Amount Input
- **Selector**: `input[placeholder="Amount"]`
- **Type**: text input
- **Classes**: `inp no-space-blocking`
- **How it works**: Enter trade amount directly

### Time Selector
- **Container**: `app-form-field.time-select`
- **Input Component**: `app-html-input` (inside time-select)
- **Click Target**: The `app-html-input` component to open dropdown
- **Available Times**: 5s, 15s, 30s, 1m, 2m, 3m... 30m
- **Dropdown Overlay**: `cdk-overlay-container` with `[role="option"]` items

### Order Size Buttons
- **Selector**: `button.order-size-btn`
- **Options**: 
  - "$ 1" (active by default)
  - "$ 10"
  - "$ 50"
  - "All"

### Account/Balance Selector (First app-select)
- **Selector**: `app-select` (at index 0)
- **Content**: Shows "100.00 USD demo"
- **Purpose**: Account selector (not needed for trading)

## Implementation Notes

### Finding Elements
```javascript
// Currency button (horizontal tabs)
document.querySelector('button.asset-button')

// UP button
document.querySelector('button.call.order-button')

// DOWN button
document.querySelector('button.put.order-button')

// Trade amount
document.querySelector('input[placeholder="Amount"]')

// Time selector (clickable)
document.querySelectorAll('app-select')[1].querySelector('app-html-input')

// Order size buttons
document.querySelectorAll('button.order-size-btn')
```

### Interaction Pattern
1. **Currency**: Click the button directly
2. **UP/DOWN**: Click the button directly
3. **Amount**: Type into input field
4. **Time**: 
   - Click `app-html-input` to open dropdown
   - Wait for `cdk-overlay-container` to appear
   - Click option with matching text (e.g., "5s", "1m")
5. **Order Size**: Click the button with matching text

## Trade Execution Flow
1. Select currency button → wait 500ms
2. Validate trade type (check if OTC/Pool/Turbo)
3. Select time from dropdown → wait 500ms
4. Click UP or DOWN button → wait 800ms
5. Verify trade executed

## Status
✅ All selectors verified and working on IQCent
✅ Puppeteer can interact with all elements
✅ No coordinates needed - all DOM-based
