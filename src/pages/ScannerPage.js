import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SYMBOLS } from '../config/symbols';
import { fetchCandles, lastCandleSource } from '../utils/dataFetchers';
import { runICTAnalysis } from '../engine/ictAnalysis';
import { detectAMDPhase } from '../engine/amdDetector';
import { addAutoSignal, addManualSignal, scanAllSymbols, loadSignals } from '../engine/signalDetection';
import { fmt } from '../utils/formatting';
import { lsGet } from '../utils/localStorage';
import { LS_KEYS, SCORE_SIGNAL } from '../config/constants';
import { openPaperTrade } from '../utils/paperTrade';
import ScannerCard from '../components/ScannerCard';
import Chart from '../components/Chart';
import { BiasTag, ConfidenceTag } from '../components/Tag';

const DEFAULT_TF = { label: '15m', value: '15m', range: '5d' };

// Open a paper trade directly from ICT analysis — delegates to shared utility
function openPaperTradeFromSignal(analysis, sym) {
  return openPaperTrade({
    symbol: sym.id,
    bias:   analysis.bias,
    entry:  analysis.entry,
    sl:     analysis.sl,
    tp1:    analysis.tp1,
    tp2:    analysis.tp2 || null,
    score:  analysis.score || 0,
    source: 'ICT_SCANNER',
    lots:   1,
  });
}

