import React from 'react';

/**
 * StatBox — centered large value + small uppercase label
 * valueColor: CSS color string or CSS var (e.g. 'var(--bull)')
 */
export default function StatBox({ label, value, valueColor, subValue, style }) {
  return (
    <div className="stat-box" style={style}>
      <div
        className="stat-value mono"
        style={valueColor ? { color: valueColor } : undefined}
      >
        {value ?? '—'}
      </div>
      {subValue && (
        <div className="stat-value mono" style={{ fontSize: 13, marginTop: 2 }}>
          {subValue}
        </div>
      )}
      <div className="stat-label">{label}</div>
    </div>
  );
}
