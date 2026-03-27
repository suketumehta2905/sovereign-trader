import React, { useState } from 'react';
import { fmt, fmtTime } from '../utils/formatting';
import { BiasTag, ConfidenceTag } from './Tag';
import { openWhatsApp } from '../utils/notifications';
import { lsGet } from '../utils/localStorage';
import { LS_KEYS } from '../config/constants';
import { openPaperTrade } from '../utils/paperTrade';

export default function SignalCard({ signal }) {
  const sym = signal.symConfig || { priceDigits: 2, color: '#e2b340', icon: '⬙' };
  const [tradeMsg, setTradeMsg] = useState('');

  const handleWA = () => {
    const settings = lsGet(LS_KEYS.SETTINGS, {});
    const phone = settings.whatsappNumber || '';
    if (!phone) return alert('Set your WhatsApp number in Settings first.');
    openWhatsApp(phone, signal);
  };

  const handlePaperTrade = () => {
    const ok = openPaperTrade({
      symbol: signal.symbol,
      bias:   signal.bias,
      entry:  signal.entry,
      sl:     signal.sl,
      tp1:    signal.tp1,
      tp2:    signal.tp2 || null,
      score:  signal.score || 0,
      source: 'SIGNAL',
      lots:   1,
    });
    if (ok) {
      setTradeMsg('✓ Trade opened! Check Paper Trade tab.');
    } else {
      setTradeMsg('⚠ Missing entry / SL / TP — cannot open trade.');
    }
    setTimeout(() => setTradeMsg(''), 4000);
  };

  const scoreColor =
    signal.score >= 70 ? 'var(--bull)' :
    signal.score >= 45 ? 'var(--accent)' :
    'var(--bear)';

  return (
    <div
      className="card"
      style={{
        borderLeft: `3px solid ${signal.bias === 'LONG' ? 'var(--bull)' : signal.bias === 'SHORT' ? 'var(--bear)' : 'var(--t3)'}`,
        animation: 'fadeIn 0.3s ease',
      }}
    >
      {/* Header row */}
      <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
        <div className="flex items-center gap-8">
          <span style={{ color: sym.color, fontSize: 18 }}>{sym.icon || '●'}</span>
          <div>
            <span style={{ fontSize: 17, fontWeight: 700 }}>{signal.symbol}</span>
            <span className="label" style={{ marginLeft: 8 }}>{signal.timeframe}</span>
          </div>
        </div>
        <BiasTag bias={signal.bias} />
      </div>

      {/* Date + time stamp — prominent */}
      <div style={{
        fontSize: 12, fontFamily: 'JetBrains Mono, monospace',
        color: 'var(--t2)', marginBottom: 12,
        display: 'flex', alignItems: 'center', gap: 6,
      }}>
        <span style={{ opacity: 0.6 }}>🕐</span>
        {signal.timestamp
          ? new Date(signal.timestamp).toLocaleString('en-IN', {
              day: '2-digit', month: 'short', year: 'numeric',
              hour: '2-digit', minute: '2-digit', hour12: true,
            })
          : '—'}
      </div>

      {/* Score + Confidence — large prominent display */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14,
        padding: '10px 14px', background: 'var(--s2)', borderRadius: 8,
      }}>
        {/* Score big number */}
        <div style={{ textAlign: 'center', minWidth: 56 }}>
          <div className="mono" style={{ fontSize: 36, fontWeight: 900, lineHeight: 1, color: scoreColor }}>
            {signal.score ?? '—'}
          </div>
          <div style={{ fontSize: 10, color: 'var(--t3)', marginTop: 2, fontWeight: 600, letterSpacing: '0.5px' }}>
            SCORE
          </div>
        </div>
        <div style={{ width: 1, height: 44, background: 'var(--s3)' }} />
        {/* Confidence */}
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 11, color: 'var(--t3)', fontWeight: 600, marginBottom: 4 }}>CONFIDENCE</div>
          <ConfidenceTag confidence={signal.confidence} />
          <div className="score-bar" style={{ marginTop: 8 }}>
            <div className="score-bar-fill"
              style={{ width: `${Math.min(100, signal.score ?? 0)}%`, background: scoreColor }} />
          </div>
        </div>
      </div>

      {/* Levels */}
      <div className="stats-grid-2" style={{ marginBottom: 14 }}>
        {[
          { label: 'Entry',  val: signal.entry },
          { label: 'Stop Loss', val: signal.sl },
          { label: 'TP1',    val: signal.tp1 },
          { label: 'TP2',    val: signal.tp2 || '—' },
        ].map(({ label, val }) => (
          <div key={label} style={{ padding: '8px 12px', background: 'var(--s2)', borderRadius: 6 }}>
            <div className="label">{label}</div>
            <div className="mono" style={{ fontSize: 15, fontWeight: 600, marginTop: 2 }}>
              {val !== '—' ? fmt(val, sym.priceDigits) : '—'}
            </div>
          </div>
        ))}
      </div>

      {/* Anchor Conditions (Phase 1A) — show if present */}
      {signal.anchors && signal.anchors.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <div className="label" style={{ marginBottom: 6 }}>
            Anchor Conditions
            <span style={{
              marginLeft: 8, fontSize: 10, padding: '2px 7px', borderRadius: 4, fontWeight: 700,
              background: signal.anchorsPassed ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
              color: signal.anchorsPassed ? 'var(--bull)' : 'var(--bear)',
            }}>
              {signal.anchorsPassed ? '✓ ALL PASSED' : '✗ REJECTED'}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {signal.anchors.map((a, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '5px 10px', borderRadius: 6, fontSize: 11,
                background: a.passed ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)',
                border: `1px solid ${a.passed ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)'}`,
              }}>
                <span style={{ fontWeight: 800, color: a.passed ? 'var(--bull)' : 'var(--bear)' }}>
                  {a.passed ? '✓' : '✗'}
                </span>
                <span style={{ color: a.passed ? 'var(--t1)' : 'var(--t2)' }}>{a.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Penalty Factors */}
      {signal.factors && signal.factors.filter((f) => f.type === 'penalty').length > 0 && (() => {
        const penaltyFactors = signal.factors.filter((f) => f.type === 'penalty');
        const total = penaltyFactors.reduce((s, f) => s + (f.penalty || 0), 0);
        return (
          <div style={{ marginBottom: 12 }}>
            <div className="label" style={{ marginBottom: 6 }}>
              Penalty Factors
              <span style={{
                marginLeft: 8, fontSize: 10, padding: '2px 7px', borderRadius: 4, fontWeight: 700,
                background: signal.penaltyKilled ? 'rgba(239,68,68,0.15)' : 'rgba(234,179,8,0.15)',
                color: signal.penaltyKilled ? 'var(--bear)' : 'var(--accent)',
              }}>
                {signal.penaltyKilled ? `⚡ KILLED −${total}pts` : `−${total}pts`}
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {penaltyFactors.map((f, i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '5px 10px', borderRadius: 6, fontSize: 11,
                  background: 'rgba(239,68,68,0.08)',
                  border: '1px solid rgba(239,68,68,0.22)',
                }}>
                  <span style={{ color: 'var(--t2)' }}>{f.label}</span>
                  <span style={{ fontWeight: 800, color: 'var(--bear)', fontFamily: 'JetBrains Mono, monospace' }}>
                    −{f.penalty}pts
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Confluence Factors */}
      {signal.factors && signal.factors.filter((f) => f.type !== 'anchor' && f.type !== 'reject' && f.type !== 'penalty').length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <div className="label" style={{ marginBottom: 6 }}>Confluence Factors</div>
          <div className="flex" style={{ flexWrap: 'wrap', gap: 4 }}>
            {signal.factors
              .filter((f) => f.type !== 'anchor' && f.type !== 'reject' && f.type !== 'penalty')
              .map((f, i) => (
                <span
                  key={i}
                  className="tag"
                  style={{
                    background: f.type === 'bull'  ? 'var(--bull-bg)' :
                                f.type === 'bear'  ? 'var(--bear-bg)' :
                                f.type === 'both'  ? 'rgba(162,85,247,0.15)' : 'var(--s3)',
                    color: f.type === 'bull'  ? 'var(--bull)' :
                           f.type === 'bear'  ? 'var(--bear)' :
                           f.type === 'both'  ? '#a855f7' : 'var(--t2)',
                    fontSize: 10,
                  }}
                >
                  {f.label}{f.score > 0 ? ` +${f.score}` : ''}
                </span>
              ))}
          </div>
        </div>
      )}

      {/* Trade feedback message */}
      {tradeMsg && (
        <div style={{
          marginBottom: 10, padding: '7px 12px', borderRadius: 6, fontSize: 12,
          background: tradeMsg.startsWith('✓') ? 'rgba(34,197,94,0.12)' : 'rgba(234,179,8,0.12)',
          border: `1px solid ${tradeMsg.startsWith('✓') ? 'rgba(34,197,94,0.35)' : 'rgba(234,179,8,0.35)'}`,
          color: tradeMsg.startsWith('✓') ? 'var(--bull)' : 'var(--accent)',
          fontWeight: 600,
        }}>
          {tradeMsg}
        </div>
      )}

      {/* Footer */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span className="tag tag-neutral" style={{ fontSize: 10 }}>{signal.source || 'AUTO'}</span>
        <div style={{ flex: 1 }} />
        {/* Take Paper Trade — always shown if signal has entry/sl/tp */}
        {signal.entry && signal.sl && signal.tp1 && (
          <button
            className="btn btn-sm"
            onClick={handlePaperTrade}
            style={{
              background: signal.bias === 'LONG'
                ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
              border: `1px solid ${signal.bias === 'LONG' ? 'rgba(34,197,94,0.5)' : 'rgba(239,68,68,0.5)'}`,
              color: signal.bias === 'LONG' ? 'var(--bull)' : 'var(--bear)',
              fontWeight: 700, fontSize: 12,
            }}
            title="Open this signal as a paper trade"
          >
            ₹ Take Paper Trade
          </button>
        )}
        {signal.score >= 40 && (
          <button className="btn btn-ghost btn-sm" onClick={handleWA} title="Send to WhatsApp">
            📱
          </button>
        )}
      </div>
    </div>
  );
}