export default function ScannerPage({ prices, analyses, onAnalysisUpdate, onSignalAdded }) {
  const [selectedSym,  setSelectedSym]  = useState(SYMBOLS[0]);
  const [tf,           setTf]           = useState(DEFAULT_TF);
  const [candles,      setCandles]      = useState([]);
  const [analysis,     setAnalysis]     = useState(null);
  const [amdPhase,     setAmdPhase]     = useState(null);
  const [loadingChart,  setLoadingChart]  = useState(false);
  const [lastRefresh,   setLastRefresh]   = useState(null);
  const [dataSource,    setDataSource]    = useState(null);
  const [paperMsg,      setPaperMsg]      = useState('');
  const [signalMsg,     setSignalMsg]     = useState('');
  const [signals,       setSignals]       = useState(() => loadSignals());
  const [scanning,      setScanning]      = useState(false);
  const [scanMsg,       setScanMsg]       = useState('');
  const [sigFilterSym,  setSigFilterSym]  = useState('ALL');
  const [sigCollapsed,  setSigCollapsed]  = useState(true);  // Generated Signals collapsed by default
  const lastAutoSignalRef = useRef(null);

  const loadChart = useCallback(async (sym, timeframe) => {
    setLoadingChart(true);
    setAmdPhase(null);
    try {
      const data = await fetchCandles(sym, timeframe.value, timeframe.range, timeframe.aggregate);
      setCandles(data);
      setDataSource({ ...lastCandleSource }); // snapshot after fetch
      if (data && data.length > 20) {
        const a = runICTAnalysis(data, sym);
        setAnalysis(a);
        if (onAnalysisUpdate) onAnalysisUpdate(sym.id, a);
        setAmdPhase(detectAMDPhase(data));
      }
      setLastRefresh(new Date());
    } catch (err) {
      console.error('Chart load error:', err);
    } finally {
      setLoadingChart(false);
    }
  }, [onAnalysisUpdate]);

  // Load chart on symbol/tf change
  useEffect(() => {
    loadChart(selectedSym, tf);
  }, [selectedSym, tf, loadChart]);

  // Auto-refresh every 90s — Twelve Data free plan = 800 req/day.
  // At 90s refresh for 14hrs ≈ 560 req, leaving ~240 req for symbol/TF switches.
  // When quota exhausts, Worker/Yahoo fallback kicks in automatically.
  useEffect(() => {
    const id = setInterval(() => loadChart(selectedSym, tf), 90000);
    return () => clearInterval(id);
  }, [selectedSym, tf, loadChart]);

  // Auto-save signal when a fresh qualifying analysis arrives
  useEffect(() => {
    if (!analysis || analysis.score < SCORE_SIGNAL || !analysis.entry || analysis.bias === 'NEUTRAL') return;
    const key = `${selectedSym.id}_${analysis.bias}_${Math.round(analysis.entry)}`;
    if (lastAutoSignalRef.current === key) return; // already saved this signal
    lastAutoSignalRef.current = key;
    addAutoSignal(selectedSym, analysis, tf.value); // preserve full ICT data
    const updated = loadSignals();
    setSignals(updated);
    if (onSignalAdded) onSignalAdded(updated); // notify App.js → SignalsPage
  }, [analysis]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTakePaperTrade = () => {
    const ok = openPaperTradeFromSignal(currentAnalysis, sym);
    if (ok) {
      setPaperMsg('✓ Trade opened! View in Paper Trade tab.');
      setTimeout(() => setPaperMsg(''), 4000);
    }
  };

  const handleSendToSignals = () => {
    if (!currentAnalysis?.entry) return;
    addAutoSignal(sym, currentAnalysis, tf.value); // preserve full ICT data
    const updated = loadSignals();
    setSignals(updated);
    if (onSignalAdded) onSignalAdded(updated); // notify App.js → SignalsPage
    setSignalMsg('✓ Signal saved to Signals tab!');
    setTimeout(() => setSignalMsg(''), 3000);
  };

  const refreshSignals = () => setSignals(loadSignals());

  const handleScanAll = async () => {
    setScanning(true);
    setScanMsg('');
    try {
      const settings = lsGet(LS_KEYS.SETTINGS, {});
      const newSigs = await scanAllSymbols(SYMBOLS, settings.whatsappNumber || '');
      setSignals(loadSignals());
      setScanMsg(newSigs.length > 0
        ? `✓ ${newSigs.length} new signal${newSigs.length > 1 ? 's' : ''} found`
        : '— No new signals this scan');
    } catch (e) {
      setScanMsg('⚠ Scan error: ' + e.message);
    } finally {
      setScanning(false);
      setTimeout(() => setScanMsg(''), 5000);
    }
  };

  const sym = selectedSym;
  const priceData = prices?.find((p) => p.sym.id === sym.id)?.data;
  // Use only chart-local analysis (same candles) — prevents zone flicker from App-level background scans
  const currentAnalysis = analysis;

  return (
    <div>
      {/* ── Data Source Banner ─────────────────────────────────────────────── */}
      {dataSource && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          marginBottom: 14, padding: '8px 14px',
          borderRadius: 8,
          background: dataSource.color + '12',
          border: `1px solid ${dataSource.color}33`,
        }}>
          {/* Pulsing dot */}
          <div style={{
            width: 8, height: 8, borderRadius: '50%',
            background: dataSource.color,
            boxShadow: `0 0 6px ${dataSource.color}`,
            animation: 'pulse 2s infinite',
            flexShrink: 0,
          }} />
          <span style={{ fontSize: 12, fontWeight: 700, color: dataSource.color, fontFamily: 'monospace' }}>
            {dataSource.label}
          </span>
          <span style={{ fontSize: 11, color: 'var(--t3)' }}>
            {dataSource.source === 'twelvedata'
              ? '— Real-time spot candles (Twelve Data)'
              : dataSource.source === 'yahoo-spot'
              ? '— Spot candles via Yahoo Finance'
              : dataSource.source === 'yahoo-futures'
              ? '— Futures candles (GC=F / SI=F). Add Twelve Data key in Settings for spot data.'
              : '— No candle data loaded'}
          </span>
          {!dataSource.spot && dataSource.source !== 'none' && (
            <span style={{
              marginLeft: 'auto', fontSize: 11, fontWeight: 700,
              padding: '2px 8px', borderRadius: 4,
              background: '#f9731622', color: '#f97316',
            }}>
              ⚠ Futures prices — $2–8 above spot
            </span>
          )}
          {dataSource.spot && (
            <span style={{
              marginLeft: 'auto', fontSize: 11, fontWeight: 700,
              padding: '2px 8px', borderRadius: 4,
              background: '#22c55e22', color: '#22c55e',
            }}>
              ✓ True spot prices
            </span>
          )}
        </div>
      )}

      {/* Scanner cards grid */}
      <div className="scanner-grid" style={{ marginBottom: 24 }}>
        {SYMBOLS.map((s) => {
          const pd = prices?.find((p) => p.sym.id === s.id)?.data;
          const an = analyses?.[s.id];
          return (
            <ScannerCard
              key={s.id}
              sym={s}
              priceData={pd}
              analysis={an}
              selected={selectedSym.id === s.id}
              onClick={() => setSelectedSym(s)}
            />
          );
        })}
      </div>

      {/* Chart */}
      <div style={{ marginBottom: 16 }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12,
          padding: '0 4px',
        }}>
          <span style={{ fontSize: 18, color: sym.color }}>{sym.icon}</span>
          <span style={{ fontWeight: 700, fontSize: 17 }}>{sym.id}</span>
          <span style={{ color: 'var(--t2)', fontSize: 14 }}>{sym.name}</span>
          {priceData?.price && (
            <span className="mono" style={{ fontSize: 20, fontWeight: 700 }}>
              {fmt(priceData.price, sym.priceDigits)}
            </span>
          )}
          {loadingChart && (
            <span style={{ fontSize: 13, color: 'var(--t2)' }}>
              <span className="animate-spin" style={{ display: 'inline-block' }}>⟳</span> Loading…
            </span>
          )}
          <div style={{ flex: 1 }} />
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => loadChart(selectedSym, tf)}
            disabled={loadingChart}
          >
            ⟳ Refresh
          </button>
          {lastRefresh && (
            <span style={{ fontSize: 12, color: 'var(--t3)' }}>
              Updated {lastRefresh.toLocaleTimeString('en-IN')}
            </span>
          )}
        </div>

        <Chart
          sym={sym}
          candles={candles}
          analysis={analysis}
          tf={tf.value}
          onTFChange={(newTf) => setTf(newTf)}
        />
      </div>

      {/* ── AMD Phase Panel ─────────────────────────────────────────────────── */}
      {amdPhase && (
        <div className="card" style={{
          marginBottom: 16,
          border: `1.5px solid ${amdPhase.color}33`,
          background: `${amdPhase.color}0d`,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
            <span style={{ fontSize: 22 }}>{amdPhase.icon}</span>
            <span style={{
              fontSize: 13, fontWeight: 800, letterSpacing: 1.5,
              color: amdPhase.color, textTransform: 'uppercase',
            }}>
              {amdPhase.label}
            </span>
            <span style={{
              fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10,
              background: amdPhase.color + '22', color: amdPhase.color,
            }}>
              {amdPhase.confidence}% confidence
            </span>
            <span style={{
              fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10,
              background: amdPhase.bias === 'LONG' ? '#22c55e22' : amdPhase.bias === 'SHORT' ? '#ef444422' : '#6b728022',
              color: amdPhase.bias === 'LONG' ? '#22c55e' : amdPhase.bias === 'SHORT' ? '#ef4444' : '#9ca3af',
            }}>
              {amdPhase.bias}
            </span>
            <span style={{
              fontSize: 11, padding: '2px 8px', borderRadius: 10,
              background: amdPhase.session.color + '22', color: amdPhase.session.color,
            }}>
              {amdPhase.session.icon} {amdPhase.session.name}
            </span>
          </div>
          <p style={{ fontSize: 13, color: 'var(--t1)', marginBottom: 10, lineHeight: 1.5 }}>
            {amdPhase.description}
          </p>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {amdPhase.details.map((d, i) => (
              <li key={i} style={{ fontSize: 12, color: 'var(--t2)' }}>{d}</li>
            ))}
          </ul>
          <div style={{ marginTop: 10, display: 'flex', gap: 16, fontSize: 11, color: 'var(--t3)', flexWrap: 'wrap' }}>
            <span>Range: {amdPhase.meta.rangeLow?.toFixed(2)} – {amdPhase.meta.rangeHigh?.toFixed(2)}</span>
            <span>Position: {amdPhase.meta.posInRange}%</span>
            <span>Vol ratio: {amdPhase.meta.volRatio}%</span>
            <span>ATR: {amdPhase.meta.atr}</span>
            <span>Net move: {amdPhase.meta.netMovePct}%</span>
          </div>
        </div>
      )}

      {/* ── LIVE SIGNAL PANEL ─────────────────────────────────────────────────── */}
      {currentAnalysis && currentAnalysis.score > 0 ? (
        <div
          className="card animate-fadeIn"
          style={{
            marginTop: 16, marginBottom: 4,
            border: currentAnalysis.bias === 'LONG'
              ? '1.5px solid rgba(34,197,94,0.4)'
              : currentAnalysis.bias === 'SHORT'
              ? '1.5px solid rgba(239,68,68,0.4)'
              : '1.5px solid var(--s3)',
            background: currentAnalysis.bias === 'LONG'
              ? 'rgba(34,197,94,0.04)'
              : currentAnalysis.bias === 'SHORT'
              ? 'rgba(239,68,68,0.04)'
              : 'var(--s1)',
          }}
        >
          {/* Live header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
            {/* Pulsing live dot */}
            <div style={{
              width: 9, height: 9, borderRadius: '50%', flexShrink: 0,
              background: currentAnalysis.bias === 'NEUTRAL' ? '#6b7280'
                : currentAnalysis.bias === 'LONG' ? '#22c55e' : '#ef4444',
              boxShadow: currentAnalysis.bias === 'LONG' ? '0 0 8px #22c55e'
                : currentAnalysis.bias === 'SHORT' ? '0 0 8px #ef4444' : 'none',
              animation: 'pulse 2s infinite',
            }} />
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.5, color: 'var(--t3)', textTransform: 'uppercase' }}>
              Live Signal
            </span>
            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)' }}>{sym.id}</span>
            <BiasTag bias={currentAnalysis.bias} />
            <ConfidenceTag confidence={currentAnalysis.confidence} />
            <div style={{ flex: 1 }} />
            <div className="mono" style={{
              fontSize: 24, fontWeight: 800,
              color: currentAnalysis.score >= 70 ? 'var(--bull)'
                : currentAnalysis.score >= 45 ? 'var(--accent)' : 'var(--bear)',
            }}>
              {currentAnalysis.score}
              <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--t3)', marginLeft: 3 }}>/ 100</span>
            </div>
          </div>

          {/* Levels grid */}
          <div className="stats-grid-4" style={{ marginBottom: currentAnalysis.entry ? 14 : 0 }}>
            {[
              { label: 'Entry',     val: currentAnalysis.entry, color: 'var(--t1)',    bold: true  },
              { label: 'Stop Loss', val: currentAnalysis.sl,    color: 'var(--bear)',  bold: false },
              { label: 'TP1',       val: currentAnalysis.tp1,   color: 'var(--bull)',  bold: false },
              { label: 'TP2',       val: currentAnalysis.tp2,   color: 'var(--bull)',  bold: false },
            ].map(({ label, val, color, bold }) => (
              <div key={label} style={{
                padding: '10px 14px', background: 'var(--s2)', borderRadius: 8, textAlign: 'center',
              }}>
                <div className="label" style={{ fontSize: 10 }}>{label}</div>
                <div className="mono" style={{ fontSize: 17, fontWeight: bold ? 800 : 700, color, marginTop: 4 }}>
                  {val ? fmt(val, sym.priceDigits) : '—'}
                </div>
              </div>
            ))}
          </div>

          {/* Action buttons */}
          {currentAnalysis.entry && (
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                className="btn btn-primary btn-sm"
                onClick={handleTakePaperTrade}
                style={{ background: 'var(--bull)', borderColor: 'var(--bull)', color: '#fff', fontWeight: 700 }}
              >
                📋 Paper Trade
              </button>
              <button className="btn btn-ghost btn-sm" onClick={handleSendToSignals}>
                📡 Save to Signals
              </button>
              {paperMsg && <span style={{ fontSize: 13, color: 'var(--bull)', fontWeight: 600 }}>{paperMsg}</span>}
              {signalMsg && <span style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600 }}>{signalMsg}</span>}
            </div>
          )}

          {/* Confluence factors */}
          {currentAnalysis.factors?.length > 0 && (
            <div>
              <div className="label" style={{ marginBottom: 6, fontSize: 10 }}>Confluence Factors</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {currentAnalysis.factors.map((f, i) => (
                  <span key={i} style={{
                    padding: '3px 9px', borderRadius: 5, fontSize: 11, fontWeight: 600,
                    background: f.type === 'bull' ? 'var(--bull-bg)'
                      : f.type === 'bear' ? 'var(--bear-bg)' : 'var(--s3)',
                    color: f.type === 'bull' ? 'var(--bull)'
                      : f.type === 'bear' ? 'var(--bear)' : 'var(--t2)',
                  }}>
                    {f.label} +{f.score}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* No qualifying signal for this symbol/TF */
        <div style={{
          marginTop: 12, marginBottom: 4,
          padding: '12px 16px', borderRadius: 10,
          border: '1px solid var(--s3)', background: 'var(--s1)',
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#6b7280' }} />
          <span style={{ fontSize: 12, color: 'var(--t3)', fontStyle: 'italic' }}>
            No qualifying ICT signal on {sym.id} · {tf.label} — score below threshold or bias neutral
          </span>
        </div>
      )}

      {/* ── GENERATED SIGNALS — Collapsible ───────────────────────────────────── */}
      <div className="card" style={{ marginTop: 12, marginBottom: 20, padding: 0, overflow: 'hidden' }}>
        {/* Collapsible header */}
        <button
          onClick={() => setSigCollapsed((c) => !c)}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', gap: 10,
            padding: '11px 16px', background: 'none', border: 'none', cursor: 'pointer',
            borderBottom: sigCollapsed ? 'none' : '1px solid var(--s3)',
          }}
        >
          <span style={{ fontSize: 14 }}>📡</span>
          <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--t1)' }}>Generated Signals</span>
          <span style={{
            fontSize: 11, fontWeight: 600, padding: '1px 7px', borderRadius: 4,
            background: 'var(--s3)', color: 'var(--t2)',
          }}>{signals.length}</span>

          <div style={{ flex: 1 }} />

          {/* Scan msg */}
          {scanMsg && (
            <span style={{
              fontSize: 12, fontWeight: 600,
              color: scanMsg.startsWith('✓') ? 'var(--bull)' : scanMsg.startsWith('—') ? 'var(--t2)' : 'var(--bear)',
            }}>
              {scanMsg}
            </span>
          )}

          {/* Scan All — always visible in header */}
          <button
            className="btn btn-sm"
            onClick={(e) => { e.stopPropagation(); handleScanAll(); }}
            disabled={scanning}
            style={{
              background: 'var(--accent)', color: '#000', fontWeight: 700,
              border: 'none', opacity: scanning ? 0.6 : 1, fontSize: 11,
            }}
          >
            {scanning ? '⟳ Scanning…' : '⚡ Scan All'}
          </button>

          <span style={{ fontSize: 12, color: 'var(--t3)', marginLeft: 4 }}>
            {sigCollapsed ? '▾ Show' : '▴ Hide'}
          </span>
        </button>

        {/* Collapsible body */}
        {!sigCollapsed && (() => {
          const filtered = signals
            .filter((s) => sigFilterSym === 'ALL' || s.symbol === sigFilterSym)
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, 20);

          return (
            <div style={{ padding: '10px 16px 14px' }}>
              {/* Filters row */}
              <div style={{ display: 'flex', gap: 8, marginBottom: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <select
                  value={sigFilterSym}
                  onChange={(e) => setSigFilterSym(e.target.value)}
                  style={{
                    background: 'var(--s2)', border: '1px solid var(--s3)',
                    color: 'var(--t1)', borderRadius: 5, padding: '4px 8px',
                    fontSize: 12, cursor: 'pointer',
                  }}
                >
                  <option value="ALL">All Symbols</option>
                  {SYMBOLS.map((s) => (
                    <option key={s.id} value={s.id}>{s.id}</option>
                  ))}
                </select>
                <button className="btn btn-ghost btn-sm" onClick={refreshSignals} title="Reload">
                  ⟳ Refresh
                </button>
              </div>

              {/* Table */}
              {filtered.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--t3)', fontSize: 13 }}>
                  No signals yet — hit <strong>⚡ Scan All</strong> to generate
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--s3)' }}>
                        {['Time', 'Symbol', 'Bias', 'TF', 'Score', 'Entry', 'SL', 'TP1', 'Source'].map((h) => (
                          <th key={h} style={{
                            padding: '5px 9px', textAlign: 'left',
                            fontSize: 10, fontWeight: 600, color: 'var(--t3)', whiteSpace: 'nowrap',
                          }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((sig, i) => {
                        const s = SYMBOLS.find((x) => x.id === sig.symbol) || SYMBOLS[0];
                        const scoreColor = sig.score >= 70 ? 'var(--bull)'
                          : sig.score >= 45 ? 'var(--accent)' : 'var(--bear)';
                        return (
                          <tr key={sig.id} style={{
                            borderBottom: '1px solid var(--s2)',
                            background: i % 2 === 0 ? 'transparent' : 'var(--s2)',
                          }}>
                            <td style={{ padding: '6px 9px', color: 'var(--t3)', fontFamily: 'monospace', fontSize: 10, whiteSpace: 'nowrap' }}>
                              {new Date(sig.timestamp).toLocaleString('en-IN', {
                                day: '2-digit', month: 'short',
                                hour: '2-digit', minute: '2-digit', hour12: true,
                              })}
                            </td>
                            <td style={{ padding: '6px 9px', whiteSpace: 'nowrap' }}>
                              <span style={{ color: s.color, fontWeight: 700, fontSize: 12 }}>{s.icon} {sig.symbol}</span>
                            </td>
                            <td style={{ padding: '6px 9px' }}>
                              <BiasTag bias={sig.bias} />
                            </td>
                            <td style={{ padding: '6px 9px', color: 'var(--t2)', fontFamily: 'monospace', fontSize: 10 }}>
                              {sig.timeframe || '15m'}
                            </td>
                            <td style={{ padding: '6px 9px' }}>
                              {sig.score > 0
                                ? <span style={{ fontWeight: 700, color: scoreColor, fontFamily: 'monospace' }}>{sig.score}</span>
                                : <span style={{ color: 'var(--t3)' }}>—</span>}
                            </td>
                            <td style={{ padding: '6px 9px', fontFamily: 'monospace', fontWeight: 600, color: 'var(--t1)' }}>
                              {sig.entry ? fmt(sig.entry, s.priceDigits) : '—'}
                            </td>
                            <td style={{ padding: '6px 9px', fontFamily: 'monospace', color: 'var(--bear)' }}>
                              {sig.sl ? fmt(sig.sl, s.priceDigits) : '—'}
                            </td>
                            <td style={{ padding: '6px 9px', fontFamily: 'monospace', color: 'var(--bull)' }}>
                              {sig.tp1 ? fmt(sig.tp1, s.priceDigits) : '—'}
                            </td>
                            <td style={{ padding: '6px 9px' }}>
                              <span style={{
                                fontSize: 10, fontWeight: 600, padding: '2px 6px', borderRadius: 4,
                                background: sig.source === 'auto' ? 'rgba(59,130,246,0.15)' : 'var(--s3)',
                                color: sig.source === 'auto' ? '#3b82f6' : 'var(--t2)',
                              }}>
                                {sig.source || 'AUTO'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
