import React, { useState, useEffect, useRef } from 'react';
import { lsGet, lsSet, lsClearApp, cookieSet, cookieGet } from '../utils/localStorage';
import { LS_KEYS, DEFAULT_WORKER_URL } from '../config/constants';
import { notifPermission, openWhatsApp } from '../utils/notifications';
import { applyTheme } from '../config/theme';
import { testCloudConnection, generateSyncKey, isCloudConfigured } from '../utils/cloudSync';
import { fetchRaw } from '../utils/dataFetchers';
import { SYMBOLS } from '../config/symbols';
import StatBox from '../components/StatBox';
import {
  connectDrive, disconnectDrive, isDriveConnected, getDriveInfo,
  getClientId, saveClientId, backupToDrive, restoreFromDrive,
} from '../utils/driveSync';

export default function SettingsPage({ theme, onThemeChange, onSettingsSaved }) {
  const saved = lsGet(LS_KEYS.SETTINGS, {});

  const [workerUrl,    setWorkerUrl]    = useState(saved.workerUrl    || DEFAULT_WORKER_URL);
  const [anthropicKey, setAnthrKey]     = useState(saved.anthropicKey || '');
  const [finnhubKey,   setFinnKey]      = useState(saved.finnhubKey   || '');
  const [twelveKey,    setTwelveKey]    = useState(saved.twelveKey    || '');
  const [waNumber,     setWaNumber]     = useState(saved.whatsappNumber || '');
  // Sync key: localStorage first, then cookie fallback (survives browser restarts)
  const [syncKey,      setSyncKey]      = useState(saved.syncKey || cookieGet('sov_key', ''));
  const [autoSaveMsg,  setAutoSaveMsg]  = useState('');
  const [notifPerm,    setNotifPerm]    = useState(notifPermission());
  const [cloudStatus,  setCloudStatus]  = useState(null);
  const [candleDebug,  setCandleDebug]  = useState(null);
  const [candleLoading, setCandleLoading] = useState(false);
  const [tdTestResult, setTdTestResult] = useState(null);
  const [tdTesting,    setTdTesting]    = useState(false);
  const [showKvCode,   setShowKvCode]   = useState(false);

  // ── Google Drive state ──────────────────────────────────────────────────────
  const [driveClientId,  setDriveClientId]  = useState(() => getClientId());
  const [driveInfo,      setDriveInfo]      = useState(() => getDriveInfo());
  const [driveConnecting,setDriveConnecting]= useState(false);
  const [driveBacking,   setDriveBacking]   = useState(false);
  const [driveRestoring, setDriveRestoring] = useState(false);
  const [driveMsg,       setDriveMsg]       = useState('');

  const refreshDriveInfo = () => setDriveInfo(getDriveInfo());

  const handleDriveConnect = async () => {
    if (!driveClientId.trim()) {
      setDriveMsg('⚠ Paste your Google OAuth Client ID first');
      return;
    }
    setDriveConnecting(true);
    setDriveMsg('Connecting…');
    try {
      saveClientId(driveClientId);
      await connectDrive(driveClientId.trim());
      refreshDriveInfo();
      setDriveMsg('✓ Connected! First backup starting…');
      const r = await backupToDrive();
      setDriveMsg(r.ok ? '✓ Connected and first backup saved to Drive!' : `✓ Connected — backup: ${r.msg}`);
    } catch (e) {
      setDriveMsg('⚠ ' + (e.message || 'Connection failed'));
    } finally {
      setDriveConnecting(false);
      setTimeout(() => setDriveMsg(''), 6000);
    }
  };

  const handleDriveDisconnect = () => {
    disconnectDrive();
    refreshDriveInfo();
    setDriveMsg('Disconnected from Google Drive');
    setTimeout(() => setDriveMsg(''), 3000);
  };

  const handleDriveBackup = async () => {
    setDriveBacking(true);
    setDriveMsg('Backing up…');
    const r = await backupToDrive();
    refreshDriveInfo();
    setDriveMsg(r.ok ? `✓ Backup saved to Drive (${new Date(r.lastBackup).toLocaleTimeString()})` : `⚠ ${r.msg}`);
    setDriveBacking(false);
    setTimeout(() => setDriveMsg(''), 5000);
  };

  const handleDriveRestore = async () => {
    if (!window.confirm('Restore from Drive? This will overwrite local signals, trades, and settings.')) return;
    setDriveRestoring(true);
    setDriveMsg('Restoring from Drive…');
    const r = await restoreFromDrive();
    if (r.ok) {
      setDriveMsg(`✓ Restored ${r.signals} signals, ${r.trades} trades. Reloading…`);
      setTimeout(() => window.location.reload(), 2000);
    } else {
      setDriveMsg('⚠ ' + r.msg);
      setDriveRestoring(false);
      setTimeout(() => setDriveMsg(''), 5000);
    }
  };

  const fixUrl = (url) => {
    if (!url) return url;
    const trimmed = url.trim();
    if (trimmed && !trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      return 'https://' + trimmed;
    }
    return trimmed;
  };

  // ── AUTO-SAVE: debounced 600ms after any field changes ──
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setAutoSaveMsg('saving…');
    const timer = setTimeout(() => {
      const vals = {
        workerUrl:      fixUrl(workerUrl),
        anthropicKey,
        finnhubKey,
        twelveKey,
        whatsappNumber: waNumber,
        syncKey,
      };
      lsSet(LS_KEYS.SETTINGS, vals);
      // Always save sync key to cookie — survives localStorage clears
      if (syncKey) cookieSet('sov_key', syncKey);
      if (onSettingsSaved) onSettingsSaved();
      setAutoSaveMsg('✓ Saved');
      setTimeout(() => setAutoSaveMsg(''), 2000);
    }, 600);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workerUrl, anthropicKey, finnhubKey, twelveKey, waNumber, syncKey]);

  const save = () => {
    const fixedWorker = fixUrl(workerUrl);
    if (fixedWorker !== workerUrl) setWorkerUrl(fixedWorker);
    lsSet(LS_KEYS.SETTINGS, {
      workerUrl: fixedWorker, anthropicKey, finnhubKey, twelveKey,
      whatsappNumber: waNumber, syncKey,
    });
    if (syncKey) cookieSet('sov_key', syncKey);
    setAutoSaveMsg('✓ Saved');
    setTimeout(() => setAutoSaveMsg(''), 2000);
    if (onSettingsSaved) onSettingsSaved();
  };

  const persist = (overrides = {}) => {
    const vals = {
      workerUrl: fixUrl(workerUrl), anthropicKey, finnhubKey, twelveKey,
      whatsappNumber: waNumber, syncKey,
      ...overrides,
    };
    lsSet(LS_KEYS.SETTINGS, vals);
    const keyToSave = overrides.syncKey ?? syncKey;
    if (keyToSave) cookieSet('sov_key', keyToSave);
    if (onSettingsSaved) onSettingsSaved();
  };

  const handleTestCloud = async () => {
    const fixedWorker = fixUrl(workerUrl);
    lsSet(LS_KEYS.SETTINGS, {
      workerUrl: fixedWorker, anthropicKey, finnhubKey, twelveKey,
      whatsappNumber: waNumber, syncKey,
    });
    if (syncKey) cookieSet('sov_key', syncKey);
    if (onSettingsSaved) onSettingsSaved();
    setCloudStatus({ ok: null, msg: 'Testing connection…' });
    const result = await testCloudConnection();
    setCloudStatus(result);
  };

  const handleGenerateKey = () => {
    const newKey = generateSyncKey();
    setSyncKey(newKey);
    cookieSet('sov_key', newKey); // immediate cookie backup — never lost
    persist({ syncKey: newKey });
  };

  const [waTestMsg, setWaTestMsg] = useState('');

  const handleTestWhatsApp = () => {
    const clean = waNumber.replace(/[\s\-+()]/g, '');
    if (!clean || clean.length < 7) {
      setWaTestMsg('⚠ Enter a valid number first (with country code, e.g. 919876543210)');
      setTimeout(() => setWaTestMsg(''), 4000);
      return;
    }
    const testSignal = {
      symbol: 'XAUUSD', bias: 'LONG', confidence: 'HIGH', score: 78,
      entry: 2350.50, sl: 2338.00, tp1: 2370.00, tp2: 2390.00,
    };
    openWhatsApp(clean, testSignal);
    setWaTestMsg('✓ WhatsApp opened with test message — check your phone!');
    setTimeout(() => setWaTestMsg(''), 5000);
  };

  const [notifMsg, setNotifMsg] = useState('');

  const handleNotifPerm = async () => {
    if (!('Notification' in window)) {
      setNotifMsg('Your browser does not support notifications.');
      return;
    }
    setNotifMsg('Requesting…');
    try {
      const result = await Notification.requestPermission();
      setNotifPerm(result);
      if (result === 'granted') {
        setNotifMsg('✓ Enabled! Test notification sent.');
        new Notification('Sovereign Trader', { body: 'Notifications are working!', icon: '/favicon.ico' });
      } else if (result === 'denied') {
        setNotifMsg('Blocked. Click the 🔒 lock icon in your browser address bar → allow notifications.');
      } else {
        setNotifMsg('Dismissed — click again to try.');
      }
    } catch {
      setNotifMsg('Error requesting permission. Try clicking the address bar lock icon.');
    }
  };

  const handleTestCandles = async () => {
    setCandleLoading(true);
    setCandleDebug(null);
    const result = await fetchRaw(SYMBOLS[0]);
    setCandleDebug(result);
    setCandleLoading(false);
  };

  // ── Export: download ALL app data as a JSON backup file ─────────────────────
  const handleExport = () => {
    const backup = {
      version:      2,
      exportedAt:   new Date().toISOString(),
      settings:     lsGet(LS_KEYS.SETTINGS, {}),
      signals:      lsGet(LS_KEYS.SIGNALS, []),
      paperTrades:  lsGet(LS_KEYS.PAPER_TRADES, []),
      paperBalance: lsGet(LS_KEYS.PAPER_BALANCE, null),
      tradeLog:     lsGet(LS_KEYS.TRADE_LOG, []),
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `sovereign-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── Import: restore from a backup JSON file ───────────────────────────────
  const [importMsg, setImportMsg] = useState('');
  const importRef = useRef(null);

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const backup = JSON.parse(ev.target.result);
        if (!backup.settings) { setImportMsg('⚠ Invalid backup file'); return; }

        // Restore each key
        if (backup.settings)     lsSet(LS_KEYS.SETTINGS,      backup.settings);
        if (backup.signals)      lsSet(LS_KEYS.SIGNALS,        backup.signals);
        if (backup.paperTrades)  lsSet(LS_KEYS.PAPER_TRADES,   backup.paperTrades);
        if (backup.paperBalance !== undefined && backup.paperBalance !== null)
                                 lsSet(LS_KEYS.PAPER_BALANCE,  backup.paperBalance);
        if (backup.tradeLog)     lsSet(LS_KEYS.TRADE_LOG,      backup.tradeLog);

        // Restore sync key to cookie so it survives future reloads
        const sk = backup.settings.syncKey;
        if (sk) cookieSet('sov_key', sk);

        setImportMsg(`✓ Restored! ${backup.signals?.length || 0} signals, ${backup.paperTrades?.length || 0} trades. Reloading…`);
        setTimeout(() => window.location.reload(), 1800);
      } catch {
        setImportMsg('⚠ Could not parse backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // reset so same file can be re-imported
  };

  const handleClearData = () => {
    if (window.confirm('Clear app data? This removes signals, paper trades, and trade log.\n\nYour Settings (Sync Key, API keys) will be kept.\n\nThis cannot be undone.')) {
      lsClearApp();
      alert('All app data cleared.');
    }
  };

  const handleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    onThemeChange(next);
  };

  const Row = ({ label, sublabel, children }) => (
    <div style={{
      display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
      padding: '20px 0', borderBottom: '1px solid var(--s3)', gap: 24,
    }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--t1)' }}>{label}</div>
        {sublabel && <div style={{ fontSize: 13, color: 'var(--t2)', marginTop: 3 }}>{sublabel}</div>}
      </div>
      <div style={{ width: 320 }}>{children}</div>
    </div>
  );

  const MaskedInput = ({ value, onChange, placeholder }) => {
    const [show, setShow] = useState(false);
    return (
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          className="input"
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          style={{ flex: 1 }}
        />
        <button className="btn-icon" onClick={() => setShow((s) => !s)} title="Show/hide">
          {show ? '◑' : '●'}
        </button>
      </div>
    );
  };

  const kvWorkerCode = `// ── Add this block to your Cloudflare Worker ──────────────
// Place BEFORE your existing route handlers

if (url.pathname.startsWith('/kv/')) {
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
  };
  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: {
      ...cors,
      'Access-Control-Allow-Methods': 'GET, PUT',
      'Access-Control-Allow-Headers': 'Content-Type',
    }});
  }
  const parts = url.pathname.replace('/kv/', '').split('/');
  const syncKey = decodeURIComponent(parts[0] || '');
  const dataKey = parts[1] || '';
  if (!syncKey || !dataKey) {
    return new Response('{"error":"missing key"}', { status: 400, headers: cors });
  }
  const kvKey = syncKey + ':' + dataKey;
  if (request.method === 'GET') {
    const val = await env.TRADER_KV.get(kvKey);
    return new Response(val ?? 'null', { headers: cors });
  }
  if (request.method === 'PUT') {
    const body = await request.text();
    // Store for 1 year
    await env.TRADER_KV.put(kvKey, body, { expirationTtl: 31536000 });
    return new Response('{"ok":true}', { headers: cors });
  }
  return new Response('{"error":"method not allowed"}', { status: 405, headers: cors });
}`;

  return (
    <div>
      <div className="page-header">
        <h2>Settings</h2>
        <p>Configure your data sources, API keys, and preferences</p>
      </div>

      {/* ── Data Backup / Restore ─────────────────────────────────────────────── */}
      <div className="card" style={{
        marginBottom: 20,
        border: '1.5px solid #e2b34055',
        background: '#e2b34008',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <span style={{ fontSize: 16 }}>💾</span>
          <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--t1)' }}>Data Backup &amp; Restore</span>
          <span style={{
            fontSize: 11, padding: '2px 8px', borderRadius: 4,
            background: '#e2b34022', color: '#e2b340', fontWeight: 600,
          }}>Important — do this after every session</span>
        </div>
        <p style={{ fontSize: 13, color: 'var(--t2)', marginBottom: 14, lineHeight: 1.5 }}>
          App data (signals, settings, paper trades) lives in your browser's localStorage which is tied to <code style={{ fontSize: 11, background: 'var(--s3)', padding: '1px 5px', borderRadius: 3 }}>localhost:3000</code>.
          Export a backup after each session and import it if data ever disappears on restart.
        </p>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="btn btn-sm"
            onClick={handleExport}
            style={{ background: '#22c55e', color: '#fff', fontWeight: 700, border: 'none' }}
          >
            📥 Export Backup
          </button>

          <button
            className="btn btn-ghost btn-sm"
            onClick={() => importRef.current?.click()}
            style={{ fontWeight: 700 }}
          >
            📤 Import Backup
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".json"
            onChange={handleImport}
            style={{ display: 'none' }}
          />

          {importMsg && (
            <span style={{
              fontSize: 13, fontWeight: 600,
              color: importMsg.startsWith('✓') ? '#22c55e' : '#f97316',
            }}>
              {importMsg}
            </span>
          )}

          <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--t3)', fontFamily: 'monospace' }}>
            Backup includes: settings · signals · paper trades · trade log
          </span>
        </div>
      </div>

      {/* ── Google Drive Auto-Backup ─────────────────────────────────────────── */}
      <div className="card" style={{
        marginBottom: 20,
        border: driveInfo.connected ? '1.5px solid #4ade8055' : '1.5px solid #3b82f655',
        background: driveInfo.connected ? '#4ade8008' : '#3b82f608',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <span style={{ fontSize: 18 }}>☁</span>
          <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--t1)' }}>Google Drive — Auto Backup</span>
          {driveInfo.connected ? (
            <span style={{
              fontSize: 11, padding: '2px 8px', borderRadius: 4, fontWeight: 700,
              background: '#4ade8022', color: '#4ade80',
            }}>
              ● CONNECTED
            </span>
          ) : (
            <span style={{
              fontSize: 11, padding: '2px 8px', borderRadius: 4, fontWeight: 700,
              background: '#94a3b822', color: '#94a3b8',
            }}>
              ○ Not connected
            </span>
          )}
          {driveInfo.email && (
            <span style={{ fontSize: 12, color: 'var(--t2)', fontFamily: 'monospace' }}>
              {driveInfo.email}
            </span>
          )}
          {driveInfo.lastBackup && (
            <span style={{ marginLeft: 'auto', fontSize: 11, color: '#4ade80', fontFamily: 'monospace' }}>
              Last backup: {new Date(driveInfo.lastBackup).toLocaleTimeString()}
            </span>
          )}
        </div>

        {!driveInfo.connected ? (
          <>
            <p style={{ fontSize: 13, color: 'var(--t2)', marginBottom: 12, lineHeight: 1.6 }}>
              Connect your Google account to auto-backup all data every 5 minutes.
              Data is saved as <code style={{ fontSize: 11, background: 'var(--s3)', padding: '1px 5px', borderRadius: 3 }}>sovereign-trader-backup.json</code> in your Google Drive.
            </p>
            <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 12, lineHeight: 1.7, background: 'var(--s2)', padding: '10px 14px', borderRadius: 8 }}>
              <strong style={{ color: 'var(--t1)' }}>One-time setup (2 minutes):</strong><br />
              1. Go to <strong>console.cloud.google.com</strong> → APIs &amp; Services → Library → Enable <strong>"Google Drive API"</strong><br />
              2. Credentials → Create Credentials → OAuth 2.0 Client ID → Web application<br />
              3. Authorised JavaScript origins: <code style={{ background: 'var(--s3)', padding: '1px 5px', borderRadius: 3 }}>http://localhost:3000</code><br />
              4. Copy the Client ID and paste below
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                className="input"
                type="text"
                placeholder="Paste Google OAuth Client ID (ends in .apps.googleusercontent.com)"
                value={driveClientId}
                onChange={(e) => setDriveClientId(e.target.value)}
                style={{ flex: 1, minWidth: 280, fontFamily: 'monospace', fontSize: 12 }}
              />
              <button
                className="btn btn-sm"
                onClick={handleDriveConnect}
                disabled={driveConnecting || !driveClientId.trim()}
                style={{ background: '#3b82f6', color: '#fff', fontWeight: 700, border: 'none', whiteSpace: 'nowrap' }}
              >
                {driveConnecting ? '⟳ Connecting…' : '☁ Connect Drive'}
              </button>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              className="btn btn-sm"
              onClick={handleDriveBackup}
              disabled={driveBacking}
              style={{ background: '#4ade80', color: '#000', fontWeight: 700, border: 'none' }}
            >
              {driveBacking ? '⟳ Saving…' : '☁ Backup Now'}
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={handleDriveRestore}
              disabled={driveRestoring}
            >
              {driveRestoring ? '⟳ Restoring…' : '↓ Restore from Drive'}
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={handleDriveDisconnect}
              style={{ color: 'var(--bear)', borderColor: 'var(--bear)' }}
            >
              Disconnect
            </button>
            <span style={{ fontSize: 12, color: 'var(--t3)' }}>Auto-backup every 5 min while app is open</span>
          </div>
        )}

        {driveMsg && (
          <div style={{
            marginTop: 10, fontSize: 13, fontWeight: 600,
            color: driveMsg.startsWith('✓') ? '#4ade80' : driveMsg.startsWith('⚠') ? '#f97316' : 'var(--t2)',
          }}>
            {driveMsg}
          </div>
        )}
      </div>

      <div className="stats-grid-4" style={{ marginBottom: 24 }}>
        <StatBox
          label="Theme"
          value={theme === 'dark' ? '◑ Dark' : '☀ Light'}
          valueColor="var(--accent)"
        />
        <StatBox
          label="Notifications"
          value={notifPerm === 'granted' ? 'Enabled' : notifPerm === 'denied' ? 'Blocked' : 'Not set'}
          valueColor={notifPerm === 'granted' ? 'var(--bull)' : 'var(--bear)'}
        />
        <StatBox
          label="Worker Status"
          value={workerUrl ? 'Configured' : 'Missing'}
          valueColor={workerUrl ? 'var(--bull)' : 'var(--bear)'}
        />
        <StatBox
          label="Cloud Sync"
          value={isCloudConfigured() ? 'Active' : 'Local only'}
          valueColor={isCloudConfigured() ? 'var(--bull)' : 'var(--t2)'}
        />
      </div>

      <div className="card">
        {/* Worker URL */}
        <Row
          label="Cloudflare Worker URL"
          sublabel="Required for price data. Your deployed Cloudflare Worker proxy for Yahoo Finance."
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input
              className="input"
              value={workerUrl}
              onChange={(e) => setWorkerUrl(e.target.value)}
              placeholder={DEFAULT_WORKER_URL}
            />
            <button
              className="btn btn-ghost btn-sm"
              onClick={handleTestCandles}
              disabled={candleLoading}
            >
              {candleLoading ? '⟳ Testing…' : '⚡ Test Candle Data'}
            </button>
            {candleDebug && (
              <div style={{
                padding: '12px 14px', background: 'var(--s2)', borderRadius: 6,
                fontSize: 12, fontFamily: 'monospace', lineHeight: 1.8,
              }}>
                {candleDebug.error ? (
                  <div style={{ color: 'var(--bear)' }}>✕ Error: {candleDebug.error}</div>
                ) : (
                  <>
                    <div style={{ color: candleDebug.candles > 0 ? 'var(--bull)' : 'var(--bear)', fontWeight: 700 }}>
                      {candleDebug.candles > 0
                        ? `✓ ${candleDebug.candles} candles parsed successfully`
                        : '✕ 0 candles — worker not returning candle data'}
                    </div>
                    <div style={{ color: 'var(--t2)', marginTop: 4 }}>
                      HTTP {candleDebug.status} · Keys: [{candleDebug.topKeys?.join(', ')}]
                    </div>
                    {candleDebug.candles > 0 && (
                      <div style={{ color: candleDebug.hasVolume ? 'var(--bull)' : 'var(--accent)', marginTop: 2 }}>
                        {candleDebug.hasVolume
                          ? '✓ Volume data present'
                          : '⚠ No volume — add v: item.volume to your Worker candle object'}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </Row>

        {/* WhatsApp */}
        <Row
          label="WhatsApp Number"
          sublabel="Receive signal alerts via WhatsApp. Include country code — India: 91XXXXXXXXXX"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input
              className="input"
              type="tel"
              value={waNumber}
              onChange={(e) => setWaNumber(e.target.value)}
              placeholder="919876543210"
            />
            <button
              className="btn btn-ghost btn-sm"
              onClick={handleTestWhatsApp}
              disabled={!waNumber}
            >
              📱 Send Test Message
            </button>
            {waTestMsg && (
              <div style={{
                fontSize: 12, padding: '7px 10px', borderRadius: 6,
                background: waTestMsg.startsWith('✓') ? 'rgba(34,197,94,0.1)' : 'rgba(234,179,8,0.1)',
                border: `1px solid ${waTestMsg.startsWith('✓') ? 'rgba(34,197,94,0.3)' : 'rgba(234,179,8,0.3)'}`,
                color: waTestMsg.startsWith('✓') ? 'var(--bull)' : 'var(--accent)',
              }}>
                {waTestMsg}
              </div>
            )}
          </div>
        </Row>

        {/* Cloud Sync — Cloudflare KV */}
        <Row
          label="Cloud Sync Key"
          sublabel={
            <span>
              Stores data permanently in <strong>Cloudflare KV</strong> — no Firebase needed.
              Uses your existing Worker. Auto-saved to a cookie so it survives browser restarts.
            </span>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                value={syncKey}
                onChange={(e) => setSyncKey(e.target.value)}
                placeholder="Generate a key or paste your existing key"
                style={{ flex: 1, fontFamily: 'monospace', fontSize: 12 }}
              />
              <button className="btn btn-ghost" onClick={handleGenerateKey} title="Generate random key">
                Generate
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn btn-ghost"
                onClick={handleTestCloud}
                style={{ flex: 1 }}
                disabled={!syncKey}
              >
                Test Connection
              </button>
            </div>
            {cloudStatus && (
              <div style={{
                fontSize: 12,
                color: cloudStatus.ok === null ? 'var(--t2)' : cloudStatus.ok ? 'var(--bull)' : 'var(--bear)',
                padding: '7px 10px', background: 'var(--s2)', borderRadius: 6, lineHeight: 1.5,
              }}>
                {cloudStatus.ok === null ? '⟳ ' : cloudStatus.ok ? '✓ ' : '✕ '}
                {cloudStatus.msg}
              </div>
            )}
            <div style={{ fontSize: 12, color: isCloudConfigured() ? 'var(--bull)' : 'var(--t2)', lineHeight: 1.4 }}>
              {isCloudConfigured()
                ? '✓ Cloud sync active — data writes to Cloudflare KV automatically'
                : 'Enter a sync key and complete Worker KV setup to enable cloud sync'}
            </div>

            {/* Permanent Bookmark URL */}
            {syncKey && (
              <div style={{
                padding: '12px 14px', borderRadius: 6, lineHeight: 1.6,
                background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.3)',
              }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--bull)', marginBottom: 4 }}>
                  Permanent Bookmark URL
                </div>
                <div style={{ fontSize: 11, color: 'var(--t2)', marginBottom: 6, lineHeight: 1.5 }}>
                  Bookmark this URL in <strong>every browser</strong> you use.
                  Opening it auto-loads your sync key — works in Edge, Chrome, Firefox, any device.
                </div>
                <div
                  style={{
                    fontFamily: 'monospace', fontSize: 11, padding: '8px 10px',
                    background: 'var(--s2)', borderRadius: 4, wordBreak: 'break-all',
                    color: 'var(--t1)', userSelect: 'all', cursor: 'text',
                  }}
                  title="Click to select all, then Ctrl+C to copy"
                >
                  {window.location.origin}{window.location.pathname}?key={syncKey}
                </div>
                <div style={{ fontSize: 11, color: 'var(--t3)', marginTop: 6 }}>
                  Keep this URL private — it grants access to your cloud data.
                  Save it in your password manager or notes too.
                </div>
              </div>
            )}

            {/* KV setup instructions */}
            <div style={{
              marginTop: 4, padding: '12px 14px', background: 'var(--s2)',
              borderRadius: 6, fontSize: 12, lineHeight: 1.7,
            }}>
              <div style={{ fontWeight: 700, color: 'var(--t1)', marginBottom: 6 }}>
                Worker KV Setup (one-time, ~5 min)
              </div>
              <ol style={{ margin: 0, paddingLeft: 16, color: 'var(--t2)' }}>
                <li>Cloudflare Dashboard → <strong>Workers &amp; Pages → KV</strong> → Create namespace → name it <code>TRADER_KV</code></li>
                <li>Workers → your worker → <strong>Settings → Variables → KV Namespace Bindings</strong> → Add → Variable name: <code>TRADER_KV</code></li>
                <li>Add the code below to your Worker → Deploy</li>
                <li>Come back here → click <strong>Test Connection</strong></li>
              </ol>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setShowKvCode((v) => !v)}
                style={{ marginTop: 10 }}
              >
                {showKvCode ? '▲ Hide Worker Code' : '▼ Show Worker Code to Add'}
              </button>
              {showKvCode && (
                <pre style={{
                  marginTop: 10, padding: '12px', background: 'var(--s3)',
                  borderRadius: 6, fontSize: 11, overflowX: 'auto',
                  color: 'var(--t1)', lineHeight: 1.6, whiteSpace: 'pre',
                }}>
                  {kvWorkerCode}
                </pre>
              )}
            </div>
          </div>
        </Row>

        {/* Anthropic */}
        <Row label="Anthropic API Key" sublabel="Optional — enables AI analysis features">
          <MaskedInput value={anthropicKey} onChange={setAnthrKey} placeholder="sk-ant-..." />
        </Row>

        {/* Finnhub */}
        <Row label="Finnhub API Key" sublabel="Optional — alternative data source">
          <MaskedInput value={finnhubKey} onChange={setFinnKey} placeholder="finnhub key..." />
        </Row>

        {/* TwelveData — primary candle source */}
        <div style={{
          border: twelveKey ? '1.5px solid var(--bull)' : '1.5px solid var(--accent)',
          borderRadius: 10, padding: '14px 18px', marginBottom: 8,
          background: twelveKey ? 'rgba(34,197,94,0.06)' : 'rgba(226,179,64,0.08)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <span style={{ fontSize: 15, fontWeight: 800, color: twelveKey ? 'var(--bull)' : 'var(--accent)' }}>
              {twelveKey ? '✓ Twelve Data — Real Spot Candles Active' : '⚡ Twelve Data API Key Required for Real Spot Candles'}
            </span>
          </div>
          <p style={{ fontSize: 12, color: 'var(--t2)', marginBottom: 10, lineHeight: 1.6 }}>
            {twelveKey
              ? 'All candles load from Twelve Data (real spot prices). Auto-refresh every 90 seconds. Free quota: 800 req/day — at this rate: ~560 req for auto-refresh over 14 hrs + ~240 req for manual switches. When exhausted, app falls back to futures candles automatically.'
              : <>Without this key, XAUUSD & XAGUSD charts fall back to Gold/Silver <strong>Futures</strong> (GC=F / SI=F) via Yahoo Finance — prices differ by $2–8 from spot. Enter your key to get true spot candle data.<br /><strong style={{ color: 'var(--accent)' }}>Get free key: twelvedata.com → Dashboard → API Key (copy it)</strong></>
            }
          </p>
          <MaskedInput value={twelveKey} onChange={setTwelveKey} placeholder="Paste your Twelve Data API key here…" />
          {!twelveKey && (
            <div style={{ fontSize: 11, color: 'var(--t3)', marginTop: 6 }}>
              Free plan: 800 req/day · Real-time XAU/USD, XAG/USD, WTI/USD, NGAS/USD all supported
            </div>
          )}
          {twelveKey && (
            <div style={{ marginTop: 10 }}>
              <button
                className="btn btn-ghost btn-sm"
                disabled={tdTesting}
                onClick={async () => {
                  setTdTesting(true);
                  setTdTestResult(null);
                  try {
                    const url = `https://api.twelvedata.com/time_series?symbol=XAU/USD&interval=15min&outputsize=5&apikey=${twelveKey.trim()}&format=JSON`;
                    const res  = await fetch(url);
                    const data = await res.json();
                    if (data.status === 'error') {
                      setTdTestResult({ ok: false, msg: `❌ TD Error: ${data.message || data.code}` });
                    } else if (data.values && data.values.length > 0) {
                      setTdTestResult({ ok: true, msg: `✓ Working! Got ${data.values.length} XAU/USD candles. Latest close: ${data.values[0].close}` });
                    } else {
                      setTdTestResult({ ok: false, msg: `⚠ Response OK but no candle values returned. Keys: ${Object.keys(data).join(', ')}` });
                    }
                  } catch (e) {
                    setTdTestResult({ ok: false, msg: `❌ Network error: ${e.message}` });
                  } finally {
                    setTdTesting(false);
                  }
                }}
              >
                {tdTesting ? '⟳ Testing…' : '⚡ Test Twelve Data Connection'}
              </button>
              {tdTestResult && (
                <div style={{
                  marginTop: 8, padding: '8px 12px', borderRadius: 6, fontSize: 12,
                  background: tdTestResult.ok ? '#22c55e18' : '#ef444418',
                  color: tdTestResult.ok ? '#22c55e' : '#ef4444',
                  border: `1px solid ${tdTestResult.ok ? '#22c55e44' : '#ef444444'}`,
                  fontFamily: 'monospace',
                }}>
                  {tdTestResult.msg}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Theme */}
        <Row label="Theme" sublabel="Toggle between dark and light mode">
          <button className="btn btn-ghost" onClick={handleTheme} style={{ width: '100%' }}>
            {theme === 'dark' ? '☀ Switch to Light Mode' : '◑ Switch to Dark Mode'}
          </button>
        </Row>

        {/* Notifications */}
        <Row label="Desktop Notifications" sublabel="Get alerts on auto-close and high-confidence signals.">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button className="btn btn-ghost" onClick={handleNotifPerm} style={{ width: '100%' }}>
              {notifPerm === 'granted' ? '✓ Notifications Enabled' :
               notifPerm === 'denied'  ? '✗ Blocked — see instructions below' :
               '🔔 Enable Desktop Notifications'}
            </button>
            {notifMsg && (
              <div style={{
                fontSize: 12, color: notifPerm === 'granted' ? 'var(--bull)' : 'var(--accent)',
                lineHeight: 1.5, padding: '6px 10px', background: 'var(--s2)', borderRadius: 6,
              }}>
                {notifMsg}
              </div>
            )}
            {notifPerm === 'denied' && (
              <div style={{ fontSize: 12, color: 'var(--t2)', lineHeight: 1.6 }}>
                To unblock: Click the <strong>🔒 lock icon</strong> in your browser address bar
                → Site settings → Notifications → Allow
              </div>
            )}
          </div>
        </Row>

        {/* Save button */}
        <div style={{ paddingTop: 20, display: 'flex', gap: 12, alignItems: 'center' }}>
          <button className="btn btn-primary" onClick={save} style={{ flex: 1 }}>
            Save Settings
          </button>
          <button className="btn btn-danger" onClick={handleClearData}>
            Clear All Data
          </button>
          {autoSaveMsg && (
            <span style={{
              fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap',
              color: autoSaveMsg.startsWith('✓') ? 'var(--bull)' : 'var(--t2)',
            }}>
              {autoSaveMsg}
            </span>
          )}
        </div>
      </div>

      <div style={{
        marginTop: 16, padding: '16px 20px',
        background: 'var(--info-bg)', border: '1px solid var(--info)',
        borderRadius: 8, fontSize: 13, color: 'var(--info)', lineHeight: 1.6,
      }}>
        <strong>Sovereign Trader v5.0</strong> — ICT/SMC signal generator for XAUUSD, XAGUSD, USOIL, NATGAS<br />
        Settings auto-save as you type (600ms debounce). Your Sync Key is also saved to a cookie so it is
        never lost even if the browser clears local storage on exit.
      </div>
    </div>
  );
}
