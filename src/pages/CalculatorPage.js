import React, { useState, useEffect } from 'react';
import { SYMBOLS } from '../config/symbols';
import { calcPosition, recommendedLots } from '../utils/pipCalculations';
import { fmt, fmtINRFull, fmtPips } from '../utils/formatting';
import StatBox from '../components/StatBox';

export default function CalculatorPage() {
  const [symId,  setSymId]  = useState('XAUUSD');
  const [entry,  setEntry]  = useState('');
  const [sl,     setSl]     = useState('');
  const [tp1,    setTp1]    = useState('');
  const [tp2,    setTp2]    = useState('');
  const [lots,   setLots]   = useState('1');
  const [result, setResult] = useState(null);

  const sym = SYMBOLS.find((s) => s.id === symId) || SYMBOLS[0];

  useEffect(() => {
    if (!entry || !sl) { setResult(null); return; }
    const res = calcPosition({
      symId, entry: +entry, sl: +sl,
      tp1: tp1 ? +tp1 : null,
      tp2: tp2 ? +tp2 : null,
      lotSize: +lots || 1,
    });
    setResult(res);
  }, [symId, entry, sl, tp1, tp2, lots]);

  // Auto-suggest lot size based on 1% risk of ₹10L
  const suggestedLots = entry && sl
    ? recommendedLots({ symId, entry: +entry, sl: +sl, riskPct: 1, accountINR: 1000000 })
    : null;

  const inputRow = (label, val, set, placeholder) => (
    <div className="input-group">
      <label>{label}</label>
      <input
        className="input"
        type="number"
        step="any"
        value={val}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );

  return (
    <div>
      <div className="page-header">
        <h2>Position Calculator</h2>
        <p>Real-time risk/reward for {sym.name} — calculates as you type</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: 24, alignItems: 'start' }}>
        {/* Inputs */}
        <div className="card">
          <div style={{ marginBottom: 16 }}>
            <div className="input-group" style={{ marginBottom: 16 }}>
              <label>Symbol</label>
              <select className="input" value={symId} onChange={(e) => setSymId(e.target.value)}>
                {SYMBOLS.map((s) => (
                  <option key={s.id} value={s.id}>{s.icon} {s.id} — {s.name}</option>
                ))}
              </select>
            </div>

            <div className="form-grid-2" style={{ marginBottom: 12 }}>
              {inputRow('Entry Price', entry, setEntry, fmt(0, sym.priceDigits))}
              {inputRow('Stop Loss', sl, setSl, fmt(0, sym.priceDigits))}
              {inputRow('TP1', tp1, setTp1, 'Optional')}
              {inputRow('TP2', tp2, setTp2, 'Optional')}
            </div>

            <div className="input-group" style={{ marginBottom: 8 }}>
              <label>Lot Size</label>
              <input
                className="input"
                type="number"
                step="0.01"
                min="0.01"
                value={lots}
                onChange={(e) => setLots(e.target.value)}
                placeholder="1.00"
              />
            </div>

            {suggestedLots && (
              <div style={{
                padding: '8px 12px',
                background: 'var(--accent-glow)',
                border: '1px solid var(--accent)',
                borderRadius: 6,
                fontSize: 13,
                color: 'var(--accent)',
              }}>
                💡 1% risk (₹10,000) = <strong>{suggestedLots} lots</strong>
                <button
                  className="btn btn-xs"
                  style={{ marginLeft: 8, background: 'var(--accent)', color: '#000' }}
                  onClick={() => setLots(String(suggestedLots))}
                >
                  Use
                </button>
              </div>
            )}
          </div>

          {/* Direction */}
          {result && (
            <div style={{
              padding: '12px 16px',
              background: result.direction === 'LONG' ? 'var(--bull-bg)' : 'var(--bear-bg)',
              borderRadius: 8,
              textAlign: 'center',
              fontSize: 20,
              fontWeight: 800,
              color: result.direction === 'LONG' ? 'var(--bull)' : 'var(--bear)',
            }}>
              {result.direction === 'LONG' ? '▲ LONG' : '▼ SHORT'}
            </div>
          )}
        </div>

        {/* Results */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {!result ? (
            <div className="card empty-state">
              <div className="icon">⊕</div>
              <p>Enter Entry and Stop Loss to calculate</p>
            </div>
          ) : (
            <>
              {/* SL Row */}
              <div className="card" style={{ padding: 20 }}>
                <div className="label" style={{ marginBottom: 12 }}>Stop Loss Analysis</div>
                <div className="stats-grid-3">
                  <StatBox label="SL Pips" value={fmtPips(result.slPips)} />
                  <StatBox
                    label="Risk (INR)"
                    value={fmtINRFull(result.riskINR)}
                    valueColor="var(--bear)"
                  />
                  <StatBox
                    label="R:R (TP1)"
                    value={tp1 ? `1 : ${result.rrTp1}` : '—'}
                    valueColor={result.rrTp1 >= 1.5 ? 'var(--bull)' : 'var(--t2)'}
                  />
                </div>
              </div>

              {/* TP1 Row */}
              {tp1 && (
                <div className="card" style={{ padding: 20 }}>
                  <div className="label" style={{ marginBottom: 12 }}>TP1 Analysis</div>
                  <div className="stats-grid-3">
                    <StatBox label="TP1 Pips" value={fmtPips(result.tp1Pips)} />
                    <StatBox
                      label="TP1 Profit (INR)"
                      value={fmtINRFull(result.tp1INR)}
                      valueColor="var(--bull)"
                    />
                    <StatBox
                      label="R:R Ratio"
                      value={`1 : ${result.rrTp1}`}
                      valueColor={result.rrTp1 >= 1.5 ? 'var(--bull)' : 'var(--accent)'}
                    />
                  </div>
                </div>
              )}

              {/* TP2 Row */}
              {tp2 && (
                <div className="card" style={{ padding: 20 }}>
                  <div className="label" style={{ marginBottom: 12 }}>TP2 Analysis</div>
                  <div className="stats-grid-3">
                    <StatBox label="TP2 Pips" value={fmtPips(result.tp2Pips)} />
                    <StatBox
                      label="TP2 Profit (INR)"
                      value={fmtINRFull(result.tp2INR)}
                      valueColor="var(--bull)"
                    />
                    <StatBox
                      label="R:R Ratio"
                      value={`1 : ${result.rrTp2}`}
                      valueColor={result.rrTp2 >= 2 ? 'var(--bull)' : 'var(--accent)'}
                    />
                  </div>
                </div>
              )}

              {/* Summary table */}
              <div className="card" style={{ padding: 20 }}>
                <div className="label" style={{ marginBottom: 12 }}>Trade Summary</div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                  <tbody>
                    {[
                      ['Symbol', symId + ' — ' + sym.name],
                      ['Direction', result.direction],
                      ['Lots', lots],
                      ['Entry', fmt(entry, sym.priceDigits)],
                      ['Stop Loss', `${fmt(sl, sym.priceDigits)} (${fmtPips(result.slPips)})`],
                      tp1 && ['TP1', `${fmt(tp1, sym.priceDigits)} (${fmtPips(result.tp1Pips)})`],
                      tp2 && ['TP2', `${fmt(tp2, sym.priceDigits)} (${fmtPips(result.tp2Pips)})`],
                      ['Max Risk', fmtINRFull(result.riskINR)],
                    ].filter(Boolean).map(([label, val]) => (
                      <tr key={label} style={{ borderBottom: '1px solid var(--s3)' }}>
                        <td className="label" style={{ padding: '8px 0', width: '40%' }}>{label}</td>
                        <td className="mono" style={{ padding: '8px 0', fontWeight: 600 }}>{val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
