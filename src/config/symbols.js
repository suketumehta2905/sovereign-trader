// Symbol configuration for all 4 traded instruments
//
// yf        — Yahoo Finance / live price ticker
// yfCandle  — Fallback ticker for Cloudflare Worker candle data (futures, when
//             Twelve Data key is not configured). When TD key IS configured,
//             candles come from Twelve Data using the TD_SYMBOL map in dataFetchers.js.
// pipMultiplier: multiply price diff to get pips
// pipValuePerLot: USD value per pip per standard lot
// pipDigits: decimal places for pip display

export const SYMBOLS = [
  {
    id: 'XAUUSD',
    name: 'Gold',
    yf: 'XAUUSD=X',       // Spot price → Twelve Data: XAU/USD
    yfCandle: 'GC=F',      // Worker fallback: Gold Futures (when no TD key)
    color: '#e2b340',
    icon: '⬙',
    pipMultiplier: 10,
    pipDigits: 2,
    pipValuePerLot: 10,
    priceDigits: 2,
    description: 'Gold Spot',
  },
  {
    id: 'XAGUSD',
    name: 'Silver',
    yf: 'XAGUSD=X',        // Spot price → Twelve Data: XAG/USD
    yfCandle: 'SI=F',       // Worker fallback: Silver Futures (when no TD key)
    color: '#94a3b8',
    icon: '◈',
    pipMultiplier: 100,
    pipDigits: 3,
    pipValuePerLot: 50,
    priceDigits: 3,
    description: 'Silver Spot',
  },
  {
    id: 'USOIL',
    name: 'Crude',
    yf: 'CL=F',             // Futures → Twelve Data: WTI/USD
    color: '#f97316',
    icon: '◉',
    pipMultiplier: 100,
    pipDigits: 2,
    pipValuePerLot: 10,
    priceDigits: 2,
    description: 'Crude Oil WTI',
  },
  {
    id: 'NATGAS',
    name: 'NatGas',
    yf: 'NG=F',             // Futures → Twelve Data: NGAS/USD
    color: '#22c55e',
    icon: '◆',
    pipMultiplier: 1000,
    pipDigits: 3,
    pipValuePerLot: 10,
    priceDigits: 3,
    description: 'Natural Gas',
  },
];

// Helper: get symbol config by id
export const getSymbol = (id) => SYMBOLS.find((s) => s.id === id) || SYMBOLS[0];
