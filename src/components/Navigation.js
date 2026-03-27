import React from 'react';

const TABS = [
  { id: 'scanner',   label: 'Scanner',    icon: '⊞' },
  { id: 'signals',   label: 'Signals',    icon: '◎' },
  { id: 'paper',     label: 'Paper Trade',icon: '₹' },
  { id: 'wfo',       label: 'Walk-Forward', icon: '⟳' },
  { id: 'calculator',label: 'Calculator', icon: '⊕' },
  { id: 'tradelog',  label: 'Trade Log',  icon: '≡' },
  { id: 'knowledge', label: 'Knowledge',  icon: '⊗' },
  { id: 'settings',  label: 'Settings',   icon: '⚙' },
];

export default function Navigation({ activeTab, onTabChange }) {
  return (
    <nav
      style={{
        background: 'var(--s1)',
        borderBottom: '1px solid var(--s3)',
        overflowX: 'auto',
        WebkitOverflowScrolling: 'touch',
        scrollbarWidth: 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          maxWidth: 1600,
          margin: '0 auto',
          padding: '0 16px',
          minWidth: 'max-content',
        }}
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '14px 18px',
                background: 'none',
                border: 'none',
                borderBottom: active ? '2px solid var(--accent)' : '2px solid transparent',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: 14,
                fontWeight: active ? 700 : 500,
                color: active ? 'var(--accent)' : 'var(--t2)',
                whiteSpace: 'nowrap',
                transition: 'color 0.15s, border-color 0.15s',
                marginBottom: -1,
              }}
              onMouseEnter={(e) => {
                if (!active) e.currentTarget.style.color = 'var(--t1)';
              }}
              onMouseLeave={(e) => {
                if (!active) e.currentTarget.style.color = 'var(--t2)';
              }}
            >
              <span style={{ fontSize: 16 }}>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
