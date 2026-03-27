// App-wide constants

export const DEFAULT_WORKER_URL = 'https://ict-data-proxy.suketu29.workers.dev';

// Refresh intervals (ms)
export const PRICE_REFRESH_MS    = 2000;   // Live price refresh
export const ANALYSIS_REFRESH_MS = 30000;  // ICT analysis refresh
export const SIGNAL_SCAN_MS      = 60000;  // Signal scanner interval (1 minute)

// USD to INR conversion rate
export const USD_INR = 83;

// Paper trading starting capital (INR)
export const STARTING_CAPITAL_INR = 1000000; // ₹10,00,000

// ICT Score thresholds
export const SCORE_HIGH   = 60;  // was 70 — relaxed to generate more HIGH signals
export const SCORE_MEDIUM = 40;  // was 50
export const SCORE_SIGNAL = 25;  // was 45 — minimum score to auto-save a signal

// WFO defaults
export const WFO_IS_RATIO  = 0.70; // 70% in-sample
export const WFO_OOS_RATIO = 0.30; // 30% out-of-sample
export const WFO_MIN_WFE   = 50;   // Walk Forward Efficiency minimum %

// Timeframe options
// Note: Yahoo Finance does not have a 4h interval — we fetch 1h and aggregate client-side.
// Yahoo Finance interval limits: 1m=7d, 5m/15m=60d, 1h=730d, 1d=unlimited
export const TIMEFRAMES = [
  { label: '1m',  value: '1m',  range: '3d',   aggregate: null },
  { label: '5m',  value: '5m',  range: '30d',  aggregate: null },
  { label: '15m', value: '15m', range: '60d',  aggregate: null },
  { label: '1h',  value: '1h',  range: '180d', aggregate: null },
  { label: '1D',  value: '1d',  range: '5y',   aggregate: null },
];

// Session windows in UTC hours
export const SESSIONS = {
  ASIA:    { start: 23, end: 8,  name: 'Asia',    color: '#a855f7' },
  LONDON:  { start: 7,  end: 16, name: 'London',  color: '#3b82f6' },
  NEW_YORK:{ start: 12, end: 21, name: 'New York', color: '#22c55e' },
};

// Killzones in UTC hours
export const KILLZONES = [
  { name: 'Asia KZ',       start: 0,  end: 2,  color: '#a855f7' },
  { name: 'London Open',   start: 7,  end: 9,  color: '#3b82f6' },
  { name: 'NY Open',       start: 12, end: 14, color: '#22c55e' },
  { name: 'Silver Bullet', start: 15, end: 16, color: '#e2b340' },
];

// IST offset = UTC+5:30
export const IST_OFFSET_HOURS = 5.5;

// LS keys
export const LS_KEYS = {
  SIGNALS:      'st_signals',
  PAPER_TRADES: 'st_paper_trades',
  PAPER_BALANCE:'st_paper_balance',
  TRADE_LOG:    'st_trade_log',
  SETTINGS:     'st_settings',
  THEME:        'st_theme',
};
