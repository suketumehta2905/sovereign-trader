import { DEFAULT_WORKER_URL } from '../config/constants';
import { lsGet } from './localStorage';
import { LS_KEYS } from '../config/constants';

function getWorkerUrl() {
  const settings = lsGet(LS_KEYS.SETTINGS, {});
  return (settings.workerUrl || DEFAULT_WORKER_URL).replace(/\/$/, '');
}

function encodeYF(sym) {
  return encodeURIComponent(sym);
}

// ── TwelveData fallback ───────────────────────────────────────────────────────
const TD_INTERVAL = {
  '1m': '1min', '5m': '5min', '15m': '15min',
  '60m': '1h',  '1h': '1h',   '1d':  '1day',
};
// Maps Yahoo Finance / app tickers → Twelve Data symbol strings
const TD_SYMBOL = {
  'XAUUSD=X': 'XAU/USD',   // Gold spot
  'XAGUSD=X': 'XAG/USD',   // Silver spot
  'GC=F':     'XAU/USD',   // Gold futures fallback
  'SI=F':     'XAG/USD',   // Silver futures fallback
  'CL=F':     'WTI/USD',   // Crude Oil WTI
  'NG=F':     'NGAS/USD',  // Natural Gas
};

async function fetchFromTwelveData(sym, tf) {
  const settings = lsGet(LS_KEYS.SETTINGS, {});
  if (!settings.twelveKey) throw new Error('No TwelveData key configured');

  const symbol   = TD_SYMBOL[sym.yf] || sym.id;
  const interval = TD_INTERVAL[tf] || '15min';
  const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=${interval}&outputsize=500&apikey=${settings.twelveKey}&format=JSON`;

  const res  = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`TwelveData HTTP ${res.status}`);
  const data = await res.json();

  if (data.status === 'error') throw new Error(data.message || 'TwelveData error');
  if (!data.values || !Array.isArray(data.values)) throw new Error('No values in TwelveData response');

  return data.values
    .map((v) => ({
      time:   Math.floor(new Date(v.datetime).getTime() / 1000),
      open:   parseFloat(v.open),
      high:   parseFloat(v.high),
      low:    parseFloat(v.low),
      close:  parseFloat(v.close),
      volume: parseFloat(v.volume) || 0,
    }))
    .filter((c) => !isNaN(c.open) && !isNaN(c.close) && c.high >= c.low && c.high > 0)
    .sort((a, b) => a.time - b.time);
}

// ── Candle parser ─────────────────────────────────────────────────────────────
/**
 * Normalise any candle response shape into [{time,open,high,low,close,volume}]
 * Handles:
 *   1. Plain array: [{time,open,high,low,close}]
 *   2. {candles:[...]}
 *   3. {t:[],o:[],h:[],l:[],c:[],v:[]}
 *   4. {timestamp:[],indicators:{quote:[{open,high,low,close,volume}]}}
 *   5. {chart:{result:[{timestamp:[],indicators:{...}}]}}  ← Yahoo Finance raw
 */
function parseCandles(data) {
  let candles = [];

  // Shape 5: raw Yahoo Finance chart response
  if (data?.chart?.result?.[0]) {
    const r = data.chart.result[0];
    const q = r.indicators?.quote?.[0] || {};
    candles = (r.timestamp || []).map((t, i) => ({
      time:   t,
      open:   q.open?.[i],
      high:   q.high?.[i],
      low:    q.low?.[i],
      close:  q.close?.[i],
      volume: q.volume?.[i] || 0,
    }));
  }
  // Shape 1: plain array
  else if (Array.isArray(data)) {
    candles = data;
  }
  // Shape 2: {candles:[...]} — supports both {time,open,...} and compact {t,o,h,l,c,v}
  else if (data?.candles && Array.isArray(data.candles)) {
    const sample = data.candles[0] || {};
    if ('t' in sample) {
      // Compact format from Cloudflare Worker: {t, o, h, l, c, v}
      candles = data.candles.map((c) => ({
        time:   c.t,
        open:   c.o,
        high:   c.h,
        low:    c.l,
        close:  c.c,
        volume: c.v || 0,
      }));
    } else {
      candles = data.candles;
    }
  }
  // Shape 3: {t:[],o:[],h:[],l:[],c:[]}
  else if (data?.t && Array.isArray(data.t)) {
    candles = data.t.map((t, i) => ({
      time:   t,
      open:   data.o?.[i],
      high:   data.h?.[i],
      low:    data.l?.[i],
      close:  data.c?.[i],
      volume: data.v?.[i] || 0,
    }));
  }
  // Shape 4: {timestamp:[],indicators:{...}}
  else if (data?.timestamp && Array.isArray(data.timestamp)) {
    const q = data.indicators?.quote?.[0] || {};
    candles = data.timestamp.map((t, i) => ({
      time:   t,
      open:   q.open?.[i],
      high:   q.high?.[i],
      low:    q.low?.[i],
      close:  q.close?.[i],
      volume: q.volume?.[i] || 0,
    }));
  }

  return candles
    .filter((c) => c && c.time != null && c.open != null && c.high != null && c.low != null && c.close != null)
    .map((c) => ({
      time:   c.time > 1e10 ? Math.floor(c.time / 1000) : Math.floor(c.time),
      open:   Number(c.open),
      high:   Number(c.high),
      low:    Number(c.low),
      close:  Number(c.close),
      volume: Number(c.volume || 0),
    }))
    .filter((c) => !isNaN(c.open) && !isNaN(c.close) && c.high >= c.low && c.high > 0)
    .sort((a, b) => a.time - b.time);
}

// ── 4h Aggregation ────────────────────────────────────────────────────────────
/**
 * Aggregate 1h candles into N-hour candles by grouping on UTC time blocks.
 * e.g. hours=4 groups 00:00-03:59, 04:00-07:59, 08:00-11:59, 12:00-15:59, etc.
 */
function aggregateToNHour(candles, hours) {
  const blockSec = hours * 3600;
  const buckets = {};
  for (const c of candles) {
    const bucket = Math.floor(c.time / blockSec) * blockSec;
    if (!buckets[bucket]) {
      buckets[bucket] = { time: bucket, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume };
    } else {
      const b = buckets[bucket];
      b.high   = Math.max(b.high, c.high);
      b.low    = Math.min(b.low, c.low);
      b.close  = c.close;          // last candle in block is the close
      b.volume += c.volume;
    }
  }
  return Object.values(buckets).sort((a, b) => a.time - b.time);
}

// ── Public API ────────────────────────────────────────────────────────────────

/** Parse a Yahoo Finance quote response into {price, prevClose, change, changePct} */
function parseQuote(data) {
  const quote     = data?.quoteResponse?.result?.[0] || data;
  const price     = quote.regularMarketPrice || quote.price || quote.c || 0;
  const prev      = quote.regularMarketPreviousClose || quote.previousClose ||
                    quote.chartPreviousClose || quote.pc || price;
  const change    = quote.regularMarketChange || quote.change || (price - prev);
  const changePct = quote.regularMarketChangePercent || quote.changePct ||
                    (prev ? ((price - prev) / prev) * 100 : 0);
  return {
    price:     Number(price),
    prevClose: Number(prev),
    change:    Number(change),
    changePct: Number(changePct),
  };
}

/** Fetch live price for a symbol.
 *  Priority:
 *   1. Twelve Data /quote — real spot price (when key configured)
 *   2. Cloudflare Worker → Yahoo Finance with sym.yf (spot ticker)
 *   3. Cloudflare Worker → Yahoo Finance with sym.yfCandle (futures fallback)
 */
export async function fetchPrice(sym) {
  const settings = lsGet(LS_KEYS.SETTINGS, {});

  // ── 1. Twelve Data quote (true spot, matches broker) ─────────────────────
  if (settings.twelveKey) {
    try {
      const tdSym = TD_SYMBOL[sym.yf] || TD_SYMBOL[sym.yfCandle] || sym.id;
      const url   = `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(tdSym)}&apikey=${settings.twelveKey.trim()}`;
      const res   = await fetch(url);
      const data  = await res.json();
      if (data.close && !data.status) {
        const price     = parseFloat(data.close);
        const prev      = parseFloat(data.previous_close) || price;
        const change    = parseFloat(data.change)         || (price - prev);
        const changePct = parseFloat(data.percent_change) || (prev ? (change / prev) * 100 : 0);
        if (price > 0) return { price, prevClose: prev, change, changePct };
      }
    } catch {}
  }

  // ── 2. Worker with spot ticker (XAUUSD=X) ────────────────────────────────
  const tryWorker = async (ticker) => {
    const res  = await fetch(`${getWorkerUrl()}?source=yf&sym=${encodeYF(ticker)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const q    = parseQuote(data);
    if (!q.price || q.price === 0) throw new Error('zero price');
    return q;
  };

  try { return await tryWorker(sym.yf); } catch {}

  // ── 3. Worker with futures fallback (GC=F) ───────────────────────────────
  if (sym.yfCandle && sym.yfCandle !== sym.yf) {
    try { return await tryWorker(sym.yfCandle); } catch {}
  }

  throw new Error(`fetchPrice failed for ${sym.id}`);
}

