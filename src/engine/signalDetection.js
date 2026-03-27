/**
 * Signal Detection — Auto Scanner
 *
 * Runs ICT analysis on all 4 symbols every SIGNAL_SCAN_MS
 * Generates signals when confluenceScore > SCORE_SIGNAL threshold
 */

import { runICTAnalysis } from './ictAnalysis';
import { fetchCandles } from '../utils/dataFetchers';
import { SCORE_SIGNAL, SCORE_HIGH } from '../config/constants';
import { signalAlert } from '../utils/notifications';
import { lsGet } from '../utils/localStorage';
import { LS_KEYS } from '../config/constants';
import { dbWrite, dbMerge } from '../utils/db';

const CLOUD_KEY = 'signals';

/**
 * Scan a single symbol and return a signal if score > threshold
 */
export async function scanSymbol(sym) {
  try {
    const candles = await fetchCandles(sym, '15m', '5d');
    if (!candles || candles.length < 30) return null;

    const analysis = runICTAnalysis(candles, sym);
    if (analysis.bias === 'NEUTRAL' || analysis.score < SCORE_SIGNAL) return null;

    return {
      id:         `${sym.id}-${Date.now()}`,
      timestamp:  Date.now(),
      symbol:     sym.id,
      symConfig:  sym,
      bias:       analysis.bias,
      score:      analysis.score,
      confidence: analysis.confidence,
      entry:      analysis.entry,
      sl:         analysis.sl,
      tp1:        analysis.tp1,
      tp2:        analysis.tp2,
      factors:    analysis.factors,
      timeframe:  '15m',
      source:     'auto',
    };
  } catch (err) {
    console.warn(`Scan failed for ${sym.id}:`, err.message);
    return null;
  }
}

/**
 * Scan all symbols and return new signals
 */
export async function scanAllSymbols(symbols, whatsappNumber = '') {
  const results = await Promise.allSettled(symbols.map((s) => scanSymbol(s)));
  const signals = results
    .filter((r) => r.status === 'fulfilled' && r.value !== null)
    .map((r) => r.value);

  // Save to localStorage + Firebase
  if (signals.length > 0) {
    const existing = lsGet(LS_KEYS.SIGNALS, []);
    const merged   = [...existing, ...signals].slice(-200); // Keep last 200
    dbWrite(LS_KEYS.SIGNALS, CLOUD_KEY, merged); // writes localStorage + Firebase

    // Alert for high-confidence signals
    for (const sig of signals) {
      if (sig.score >= SCORE_HIGH) {
        signalAlert(sig, whatsappNumber, !!whatsappNumber);
      }
    }
  }

  return signals;
}

/**
 * Add an auto-generated signal from ScannerPage — preserves full ICT analysis data
 */
export function addAutoSignal(sym, analysis, timeframe = '15m') {
  const signal = {
    id:         `auto-${sym.id}-${Date.now()}`,
    timestamp:   Date.now(),
    symbol:      sym.id,
    symConfig:   sym,
    bias:        analysis.bias,
    score:       analysis.score,
    confidence:  analysis.confidence,
    entry:       analysis.entry,
    sl:          analysis.sl,
    tp1:         analysis.tp1,
    tp2:         analysis.tp2 || null,
    factors:     analysis.factors || [],
    timeframe,
    source:      'auto',
  };

  const existing = lsGet(LS_KEYS.SIGNALS, []);
  const merged   = [...existing, signal].slice(-200);
  dbWrite(LS_KEYS.SIGNALS, CLOUD_KEY, merged);

  return signal;
}

/**
 * Add a manually-created signal
 */
export function addManualSignal(symbolId, bias, entry, sl, tp1, tp2 = null) {
  const signal = {
    id:        `manual-${Date.now()}`,
    timestamp:  Date.now(),
    symbol:    symbolId,
    bias,
    score:     0,
    confidence:'MANUAL',
    entry:     Number(entry),
    sl:        Number(sl),
    tp1:       Number(tp1),
    tp2:       tp2 ? Number(tp2) : null,
    factors:   [],
    timeframe: 'manual',
    source:    'manual',
  };

  const existing = lsGet(LS_KEYS.SIGNALS, []);
  const merged   = [...existing, signal].slice(-200);
  dbWrite(LS_KEYS.SIGNALS, CLOUD_KEY, merged); // writes localStorage + Firebase

  return signal;
}

/**
 * Load all saved signals
 */
export function loadSignals() {
  return lsGet(LS_KEYS.SIGNALS, []);
}

/**
 * Clear all saved signals
 */
export function clearSignals() {
  dbWrite(LS_KEYS.SIGNALS, CLOUD_KEY, []);
}

/** Load signals from Firebase and merge with local — call on page mount */
export async function syncSignalsFromCloud() {
  return dbMerge(LS_KEYS.SIGNALS, CLOUD_KEY, []);
}

/**
 * Filter signals by symbol/period
 */
export function filterSignals(signals, { symbol, period } = {}) {
  let filtered = [...signals];
  if (symbol && symbol !== 'ALL') {
    filtered = filtered.filter((s) => s.symbol === symbol);
  }
  if (period === 'week') {
    const cutoff = Date.now() - 7 * 24 * 3600 * 1000;
    filtered = filtered.filter((s) => s.timestamp > cutoff);
  } else if (period === 'month') {
    const cutoff = Date.now() - 30 * 24 * 3600 * 1000;
    filtered = filtered.filter((s) => s.timestamp > cutoff);
  }
  return filtered.sort((a, b) => b.timestamp - a.timestamp);
}
