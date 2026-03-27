import React, { useState, useEffect } from 'react';
import { SYMBOLS } from '../config/symbols';
import { calcPips, pipsToINR } from '../utils/pipCalculations';
import { fmt, fmtINRFull, fmtPips, fmtTime } from '../utils/formatting';
import { lsGet, lsSet } from '../utils/localStorage';
import { LS_KEYS, STARTING_CAPITAL_INR } from '../config/constants';
import { sendDesktopNotif } from '../utils/notifications';
import { cloudRead, isCloudConfigured } from '../utils/cloudSync';
import { dbWrite } from '../utils/db';
import StatBox from '../components/StatBox';
import { BiasTag, ResultTag } from '../components/Tag';

const LS_TRADES = LS_KEYS.PAPER_TRADES;
const LS_BAL   = LS_KEYS.PAPER_BALANCE;
const CLOUD_KEY = 'paper_account';

// Write paper account to localStorage + Firebase in one call
function syncPaper(positions, history, balance) {
  const data = { positions, history, balance };
  lsSet(LS_TRADES, positions);
  lsSet('st_paper_hist', history);
  lsSet(LS_BAL, balance);
  dbWrite(CLOUD_KEY, CLOUD_KEY, data); // single Firebase write for entire account
}

export default function PaperTradingPage({ prices }) {
  const [positions, setPositions] = useState(() => lsGet(LS_TRADES, []));
  const [history,   setHistory]   = useState(() => lsGet('st_paper_hist', []));
  const [balance,   setBalance]   = useState(() => lsGet(LS_BAL, STARTING_CAPITAL_INR));
  const [syncStatus, setSyncStatus] = useState('');

  // On mount: pull from cloud if configured
  useEffect(() => {
    if (!isCloudConfigured()) return;
    setSyncStatus('syncing');
    cloudRead(CLOUD_KEY).then((data) => {
      if (data && typeof data === 'object') {
        if (Array.isArray(data.positions)) {
          setPositions(data.positions);
          lsSet(LS_TRADES, data.positions);
        }
        if (Array.isArray(data.history)) {
          setHistory(data.history);
          lsSet('st_paper_hist', data.history);
        }
        if (typeof data.balance === 'number') {
          setBalance(data.balance);
          lsSet(LS_BAL, data.balance);
        }
      }
      setSyncStatus('ok');
    }).catch(() => setSyncStatus('error'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [sym,   setSym]   = useState('XAUUSD');
  const [bias,  setBias]  = useState('LONG');
  const [entry, setEntry] = useState('');
  const [sl,    setSl]    = useState('');
  const [tp1,   setTp1]   = useState('');
  const [lots,  setLots]  = useState('1');
  const [error, setError] = useState('');

  const symConfig = (id) => SYMBOLS.find((s) => s.id === id) || SYMBOLS[0];

  // Auto-close check — runs when prices update
  useEffect(() => {
    if (!positions.length || !prices) return;
    let updated = [...positions];
    let closed  = [];
    let newBal  = balance;

    updated = updated.filter((pos) => {
      const priceData = prices.find((p) => p.sym.id === pos.symbol);
      if (!priceData?.data?.price) return true;

      const currentPrice = priceData.data.price;
      const s = symConfig(pos.symbol);
      const isLong = pos.bias === 'LONG';
      let hit = null;

      if (isLong) {
        if (currentPrice <= pos.sl)  hit = { type: 'SL', price: pos.sl };
        if (currentPrice >= pos.tp1) hit = { type: 'TP1', price: pos.tp1 };
      } else {
        if (currentPrice >= pos.sl)  hit = { type: 'SL', price: pos.sl };
        if (currentPrice <= pos.tp1) hit = { type: 'TP1', price: pos.tp1 };
      }

      if (!hit) return true;

      // Close position
      const pips   = calcPips(s, pos.entry, hit.price);
      const dirMult = isLong
        ? (hit.price > pos.entry ? 1 : -1)
        : (hit.price < pos.entry ? 1 : -1);
      const pnl = pipsToINR(s, pips, pos.lots) * dirMult;

      const closedPos = {
        ...pos,
        closePrice: hit.price,
        closeTime:  Date.now(),
        closeType:  hit.type,
        pips:       +(pips * dirMult).toFixed(s.pipDigits),
        pnlInr:     Math.round(pnl),
        result:     hit.type === 'TP1' ? 'WIN' : 'LOSS',
      };

      closed.push(closedPos);
      newBal += Math.round(pnl);

      sendDesktopNotif(
        `${pos.symbol} ${hit.type} Hit`,
        `${pos.bias} closed at ${fmt(hit.price, s.priceDigits)} | P&L: ${fmtINRFull(pnl)}`
      );

      return false; // Remove from open positions
    });

    if (closed.length > 0) {
      const newHist = [...closed, ...history];
      setPositions(updated);
      setHistory(newHist);
      setBalance(newBal);
      lsSet(LS_TRADES, updated);
      lsSet('st_paper_hist', newHist);
      lsSet(LS_BAL, newBal);
      syncPaper(updated, newHist, newBal);
    }
  }, [prices]); // eslint-disable-line react-hooks/exhaustive-deps

  // Calc open P&L
  const openPnl = positions.reduce((sum, pos) => {
    const priceData = prices?.find((p) => p.sym.id === pos.symbol);
    const cp = priceData?.data?.price;
    if (!cp) return sum;
    const s = symConfig(pos.symbol);
    const pips   = calcPips(s, pos.entry, cp);
    const dirMult = pos.bias === 'LONG' ? (cp > pos.entry ? 1 : -1) : (cp < pos.entry ? 1 : -1);
    return sum + pipsToINR(s, pips, pos.lots) * dirMult;
  }, 0);

  const realizedPnl = balance - STARTING_CAPITAL_INR;

  const openPosition = () => {
    setError('');
    if (!entry || !sl || !tp1) { setError('Entry, SL and TP1 required'); return; }
    const pos = {
      id:        Date.now(),
      symbol:    sym,
      bias,
      entry:     +entry,
      sl:        +sl,
      tp1:       +tp1,
      lots:      +lots,
      openTime:  Date.now(),
    };
    const updated = [pos, ...positions];
    setPositions(updated);
    lsSet(LS_TRADES, updated);
    syncPaper(updated, history, balance);
    setEntry(''); setSl(''); setTp1('');
  };

  const closeManual = (pos) => {
    const priceData = prices?.find((p) => p.sym.id === pos.symbol);
    const cp = priceData?.data?.price || pos.entry;
    const s  = symConfig(pos.symbol);
    const pips   = calcPips(s, pos.entry, cp);
    const dirMult = pos.bias === 'LONG' ? (cp > pos.entry ? 1 : -1) : (cp < pos.entry ? 1 : -1);
    const pnl    = pipsToINR(s, pips, pos.lots) * dirMult;

    const closed = {
      ...pos,
      closePrice: cp,
      closeTime:  Date.now(),
      closeType:  'MANUAL',
      pips:       +(pips * dirMult).toFixed(s.pipDigits),
      pnlInr:     Math.round(pnl),
      result:     pnl >= 0 ? 'WIN' : 'LOSS',
    };

    const updatedPos = positions.filter((p) => p.id !== pos.id);
    const newHist    = [closed, ...history];
    const newBal     = balance + Math.round(pnl);

    setPositions(updatedPos);
    setHistory(newHist);
    setBalance(newBal);
    lsSet(LS_TRADES, updatedPos);
    lsSet('st_paper_hist', newHist);
    lsSet(LS_BAL, newBal);
    syncPaper(updatedPos, newHist, newBal);
  };

  const resetAccount = () => {
    if (window.confirm('Reset paper trading account to ₹10,00,000?')) {
      setPositions([]); setHistory([]); setBalance(STARTING_CAPITAL_INR);
      lsSet(LS_TRADES, []); lsSet('st_paper_hist', []); lsSet(LS_BAL, STARTING_CAPITAL_INR);
      syncPaper([], [], STARTING_CAPITAL_INR);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h2>Paper Trading</h2>
        <p>
          Practice with ₹10,00,000 virtual capital — auto-closes on SL/TP hit
          {isCloudConfigured() && (
            <span style={{ marginLeft: 12, fontSize: 12, color: syncStatus === 'ok' ? 'var(--bull)' : syncStatus === 'error' ? 'var(--bear)' : 'var(--t2)' }}>
              {syncStatus === 'syncing' ? '⟳ Syncing…' : syncStatus === 'ok' ? '☁ Cloud synced' : syncStatus === 'error' ? '⚠ Sync failed' : ''}
            </span>
          )}
        </p>
      </div>

      {/* Dashboard */}
      <div className="stats-grid-4" style={{ marginBottom: 24 }}>
        <StatBox label="Starting Capital" value={fmtINRFull(STARTING_CAPITAL_INR)} />
        <StatBox
          label="Current Balance"
          value={fmtINRFull(balance + openPnl)}
          valueColor={(balance + openPnl) >= STARTING_CAPITAL_INR ? 'var(--bull)' : 'var(--bear)'}
        />
        <StatBox
          label="Realized P&L"
          value={fmtINRFull(realizedPnl)}
          valueColor={realizedPnl >= 0 ? 'var(--bull)' : 'var(--bear)'}
        />
        <StatBox
          label="Open P&L"
          value={fmtINRFull(Math.round(openPnl))}
          valueColor={openPnl >= 0 ? 'var(--bull)' : 'var(--bear)'}
        />
      </div>

      {/* Open position form */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="label" style={{ marginBottom: 14 }}>Open Position</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr) auto', gap: 12, alignItems: 'end' }}>
          <div className="input-group">
            <label>Symbol</label>
            <select className="input" value={sym} onChange={(e) => setSym(e.target.value)}>
              {SYMBOLS.map((s) => <option key={s.id} value={s.id}>{s.icon} {s.id}</option>)}
            </select>
          </div>
          <div className="input-group">
            <label>Direction</label>
            <select className="input" value={bias} onChange={(e) => setBias(e.target.value)}>
              <option value="LONG">▲ LONG</option>
              <option value="SHORT">▼ SHORT</option>
            </select>
          </div>
          <div className="input-group">
            <label>Entry</label>
            <input className="input" type="number" step="any" value={entry} onChange={(e) => setEntry(e.target.value)} />
          </div>
          <div className="input-group">
            <label>Stop Loss</label>
            <input className="input" type="number" step="any" value={sl} onChange={(e) => setSl(e.target.value)} />
          </div>
          <div className="input-group">
            <label>TP1</label>
            <input className="input" type="number" step="any" value={tp1} onChange={(e) => setTp1(e.target.value)} />
          </div>
          <div className="input-group">
            <label>Lots</label>
            <input className="input" type="number" step="0.01" value={lots} onChange={(e) => setLots(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={openPosition} style={{ height: 46 }}>Open</button>
        </div>
        {error && <div style={{ color: 'var(--bear)', fontSize: 13, marginTop: 8 }}>{error}</div>}
      </div>

      {/* Open positions */}
      <div className="card" style={{ marginBottom: 24, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--s3)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontWeight: 600 }}>Open Positions ({positions.length})</span>
          <button className="btn btn-ghost btn-xs" onClick={resetAccount}>Reset Account</button>
        </div>
        {positions.length === 0 ? (
          <div className="empty-state"><div className="icon">◉</div><p>No open positions</p></div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead><tr>
                <th>Symbol</th><th>Dir</th><th>Entry</th><th>SL</th><th>TP1</th>
                <th>Lots</th><th>Live Price</th><th>Open P&L</th><th>Opened</th><th></th>
              </tr></thead>
              <tbody>
                {positions.map((pos) => {
                  const s  = symConfig(pos.symbol);
                  const pd = prices?.find((p) => p.sym.id === pos.symbol)?.data;
                  const cp = pd?.price;
                  let pnl  = null;
                  if (cp) {
                    const pips = calcPips(s, pos.entry, cp);
                    const mult = pos.bias === 'LONG' ? (cp > pos.entry ? 1 : -1) : (cp < pos.entry ? 1 : -1);
                    pnl = Math.round(pipsToINR(s, pips, pos.lots) * mult);
                  }
                  return (
                    <tr key={pos.id}>
                      <td><span style={{ color: s.color, fontWeight: 700 }}>{s.icon} {pos.symbol}</span></td>
                      <td><BiasTag bias={pos.bias} /></td>
                      <td className="mono">{fmt(pos.entry, s.priceDigits)}</td>
                      <td className="mono" style={{ color: 'var(--bear)' }}>{fmt(pos.sl, s.priceDigits)}</td>
                      <td className="mono" style={{ color: 'var(--bull)' }}>{fmt(pos.tp1, s.priceDigits)}</td>
                      <td className="mono">{pos.lots}</td>
                      <td className="mono">{cp ? fmt(cp, s.priceDigits) : '—'}</td>
                      <td className="mono" style={{ fontWeight: 700, color: pnl >= 0 ? 'var(--bull)' : 'var(--bear)' }}>
                        {pnl !== null ? fmtINRFull(pnl) : '—'}
                      </td>
                      <td className="mono">{fmtTime(pos.openTime)}</td>
                      <td>
                        <button className="btn btn-danger btn-xs" onClick={() => closeManual(pos)}>Close</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* History */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--s3)', fontWeight: 600 }}>
          Closed Trades ({history.length})
        </div>
        {history.length === 0 ? (
          <div className="empty-state"><div className="icon">📋</div><p>No closed trades yet</p></div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead><tr>
                <th>Symbol</th><th>Dir</th><th>Entry</th><th>Close</th>
                <th>Type</th><th>Pips</th><th>P&L (₹)</th><th>Result</th><th>Closed</th>
              </tr></thead>
              <tbody>
                {history.map((t, i) => {
                  const s = symConfig(t.symbol);
                  return (
                    <tr key={t.id || i}>
                      <td><span style={{ color: s.color, fontWeight: 700 }}>{s.icon} {t.symbol}</span></td>
                      <td><BiasTag bias={t.bias} /></td>
                      <td className="mono">{fmt(t.entry, s.priceDigits)}</td>
                      <td className="mono">{fmt(t.closePrice, s.priceDigits)}</td>
                      <td><span className="tag tag-info">{t.closeType}</span></td>
                      <td className="mono" style={{ color: t.pips >= 0 ? 'var(--bull)' : 'var(--bear)' }}>
                        {fmtPips(t.pips)}
                      </td>
                      <td className="mono" style={{ fontWeight: 700, color: t.pnlInr >= 0 ? 'var(--bull)' : 'var(--bear)' }}>
                        {fmtINRFull(t.pnlInr)}
                      </td>
                      <td><ResultTag result={t.result} /></td>
                      <td className="mono">{fmtTime(t.closeTime)}</td>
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
