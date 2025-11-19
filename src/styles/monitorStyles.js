export const CardContainer = {
  background: 'rgba(15, 23, 42, 0.85)',
  borderRadius: '16px',
  padding: '20px',
  border: '1px solid rgba(148, 163, 184, 0.25)',
  color: '#e2e8f0',
  boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.45)'
};

export const HeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '16px 20px',
  borderBottom: '1px solid rgba(71, 85, 105, 0.25)',
  backgroundColor: 'rgba(15, 23, 42, 0.4)'
};

export const TitleStyle = {
  fontSize: '18px',
  fontWeight: 800,
  color: '#f8fafc',
  letterSpacing: '-0.02em'
};

export const TabButtonStyle = (isActive) => ({
  padding: '10px 16px',
  borderRadius: '8px',
  fontWeight: 600,
  fontSize: '12px',
  cursor: 'pointer',
  transition: 'all 200ms ease',
  background: isActive ? 'rgba(56, 189, 248, 0.2)' : 'rgba(71, 85, 105, 0.1)',
  color: isActive ? '#38bdf8' : '#94a3b8',
  border: isActive ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid rgba(71, 85, 105, 0.2)'
});

export const ActionButtonStyle = (variant = 'primary') => {
  const styles = {
    primary: {
      background: 'rgba(56, 189, 248, 0.2)',
      color: '#38bdf8',
      border: '1px solid rgba(56, 189, 248, 0.4)'
    },
    success: {
      background: 'rgba(34, 197, 94, 0.2)',
      color: '#22c55e',
      border: '1px solid rgba(34, 197, 94, 0.4)'
    },
    danger: {
      background: 'rgba(239, 68, 68, 0.2)',
      color: '#f87171',
      border: '1px solid rgba(239, 68, 68, 0.4)'
    }
  };

  return {
    padding: '10px 14px',
    borderRadius: '8px',
    fontWeight: 600,
    fontSize: '12px',
    cursor: 'pointer',
    transition: 'all 150ms ease',
    ...styles[variant]
  };
};

export const CardStyle = {
  background: 'rgba(15, 23, 42, 0.85)',
  borderRadius: '10px',
  padding: '14px',
  border: '1px solid rgba(71, 85, 105, 0.2)',
  color: '#e2e8f0',
  cursor: 'pointer',
  transition: 'all 200ms ease'
};

export const PanelContainerStyle = {
  background: 'rgba(8, 15, 30, 0.9)',
  borderRadius: '16px',
  padding: '20px',
  border: '1px solid rgba(71, 85, 105, 0.3)',
  color: '#e2e8f0'
};

export const PanelHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '20px',
  paddingBottom: '16px',
  borderBottom: '1px solid rgba(71, 85, 105, 0.2)'
};

export const ControlsGridStyle = {
  display: 'grid',
  gridTemplateColumns: '1fr auto auto auto',
  gap: '12px',
  marginBottom: '20px',
  alignItems: 'center',
  paddingBottom: '16px',
  borderBottom: '1px solid rgba(71, 85, 105, 0.15)'
};

export const SelectStyle = {
  padding: '6px 10px',
  background: 'rgba(30, 41, 59, 0.6)',
  color: '#e2e8f0',
  border: '1px solid rgba(71, 85, 105, 0.3)',
  borderRadius: '6px',
  fontSize: '12px'
};

export const SmallButtonStyle = (isActive = false, variant = 'primary') => {
  const variants = {
    primary: {
      active: { background: 'rgba(56, 189, 248, 0.2)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.4)' },
      inactive: { background: 'rgba(71, 85, 105, 0.1)', color: '#94a3b8', border: '1px solid rgba(71, 85, 105, 0.2)' }
    },
    success: {
      active: { background: 'rgba(34, 197, 94, 0.2)', color: '#22c55e', border: '1px solid rgba(34, 197, 94, 0.4)' },
      inactive: { background: 'rgba(71, 85, 105, 0.1)', color: '#94a3b8', border: '1px solid rgba(71, 85, 105, 0.2)' }
    },
    danger: {
      active: { background: 'rgba(239, 68, 68, 0.2)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.4)' },
      inactive: { background: 'rgba(71, 85, 105, 0.1)', color: '#94a3b8', border: '1px solid rgba(71, 85, 105, 0.2)' }
    }
  };

  return {
    padding: '6px 12px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: 600,
    transition: 'all 150ms ease',
    ...(isActive ? variants[variant].active : variants[variant].inactive)
  };
};

export const StatCardStyle = {
  background: 'rgba(30, 41, 59, 0.4)',
  border: '1px solid rgba(71, 85, 105, 0.2)',
  borderRadius: '8px',
  padding: '16px',
  textAlign: 'center'
};

export const TableStyle = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '12px'
};

export const TableHeaderStyle = {
  borderBottom: '1px solid rgba(71, 85, 105, 0.3)'
};

export const TableHeaderCellStyle = {
  padding: '10px',
  textAlign: 'left',
  color: '#94a3b8',
  fontWeight: 600
};

export const TableRowStyle = {
  borderBottom: '1px solid rgba(71, 85, 105, 0.15)'
};

export const TableCellStyle = {
  padding: '10px',
  color: '#e2e8f0'
};

export const ExportBoxStyle = {
  background: 'rgba(30, 41, 59, 0.4)',
  border: '1px solid rgba(71, 85, 105, 0.2)',
  borderRadius: '8px',
  padding: '16px'
};

export const SymbolCardBaseStyle = (directionColor, rgbValues) => ({
  ...CardStyle,
  border: `1.5px solid ${directionColor}`,
  borderOpacity: '0.3',
  background: `rgba(${rgbValues}, 0.05)`,
  transition: 'all 200ms ease'
});

export const DirectionColors = {
  BUY: { hex: '#22c55e', rgb: '34, 197, 94' },
  SELL: { hex: '#f87171', rgb: '239, 68, 68' },
  HOLD: { hex: '#fbbf24', rgb: '251, 191, 36' }
};

export const getDirectionColor = (direction) => DirectionColors[direction] || DirectionColors.HOLD;

export const DataFreshnessStyle = (isStale) => ({
  padding: '4px 8px',
  borderRadius: '4px',
  fontSize: '10px',
  fontWeight: 600,
  background: isStale ? 'rgba(239, 68, 68, 0.15)' : 'rgba(34, 197, 94, 0.15)',
  color: isStale ? '#f87171' : '#22c55e',
  marginTop: '4px'
});