/** Fetch OHLCV candles.
 *
 * Priority order:
 *   1. Twelve Data (PRIMARY when API key is configured) — real spot data for
 *      XAU/USD, XAG/USD, WTI/USD, NGAS/USD. Free plan: 800 req/day.
 *   2. Cloudflare Worker → Yahoo Finance (fallback, or primary when no TD key).
 *      Uses sym.yfCandle (futures ticker) when set so the Worker returns reliable data.
 *
 * When tfEntry.aggregate is set, fetches base interval then aggregates client-side.
 */
// Tracks which source delivered the last candle batch — read by ScannerPage for the badge
export let lastCandleSource = { source: 'none', label: 'No data', color: '#6b7280', spot: false };

export async function fetchCandles(sym, tf = '15m', range = '5d', aggregateHours = null) {
  const settings     = lsGet(LS_KEYS.SETTINGS, {});
  const candleTicker = sym.yfCandle || sym.yf;
  let candles = [];
  let usedSource = 'none';

  // ── Primary: Twelve Data (real spot prices, free plan supported) ──────────
  if (settings.twelveKey) {
    try {
      candles = await fetchFromTwelveData(sym, tf);
      if (candles.length > 0) {
        usedSource = 'twelvedata';
        console.info(`[fetchCandles] TwelveData OK: ${candles.length} candles for ${sym.id} (${tf})`);
      } else {
        console.warn(`[fetchCandles] TwelveData returned 0 candles for ${sym.id} — trying Worker`);
      }
    } catch (tdErr) {
      console.warn(`[fetchCandles] TwelveData failed for ${sym.id}:`, tdErr.message, '— trying Worker');
    }
  }

  // ── Fallback: Cloudflare Worker → Yahoo Finance ───────────────────────────
  if (candles.length === 0) {
    try {
      const url  = `${getWorkerUrl()}?source=yf&sym=${encodeYF(candleTicker)}&type=candle&tf=${tf}&range=${range}`;
      const res  = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Worker HTTP ${res.status}`);
      const data = await res.json();
      candles = parseCandles(data);
      if (candles.length > 0) {
        usedSource = candleTicker.endsWith('=F') ? 'yahoo-futures' : 'yahoo-spot';
      } else {
        console.warn(`[fetchCandles] Worker returned 0 candles for ${sym.id}.`);
      }
    } catch (err) {
      console.warn(`[fetchCandles] Worker error for ${sym.id}:`, err.message);
    }
  }

  // Update the exported source tracker
  lastCandleSource = usedSource === 'twelvedata'
    ? { source: 'twelvedata',    label: 'Twelve Data · Spot',    color: '#22c55e', spot: true  }
    : usedSource === 'yahoo-spot'
    ? { source: 'yahoo-spot',    label: 'Yahoo Finance · Spot',  color: '#3b82f6', spot: true  }
    : usedSource === 'yahoo-futures'
    ? { source: 'yahoo-futures', label: 'Yahoo Finance · Futures', color: '#f97316', spot: false }
    : { source: 'none',          label: 'No data',               color: '#ef4444', spot: false };

  // ── Client-side aggregation (e.g. 1h → 4h) ───────────────────────────────
  if (aggregateHours && candles.length > 0) {
    candles = aggregateToNHour(candles, aggregateHours);
  }

  return candles;
}

/** Fetch raw worker response — used by Settings debug tool */
export async function fetchRaw(sym, tf = '15m', range = '1d') {
  const url = `${getWorkerUrl()}?source=yf&sym=${encodeYF(sym.yf)}&type=candle&tf=${tf}&range=${range}`;
  try {
    const res  = await fetch(url, { cache: 'no-store' });
    const text = await res.text();
    let parsed = null;
    try { parsed = JSON.parse(text); } catch {}
    const parsedCandles = parsed ? parseCandles(parsed) : [];
    // Check if volume is present in the first few candles
    const hasVolume = parsedCandles.slice(0, 5).some((c) => c.volume > 0);
    return {
      url,
      status:    res.status,
      preview:   text.slice(0, 600),
      topKeys:   parsed ? Object.keys(parsed) : [],
      candles:   parsedCandles.length,
      hasVolume,
    };
  } catch (err) {
    return { url, error: err.message };
  }
}

/** Fetch historical daily candles for WFO */
export async function fetchHistory(sym, range = '2y') {
  return fetchCandles(sym, '1d', range);
}

/** POST to AI endpoint */
export async function fetchAI(prompt, apiKey) {
  const url = `${getWorkerUrl()}?source=ai`;
  const res  = await fetch(url, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ apiKey, prompt }),
  });
  if (!res.ok) throw new Error(`AI error ${res.status}`);
  const data = await res.json();
  return data.content || data.text || data.result || '';
}
