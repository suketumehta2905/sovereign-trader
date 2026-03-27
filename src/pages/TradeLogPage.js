import React, { useState, useEffect } from 'react';
import { SYMBOLS } from '../config/symbols';
import { calcPips, pipsToINR } from '../utils/pipCalculations';
import { fmt, fmtINRFull, fmtPips, fmtDate } from '../utils/formatting';
import { lsGet } from '../utils/localStorage';
import { LS_KEYS } from '../config/constants';
import { cloudRead, isCloudConfigured } from '../utils/cloudSync';
import { dbWrite } from '../utils/db';
import StatBox from '../components/StatBox';
import { ResultTag, BiasTag } from '../components/Tag';

const LS_KEY = LS_KEYS.TRADE_LOG;
const CLOUD_KEY = 'trade_log';

function emptyForm() {
  return {
    symbol: 'XAUUSD', direction: 'LONG', entry: '', exit: '',
    pips: '', pnlInr: '', result: 'WIN', notes: '', lots: '1',
  };
}

export default function TradeLogPage() {
  const [trades, setTrades] = useState(() => lsGet(LS_KEY, []));
  const [syncStatus, setSyncStatus] = useState('');

  // On mount: pull from cloud if configured, prefer cloud data (it has the latest from any device)
  useEffect(() => {
    if (!isCloudConfigured()) return;
    setSyncStatus('syncing');
    cloudRead(CLOUD_KEY).then((cloudData) => {
      if (Array.isArray(cloudData) && cloudData.length > 0) {
        // Merge: union by id, prefer cloud entries
        const local = lsGet(LS_KEY, []);
        const ids = new Set(cloudData.map((t) => t.id));
        const merged = [...cloudData, ...local.filter((t) => !ids.has(t.id))];
        merged.sort((a, b) => b.timestamp - a.timestamp);
        setTrades(merged);
        dbWrite(LS_KEY, CLOUD_KEY, merged); // keep cloud in sync with merged result
      }
      setSyncStatus('ok');
    }).catch(() => setSyncStatus('error'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [form,   setForm]   = useState(emptyForm());
  const [manualPips, setManualPips] = useState(false);
  const [manualPnl,  setManualPnl]  = useState(false);

  const sym = SYMBOLS.find((s) => s.id === form.symbol) || SYMBOLS[0];

  // Auto-calc pips & PnL when entry/exit change
  const getAutoPips = () => {
    if (!form.entry || !form.exit) return '';
    return calcPips(sym, +form.entry, +form.exit).toFixed(sym.pipDigits);
  };

  const getAutoPnl = () => {
    const pips = manualPips ? +form.pips : +getAutoPips();
    if (!pips || !form.lots) return '';
    const dirMult = (form.direction === 'LONG')
      ? (+form.exit > +form.entry ? 1 : -1)
      : (+form.exit < +form.entry ? 1 : -1);
    return Math.round(pipsToINR(sym, pips, +form.lots) * dirMult);
  };

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const addTrade = () => {
    if (!form.entry || !form.exit) return;
    const pips = manualPips ? +form.pips : +getAutoPips();
    const pnl  = manualPnl  ? +form.pnlInr : getAutoPnl();
    const trade = {
      id: Date.now(),
      timestamp: Date.now(),
      symbol:    form.symbol,
      direction: form.direction,
      entry:     +form.entry,
      exit:      +form.exit,
      lots:      +form.lots,
      pips:      pips,
      pnlInr:    +pnl,
      result:    form.result,
      notes:     form.notes,
    };
    const updated = [trade, ...trades];
    setTrades(updated);
    dbWrite(LS_KEY, CLOUD_KEY, updated);
    setForm(emptyForm());
    setManualPips(false);
    setManualPnl(false);
  };

  const removeTrade = (id) => {
    const updated = trades.filter((t) => t.id !== id);
    setTrades(updated);
    dbWrite(LS_KEY, CLOUD_KEY, updated);
  };

  // Running totals
  const wins   = trades.filter((t) => t.result === 'WIN').length;
  const losses = trades.filter((t) => t.result === 'LOSS').length;
  const totalPnl  = trades.reduce((s, t) => s + (t.pnlInr || 0), 0);
  const totalPips = trades.reduce((s, t) => s + (t.pips || 0), 0);
  const winRate   = trades.length ? Math.round((wins / trades.length) * 100) : 0;

  return (
    <div>
      <div className="page-header">
        <h2>Trade Log</h2>
        <p>
          Journal every trade with pips & ₹ P&L tracking
          {isCloudConfigured() && (
            <span style={{ marginLeft: 12, fontSize: 12, color: syncStatus === 'ok' ? 'var(--bull)' : syncStatus === 'error' ? 'var(--bear)' : 'var(--t2)' }}>
              {syncStatus === 'syncing' ? '⟳ Syncing…' : syncStatus === 'ok' ? '☁ Cloud synced' : syncStatus === 'error' ? '⚠ Sync failed' : ''}
            </span>
          )}
        </p>
      </div>

      {/* Stats */}
      <div className="stats-grid-4" style={{ marginBottom: 24 }}>
        <StatBox label="Total P&L" value={fmtINRFull(totalPnl)} valueColor={totalPnl >= 0 ? 'var(--bull)' : 'var(--bear)'} />
        <StatBox label="Total Pips" value={fmtPips(totalPips)} valueColor={totalPips >= 0 ? 'var(--bull)' : 'var(--bear)'} />
        <StatBox label="Win Rate" value={`${winRate}%`} valueColor={winRate >= 60 ? 'var(--bull)' : 'var(--accent)'} />
        <StatBox label="W / L" value={`${wins} / ${losses}`} />
      </div>

      {/* Add trade form */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="label" style={{ marginBottom: 16 }}>Add Trade</div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 12 }}>
          <div className="input-group">
            <label>Symbol</label>
            <select className="input" value={form.symbol} onChange={(e) => set('symbol', e.target.value)}>
              {SYMBOLS.map((s) => <option key={s.id} value={s.id}>{s.id}</option>)}
            </select>
          </div>
          <div className="input-group">
            <label>Direction</label>
            <select className="input" value={form.direction} onChange={(e) => set('direction', e.target.value)}>
              <option value="LONG">LONG</option>
              <option value="SHORT">SHORT</option>
            </select>
          </div>
          <div className="input-group">
            <label>Result</label>
            <select className="input" value={form.result} onChange={(e) => set('result', e.target.value)}>
              <option value="WIN">WIN</option>
              <option value="LOSS">LOSS</option>
              <option value="BE">BREAK EVEN</option>
            </select>
          </div>
          <div className="input-group">
            <label>Lots</label>
            <input className="input" type="number" step="0.01" value={form.lots} onChange={(e) => set('lots', e.target.value)} placeholder="1" />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 12 }}>
          <div className="input-group">
            <label>Entry Price</label>
            <input className="input" type="number" step="any" value={form.entry} onChange={(e) => set('entry', e.target.value)} />
          </div>
          <div className="input-group">
            <label>Exit Price</label>
            <input className="input" type="number" step="any" value={form.exit} onChange={(e) => set('exit', e.target.value)} />
          </div>
          <div className="input-group">
            <label>
              Pips
              <button
                onClick={() => setManualPips(!manualPips)}
                style={{ marginLeft: 8, fontSize: 11, color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer' }}
              >
                {manualPips ? '[auto]' : '[manual]'}
              </button>
            </label>
            <input
              className="input"
              type="number"
              step="any"
              value={manualPips ? form.pips : getAutoPips()}
              readOnly={!manualPips}
              onChange={(e) => set('pips', e.target.value)}
              style={!manualPips ? { color: 'var(--t2)' } : {}}
            />
          </div>
          <div className="input-group">
            <label>
              P&L (₹)
              <button
                onClick={() => setManualPnl(!manualPnl)}
                style={{ marginLeft: 8, fontSize: 11, color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer' }}
              >
                {manualPnl ? '[auto]' : '[manual]'}
              </button>
            </label>
            <input
              className="input"
              type="number"
              step="any"
              value={manualPnl ? form.pnlInr : (getAutoPnl() || '')}
              readOnly={!manualPnl}
              onChange={(e) => set('pnlInr', e.target.value)}
              style={!manualPnl ? { color: 'var(--t2)' } : {}}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12 }}>
          <div className="input-group">
            <label>Notes</label>
            <input className="input" value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Trade notes..." />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button className="btn btn-primary" onClick={addTrade} style={{ height: 46 }}>
              + Add Trade
            </button>
          </div>
        </div>
      </div>

      {/* Trade history */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--s3)', fontWeight: 600 }}>
          Trade History ({trades.length})
        </div>
        {trades.length === 0 ? (
          <div className="empty-state"><div className="icon">📋</div><p>No trades logged yet.</p></div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th><th>Symbol</th><th>Dir</th><th>Entry</th>
                  <th>Exit</th><th>Lots</th><th>Pips</th><th>P&L (₹)</th>
                  <th>Result</th><th>Notes</th><th></th>
                </tr>
              </thead>
              <tbody>
                {trades.map((t) => {
                  const s = SYMBOLS.find((x) => x.id === t.symbol) || SYMBOLS[0];
                  return (
                    <tr key={t.id}>
                      <td className="mono">{fmtDate(t.timestamp)}</td>
                      <td><span style={{ color: s.color, fontWeight: 700 }}>{s.icon} {t.symbol}</span></td>
                      <td><BiasTag bias={t.direction} /></td>
                      <td className="mono">{fmt(t.entry, s.priceDigits)}</td>
                      <td className="mono">{fmt(t.exit, s.priceDigits)}</td>
                      <td className="mono">{t.lots}</td>
                      <td className="mono" style={{ color: t.pips >= 0 ? 'var(--bull)' : 'var(--bear)' }}>
                        {t.pips ? fmtPips(t.pips) : '—'}
                      </td>
                      <td className="mono" style={{ color: t.pnlInr >= 0 ? 'var(--bull)' : 'var(--bear)', fontWeight: 700 }}>
                        {t.pnlInr ? fmtINRFull(t.pnlInr) : '—'}
                      </td>
                      <td><ResultTag result={t.result} /></td>
                      <td style={{ color: 'var(--t2)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.notes || ''}
                      </td>
                      <td>
                        <button className="btn-icon" onClick={() => removeTrade(t.id)} title="Remove" style={{ color: 'var(--bear)' }}>✕</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
