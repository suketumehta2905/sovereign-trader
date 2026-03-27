import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { SYMBOLS } from './config/symbols';
import { PRICE_REFRESH_MS, SIGNAL_SCAN_MS, LS_KEYS, DEFAULT_WORKER_URL } from './config/constants';
import { getSavedTheme, applyTheme } from './config/theme';
import { fetchPrice, fetchCandles } from './utils/dataFetchers';
import { lsGet, lsSet, cookieSet, cookieGet } from './utils/localStorage';
import { scanAllSymbols, loadSignals } from './engine/signalDetection';
import { runICTAnalysis } from './engine/ictAnalysis';
import { backupToDrive, isDriveConnected } from './utils/driveSync';

import Header      from './components/Header';
import Navigation  from './components/Navigation';
import ScannerPage      from './pages/ScannerPage';
import SignalsPage      from './pages/SignalsPage';
import PaperTradingPage from './pages/PaperTradingPage';
import WalkForwardPage  from './pages/WalkForwardPage';
import CalculatorPage   from './pages/CalculatorPage';
import TradeLogPage     from './pages/TradeLogPage';
import KnowledgePage    from './pages/KnowledgePage';
import SettingsPage     from './pages/SettingsPage';

export default function App() {
  const [activeTab, setActiveTab] = useState('scanner');
  const [theme, setTheme]         = useState(() => getSavedTheme());

  // Live price data: [{ sym, data: { price, changePct, change } }]
  const [prices, setPrices] = useState(
    SYMBOLS.map((s) => ({ sym: s, data: null }))
  );

  // ICT analysis cache per symbol
  const [analyses, setAnalyses] = useState({});

  // Latest auto-scan signals (passed to SignalsPage to trigger refresh)
  const [latestSignals, setLatestSignals] = useState([]);

  // Settings version — bumped when user saves settings so useEffects restart
  const [settingsVer, setSettingsVer] = useState(0);
  const workerUrl = useMemo(
    () => lsGet(LS_KEYS.SETTINGS, {})?.workerUrl || DEFAULT_WORKER_URL,
    [settingsVer] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const handleSettingsSaved = useCallback(() => {
    setSettingsVer((v) => v + 1);
  }, []);

  // Apply saved theme on mount
  useEffect(() => {
    applyTheme(theme);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Bootstrap sync key from URL ?key=xxx ──────────────────────────────────
  // This makes the app work across ALL browsers permanently.
  // User bookmarks: http://localhost:3000/?key=THEIR_KEY
  // Any browser, any device — just open the bookmark, key is auto-loaded.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlKey = params.get('key');
    if (urlKey && urlKey.length >= 8) {
      const current = lsGet(LS_KEYS.SETTINGS, {});
      if (current.syncKey !== urlKey) {
        lsSet(LS_KEYS.SETTINGS, { ...current, syncKey: urlKey });
        setSettingsVer((v) => v + 1); // reload workerUrl memo + restart loops
      }
      cookieSet('sov_key', urlKey); // cookie backup
      // Remove key from URL bar (keep it out of browser history for privacy)
      window.history.replaceState({}, '', window.location.pathname);
    } else {
      // No key in URL — restore from cookie if localStorage is empty
      const current = lsGet(LS_KEYS.SETTINGS, {});
      if (!current.syncKey) {
        const cookieKey = cookieGet('sov_key', '');
        if (cookieKey) {
          lsSet(LS_KEYS.SETTINGS, { ...current, syncKey: cookieKey });
          setSettingsVer((v) => v + 1);
        }
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Price refresh loop (every 2 seconds) ──
  useEffect(() => {
    if (!workerUrl) return; // Don't spam if no worker configured

    const fetchAll = async () => {
      const results = await Promise.allSettled(
        SYMBOLS.map((sym) => fetchPrice(sym).then((data) => ({ sym, data })))
      );
      const updated = results.map((r, i) =>
        r.status === 'fulfilled' ? r.value : { sym: SYMBOLS[i], data: prices[i]?.data }
      );
      setPrices(updated);
    };

    fetchAll(); // Immediate first fetch
    const id = setInterval(fetchAll, PRICE_REFRESH_MS);
    return () => clearInterval(id);
  }, [workerUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Analysis refresh loop (every 30 seconds) ──
  useEffect(() => {
    if (!workerUrl) return;

    const analyzeAll = async () => {
      for (const sym of SYMBOLS) {
        try {
          const candles = await fetchCandles(sym, '15m', '5d');
          if (candles && candles.length > 20) {
            const a = runICTAnalysis(candles, sym);
            setAnalyses((prev) => ({ ...prev, [sym.id]: a }));
          }
        } catch {}
      }
    };

    analyzeAll();
    const id = setInterval(analyzeAll, 30000);
    return () => clearInterval(id);
  }, [workerUrl]);

  // ── Signal scanner loop (every 30 seconds) ──
  useEffect(() => {
    if (!workerUrl) return;

    const scan = async () => {
      try {
        const settings = lsGet(LS_KEYS.SETTINGS, {});
        const signals = await scanAllSymbols(SYMBOLS, settings.whatsappNumber || '');
        if (signals.length > 0) setLatestSignals(signals);
      } catch {}
    };

    // Start after 10s delay to avoid hammering on startup
    let intervalId = null;
    const delay = setTimeout(() => {
      scan();
      intervalId = setInterval(scan, SIGNAL_SCAN_MS);
    }, 10000);

    return () => { clearTimeout(delay); if (intervalId) clearInterval(intervalId); };
  }, [workerUrl]);

  const handleAnalysisUpdate = useCallback((symId, analysis) => {
    setAnalyses((prev) => ({ ...prev, [symId]: analysis }));
  }, []);

  // Called by ScannerPage whenever a new signal is auto-saved or manually sent.
  // Pushes the updated signal list into latestSignals so SignalsPage re-renders.
  const handleSignalAdded = useCallback((updatedSignals) => {
    setLatestSignals([...updatedSignals]);
  }, []);

  // ── Google Drive auto-backup every 5 minutes ──
  useEffect(() => {
    const id = setInterval(async () => {
      if (isDriveConnected()) {
        await backupToDrive();
      }
    }, 5 * 60 * 1000); // 5 minutes
    return () => clearInterval(id);
  }, []);

  const handleThemeChange = (next) => setTheme(next);

  // Render active page
  const renderPage = () => {
    switch (activeTab) {
      case 'scanner':
        return (
          <ScannerPage
            prices={prices}
            analyses={analyses}
            onAnalysisUpdate={handleAnalysisUpdate}
            onSignalAdded={handleSignalAdded}
          />
        );
      case 'signals':
        return <SignalsPage latestSignals={latestSignals} />;
      case 'paper':
        return <PaperTradingPage prices={prices} />;
      case 'wfo':
        return <WalkForwardPage />;
      case 'calculator':
        return <CalculatorPage />;
      case 'tradelog':
        return <TradeLogPage />;
      case 'knowledge':
        return <KnowledgePage />;
      case 'settings':
        return <SettingsPage theme={theme} onThemeChange={handleThemeChange} onSettingsSaved={handleSettingsSaved} />;
      default:
        return null;
    }
  };

  // Show setup notice if no worker URL
  const showSetup = !workerUrl;

  return (
    <div className="app-shell">
      <Header
        prices={prices}
        theme={theme}
        onThemeChange={handleThemeChange}
        onLogoClick={() => setActiveTab('scanner')}
      />
      <Navigation activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Setup notice */}
      {showSetup && (
        <div
          style={{
            background: 'var(--accent-glow)',
            borderBottom: '1px solid var(--accent)',
            padding: '12px 24px',
            textAlign: 'center',
            fontSize: 14,
            color: 'var(--accent)',
          }}
        >
          ⚙ Configure your Cloudflare Worker URL in{' '}
          <button
            onClick={() => setActiveTab('settings')}
            style={{
              background: 'none', border: 'none',
              color: 'var(--accent)', fontWeight: 700,
              cursor: 'pointer', textDecoration: 'underline', fontSize: 14,
            }}
          >
            Settings
          </button>{' '}
          to start receiving live data.
        </div>
      )}

      <main className="page-content">
        {renderPage()}
      </main>

      {/* Footer */}
      <footer
        style={{
          padding: '12px 24px',
          borderTop: '1px solid var(--s3)',
          textAlign: 'center',
          fontSize: 12,
          color: 'var(--t3)',
        }}
      >
        Sovereign Trader v5.0 — ICT/SMC Signal Generator — For educational use only. Not financial advice.
      </footer>
    </div>
  );
}
