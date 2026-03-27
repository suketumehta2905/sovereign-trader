import React from 'react';
import { fmt, fmtPct } from '../utils/formatting';
import { getSession, getISTTime } from '../utils/sessionDetection';
import { toggleTheme } from '../config/theme';

export default function Header({ prices, theme, onThemeChange, onLogoClick }) {
  const session = getSession();
  const [time, setTime] = React.useState(getISTTime());

  React.useEffect(() => {
    const id = setInterval(() => setTime(getISTTime()), 10000);
    return () => clearInterval(id);
  }, []);

  const handleTheme = () => {
    const next = toggleTheme();
    onThemeChange(next);
  };

  return (
    <header
      style={{
        background: 'var(--s1)',
        borderBottom: '1px solid var(--s3)',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        boxShadow: '0 2px 12px rgba(0,0,0,0.3)',
      }}
    >
      <div
        style={{
          maxWidth: 1600,
          margin: '0 auto',
          padding: '0 24px',
          display: 'flex',
          alignItems: 'center',
          height: 60,
          gap: 24,
        }}
      >
        {/* Logo */}
        <div
          onClick={onLogoClick}
          style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, cursor: 'pointer' }}
        >
          <div
            style={{
              width: 32, height: 32,
              background: 'var(--accent)',
              borderRadius: 8,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 16, fontWeight: 800, color: '#000',
            }}
          >
            ST
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--t1)', lineHeight: 1.1 }}>
              Sovereign Trader
            </div>
            <div style={{ fontSize: 10, color: 'var(--accent)', fontWeight: 600, letterSpacing: '1px' }}>
              v5.0 ICT/SMC
            </div>
          </div>
        </div>

        {/* Price strip (desktop only) */}
        <div
          className="price-strip"
          style={{
            flex: 1,
            display: 'flex',
            gap: 0,
            overflowX: 'auto',
            scrollbarWidth: 'none',
          }}
        >
          {prices.map(({ sym, data }) => {
            const isUp = (data?.change || 0) >= 0;
            return (
              <div
                key={sym.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '0 16px',
                  borderRight: '1px solid var(--s3)',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ color: sym.color, fontSize: 14 }}>{sym.icon}</span>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--t2)' }}>
                  {sym.id}
                </span>
                <span
                  className="mono"
                  style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)' }}
                >
                  {data?.price ? fmt(data.price, sym.priceDigits) : '—'}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: isUp ? 'var(--bull)' : 'var(--bear)',
                  }}
                >
                  {data?.changePct !== undefined ? fmtPct(data.changePct, 2) : ''}
                </span>
              </div>
            );
          })}
        </div>

        {/* Right controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
          {/* Session badge */}
          <div
            style={{
              padding: '4px 10px',
              borderRadius: 20,
              background: `${session.color}22`,
              border: `1px solid ${session.color}44`,
              display: 'flex', alignItems: 'center', gap: 6,
            }}
          >
            <div
              style={{
                width: 6, height: 6,
                borderRadius: '50%',
                background: session.active ? session.color : 'var(--t3)',
                animation: session.active ? 'pulse 2s infinite' : 'none',
              }}
            />
            <span style={{ fontSize: 12, fontWeight: 600, color: session.color }}>
              {session.name}
            </span>
          </div>

          {/* IST time */}
          <span className="mono" style={{ fontSize: 12, color: 'var(--t2)' }}>
            {time}
          </span>

          {/* Theme toggle */}
          <button
            onClick={handleTheme}
            className="btn-icon"
            title="Toggle theme"
            style={{ fontSize: 16 }}
          >
            {theme === 'dark' ? '☀' : '◑'}
          </button>
        </div>
      </div>

      {/* Mobile: hide price strip */}
      <style>{`
        @media (max-width: 768px) {
          .price-strip { display: none !important; }
        }
      `}</style>
    </header>
  );
}
