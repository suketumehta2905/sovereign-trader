import React from 'react';
import { fmt, fmtPct } from '../utils/formatting';
import { BiasTag, ConfidenceTag } from './Tag';

export default function ScannerCard({ sym, priceData, analysis, selected, onClick }) {
  const price     = priceData?.price;
  const changePct = priceData?.changePct;
  const score     = analysis?.score || 0;
  const bias      = analysis?.bias  || 'NEUTRAL';
  const conf      = analysis?.confidence || 'LOW';

  const isPriceUp = (priceData?.change || 0) >= 0;

  const scoreColor =
    score >= 70 ? 'var(--bull)' :
    score >= 45 ? 'var(--accent)' :
    'var(--bear)';

  return (
    <div
      className="card"
      onClick={onClick}
      style={{
        cursor: 'pointer',
        borderColor: selected ? `${sym.color}80` : undefined,
        boxShadow: selected ? `0 0 0 1px ${sym.color}40, 0 4px 20px ${sym.color}20` : undefined,
        transition: 'all 0.2s',
        userSelect: 'none',
      }}
    >
      {/* Header row */}
      <div className="flex items-center justify-between" style={{ marginBottom: 14 }}>
        <div className="flex items-center gap-8">
          <span style={{ fontSize: 22, color: sym.color }}>{sym.icon}</span>
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--t1)' }}>{sym.id}</div>
            <div className="label">{sym.name}</div>
          </div>
        </div>
        <ConfidenceTag confidence={conf} />
      </div>

      {/* Price */}
      <div style={{ marginBottom: 12 }}>
        <div
          className="mono"
          style={{
            fontSize: 26,
            fontWeight: 700,
            color: price ? 'var(--t1)' : 'var(--t3)',
            letterSpacing: '-0.5px',
          }}
        >
          {price ? fmt(price, sym.priceDigits) : '—'}
        </div>
        <div
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: isPriceUp ? 'var(--bull)' : 'var(--bear)',
            marginTop: 2,
          }}
        >
          {changePct !== undefined ? fmtPct(changePct) : '—'}
        </div>
      </div>

      {/* Confluence score bar */}
      <div style={{ marginBottom: 10 }}>
        <div className="flex justify-between items-center" style={{ marginBottom: 4 }}>
          <span className="label">Confluence</span>
          <span
            className="mono"
            style={{ fontSize: 13, fontWeight: 700, color: scoreColor }}
          >
            {score}
          </span>
        </div>
        <div className="score-bar">
          <div
            className="score-bar-fill"
            style={{
              width: `${Math.min(100, score)}%`,
              background: scoreColor,
            }}
          />
        </div>
      </div>

      {/* Bias + anchor status */}
      <div className="flex items-center justify-between">
        <BiasTag bias={bias} />
        <span className="label" style={{ color: sym.color }}>
          {selected ? '● SELECTED' : 'Click to chart'}
        </span>
      </div>

      {/* Signal gate status */}
      {analysis && (() => {
        const isValid   = analysis.anchorsPassed && !analysis.penaltyKilled && analysis.score > 0;
        const isPenKill = analysis.anchorsPassed && analysis.penaltyKilled;
        const isAnchFail= !analysis.anchorsPassed;
        const bgColor   = isValid   ? 'rgba(34,197,94,0.12)'  :
                          isPenKill ? 'rgba(234,179,8,0.12)'  :
                          isAnchFail? 'rgba(239,68,68,0.10)'  : 'rgba(255,255,255,0.04)';
        const txtColor  = isValid   ? 'var(--bull)' :
                          isPenKill ? 'var(--accent)' :
                          isAnchFail? 'var(--bear)'   : 'var(--t3)';
        const brdColor  = isValid   ? 'rgba(34,197,94,0.25)'  :
                          isPenKill ? 'rgba(234,179,8,0.30)'  :
                          isAnchFail? 'rgba(239,68,68,0.22)'  : 'var(--s3)';

        const topFailedAnchor = (analysis.anchorFailed || [])[0] || '';
        const topPenalty = (analysis.penalties || [])[0];

        const msg = isValid
          ? `✓ Valid  •  −${analysis.penaltyTotal || 0}pts penalty`
          : isPenKill
            ? `⚡ Rejected by penalties (−${analysis.penaltyTotal}pts)`
            : isAnchFail
              ? `✗ ${topFailedAnchor.replace(/^Anchor \d+: /, '')}`
              : 'Awaiting…';

        return (
          <div style={{
            marginTop: 8, padding: '4px 8px', borderRadius: 5,
            fontSize: 10, fontWeight: 700, textAlign: 'center',
            background: bgColor, color: txtColor, border: `1px solid ${brdColor}`,
          }}>
            {msg}
          </div>
        );
      })()}

      {/* Loading pulse */}
      {!price && (
        <div
          className="animate-pulse"
          style={{
            position: 'absolute',
            top: 8, right: 8,
            width: 8, height: 8,
            borderRadius: '50%',
            background: 'var(--t3)',
          }}
        />
      )}
    </div>
  );
}
