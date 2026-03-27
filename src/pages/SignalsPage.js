import React, { useState, useEffect } from 'react';
import { SYMBOLS } from '../config/symbols';
import { loadSignals, addManualSignal, filterSignals, clearSignals, syncSignalsFromCloud } from '../engine/signalDetection';
import { fmt, fmtTime } from '../utils/formatting';
import SignalCard from '../components/SignalCard';
import { BiasTag, ConfidenceTag } from '../components/Tag';
import { lsGet } from '../utils/localStorage';
import { LS_KEYS } from '../config/constants';
import { openWhatsApp } from '../utils/notifications';

export default function SignalsPage({ latestSignals }) {
  const [allSignals, setAllSignals] = useState(() => loadSignals());
  const [filterSym,  setFilterSym]  = useState('ALL');
  const [filterPeriod, setFilterPeriod] = useState('all');
  const [view, setView] = useState('cards'); // cards | table
  const [cloudSyncing, setCloudSyncing] = useState(false);

  // Manual signal form
  const [mSym,  setMSym]  = useState('XAUUSD');
  const [mBias, setMBias] = useState('LONG');
  const [mEntry,setMEntry]= useState('');
  const [mSl,   setMSl]  = useState('');
  const [mTp1,  setMTp1] = useState('');
  const [mTp2,  setMTp2] = useState('');

  // On mount: pull from Firebase and merge with local — restores data across browsers
  useEffect(() => {
    setCloudSyncing(true);
    syncSignalsFromCloud()
      .then((merged) => { setAllSignals(merged); })
      .finally(() => setCloudSyncing(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Refresh when latestSignals prop changes (from auto-scan)
  useEffect(() => {
    setAllSignals(loadSignals());
  }, [latestSignals]);

  const displayed = filterSignals(allSignals, { symbol: filterSym, period: filterPeriod });

  const handleAddManual = () => {
    if (!mEntry || !mSl || !mTp1) return;
    addManualSignal(mSym, mBias, mEntry, mSl, mTp1, mTp2 || null);
    setAllSignals(loadSignals());
    setMEntry(''); setMSl(''); setMTp1(''); setMTp2('');
  };

  const handleClear = () => {
    if (window.confirm('Clear all signals?')) {
      clearSignals();
      setAllSignals([]);
    }
  };

  const handleWA = (sig) => {
    const settings = lsGet(LS_KEYS.SETTINGS, {});
    const phone = settings.whatsappNumber || '';
    if (!phone) return alert('Set WhatsApp number in Settings first.');
    openWhatsApp(phone, sig);
  };

  const symConfig = (id) => SYMBOLS.find((s) => s.id === id) || SYMBOLS[0];

  return (
    <div>
      <div className="page-header">
        <h2>Signals {cloudSyncing && <span style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 400 }}>⟳ syncing…</span>}</h2>
        <p>Auto-generated ICT signals + manual entries. All data saved to Firebase cloud — syncs across Edge, Chrome, and all devices.</p>
      </div>

      {/* Manual signal form */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="label" style={{ marginBottom: 14 }}>Add Manual Signal</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr) auto', gap: 12, alignItems: 'end' }}>
          <div className="input-group">
            <label>Symbol</label>
            <select className="input" value={mSym} onChange={(e) => setMSym(e.target.value)}>
              {SYMBOLS.map((s) => <option key={s.id} value={s.id}>{s.id}</option>)}
            </select>
          </div>
          <div className="input-group">
            <label>Direction</label>
            <select className="input" value={mBias} onChange={(e) => setMBias(e.target.value)}>
              <option value="LONG">LONG</option>
              <option value="SHORT">SHORT</option>
            </select>
          </div>
          <div className="input-group">
            <label>Entry</label>
            <input className="input" type="number" step="any" value={mEntry} onChange={(e) => setMEntry(e.target.value)} />
          </div>
          <div className="input-group">
            <label>Stop Loss</label>
            <input className="input" type="number" step="any" value={mSl} onChange={(e) => setMSl(e.target.value)} />
          </div>
          <div className="input-group">
            <label>TP1</label>
            <input className="input" type="number" step="any" value={mTp1} onChange={(e) => setMTp1(e.target.value)} />
          </div>
          <div className="input-group">
            <label>TP2 (opt)</label>
            <input className="input" type="number" step="any" value={mTp2} onChange={(e) => setMTp2(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={handleAddManual} style={{ height: 46 }}>Add</button>
        </div>
      </div>

      {/* Filters & controls */}
      <div className="flex items-center justify-between" style={{ marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div className="flex gap-8">
          {/* Symbol filter */}
          <select
            className="input"
            style={{ width: 'auto', padding: '8px 12px' }}
            value={filterSym}
            onChange={(e) => setFilterSym(e.target.value)}
          >
            <option value="ALL">All Symbols</option>
            {SYMBOLS.map((s) => <option key={s.id} value={s.id}>{s.id}</option>)}
          </select>

          {/* Period filter */}
          {['all', 'week', 'month'].map((p) => (
            <button
              key={p}
              className="btn btn-ghost btn-sm"
              onClick={() => setFilterPeriod(p)}
              style={filterPeriod === p ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : {}}
            >
              {p === 'all' ? 'All time' : p === 'week' ? 'This week' : 'This month'}
            </button>
          ))}
        </div>

        <div className="flex gap-8">
          {/* View toggle */}
          <button className="btn btn-ghost btn-sm" onClick={() => setView(view === 'cards' ? 'table' : 'cards')}>
            {view === 'cards' ? '☰ Table' : '⊞ Cards'}
          </button>
          <button className="btn btn-danger btn-sm" onClick={handleClear}>Clear All</button>
        </div>
      </div>

      <div style={{ fontSize: 13, color: 'var(--t2)', marginBottom: 16 }}>
        {displayed.length} signal{displayed.length !== 1 ? 's' : ''}
      </div>

      {displayed.length === 0 ? (
        <div className="empty-state">
          <div className="icon">◎</div>
          <p>No signals yet. Scanner runs every 30 seconds automatically.</p>
        </div>
      ) : view === 'cards' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 16 }}>
          {displayed.map((sig) => (
            <SignalCard key={sig.id} signal={{ ...sig, symConfig: symConfig(sig.symbol) }} />
          ))}
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th><th>Symbol</th><th>Bias</th><th>Score</th>
                  <th>Conf</th><th>Entry</th><th>SL</th><th>TP1</th><th>Source</th><th></th>
                </tr>
              </thead>
              <tbody>
                {displayed.map((sig) => {
                  const s = symConfig(sig.symbol);
                  return (
                    <tr key={sig.id}>
                      <td className="mono">{fmtTime(sig.timestamp)}</td>
                      <td><span style={{ color: s.color, fontWeight: 700 }}>{s.icon} {sig.symbol}</span></td>
                      <td><BiasTag bias={sig.bias} /></td>
                      <td className="mono" style={{
                        color: sig.score >= 70 ? 'var(--bull)' : sig.score >= 45 ? 'var(--accent)' : 'var(--bear)',
                        fontWeight: 700,
                      }}>{sig.score || '—'}</td>
                      <td><ConfidenceTag confidence={sig.confidence} /></td>
                      <td className="mono">{fmt(sig.entry, s.priceDigits)}</td>
                      <td className="mono">{fmt(sig.sl, s.priceDigits)}</td>
                      <td className="mono">{fmt(sig.tp1, s.priceDigits)}</td>
                      <td><span className="tag tag-neutral">{sig.source}</span></td>
                      <td>
                        {sig.score >= 70 && (
                          <button className="btn btn-ghost btn-xs" onClick={() => handleWA(sig)}>📱</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
