# ICT Sovereign Trader v5.0 — Architecture Plan

## Overview
Professional-grade ICT/SMC trading signal generator for Indian traders.
Symbols: XAUUSD (Gold), XAGUSD (Silver), USOIL (Crude Oil), NATGAS (Natural Gas)

---

## 1. Project Structure

```
ict-agent/
├── public/
│   └── index.html                  # CRA entry HTML with meta tags, font preloads
│
├── src/
│   ├── App.js                      # Root shell: tab routing, global state, live price loop
│   ├── index.js                    # ReactDOM.render entry point
│   ├── index.css                   # Resets, font imports, global base styles
│   │
│   ├── config/
│   │   ├── symbols.js              # SYMBOLS array: id, name, yf ticker, pip config, color
│   │   ├── constants.js            # WORKER_URL default, intervals, thresholds, USD_INR
│   │   └── theme.js                # applyTheme() — toggles data-theme attr on <html>
│   │
│   ├── utils/
│   │   ├── formatting.js           # fmt(price, digits), fmtINR(n), fmtPct(n), fmtPips(n)
│   │   ├── pipCalculations.js      # calcPips(sym, p1, p2), pipsToINR(sym, pips, lots)
│   │   ├── sessionDetection.js     # getSession() → {name, active}, getKillzone(), isKillzone()
│   │   ├── localStorage.js         # lsGet(key, fallback), lsSet(key, val), lsClear()
│   │   ├── notifications.js        # requestNotifPerm(), sendDesktopNotif(), openWhatsApp()
│   │   └── dataFetchers.js         # fetchPrice(sym), fetchCandles(sym, tf, range), fetchHistory()
│   │
│   ├── engine/
│   │   ├── ictAnalysis.js          # runICTAnalysis(candles, sym) → {score, bias, confidence,
│   │   │                           #   entry, sl, tp1, tp2, orderBlocks, fvgs, bsl, ssl, equil}
│   │   ├── signalDetection.js      # runSignalScan(symbols) → signal[], autoScanLoop()
│   │   ├── orderBlockDetector.js   # detectOrderBlocks(candles) → OB[]
│   │   ├── fvgDetector.js          # detectFVGs(candles) → FVG[]
│   │   ├── liquidityDetector.js    # detectLiquidity(candles) → {bsl[], ssl[]}
│   │   ├── walkForward.js          # runWFO(candles, config) → {runs[], equity[], summary}
│   │   └── tradeSimulator.js       # simulateTrades(candles, signals) → {trades[], stats}
│   │
│   ├── components/
│   │   ├── Header.js               # Logo + price strip (4 symbols) + session badge + theme toggle
│   │   ├── Navigation.js           # 8-tab horizontal nav
│   │   ├── Chart.js                # TradingView LW Charts v4.1 via script-tag injection
│   │   │                           #   Props: symbol, candles, tf, annotations, toggles
│   │   ├── ScannerCard.js          # Symbol card: price, %, confluence bar, bias tag
│   │   ├── SignalCard.js           # Signal display: confidence badge, entry/SL/TP/score
│   │   ├── StatBox.js              # Centered large value + small label (reusable)
│   │   ├── DataTable.js            # Sortable table with alternating rows
│   │   └── Tag.js                  # Colored badge/tag (bullish/bearish/neutral/confidence)
│   │
│   ├── pages/
│   │   ├── ScannerPage.js          # Scanner grid (4 cards) + Chart + signal summary below
│   │   ├── SignalsPage.js          # Auto signals list + manual signal form + history table
│   │   ├── PaperTradingPage.js     # ₹10L paper trading: open/close positions, P&L dashboard
│   │   ├── WalkForwardPage.js      # WFO engine UI: config → run → results table + equity curve
│   │   ├── CalculatorPage.js       # Real-time position calculator (no submit needed)
│   │   ├── TradeLogPage.js         # Trade journal: add form + running totals + history
│   │   ├── KnowledgePage.js        # ICT knowledge base accordion (10 chapters)
│   │   └── SettingsPage.js         # Worker URL, API keys, WhatsApp, theme, clear data
│   │
│   ├── data/
│   │   └── knowledgeBase.js        # ICT content: chapters, concepts, examples
│   │
│   └── styles/
│       └── theme.css               # Full CSS variable system (dark/light), component tokens
│
├── package.json
└── README.md
```

---

## 2. Technology Stack

| Concern | Choice | Reason |
|---|---|---|
| Framework | React 18 (CRA) | Already set up in repo |
| Charts | TradingView Lightweight Charts v4.1 | Best for financial data; loaded via `<script>` tag injection — NOT ESM import |
| Styling | CSS Variables + pure CSS | Zero deps, fast, supports dark/light toggle |
| State | React useState/useEffect + localStorage | No Redux needed at this scale |
| Data | Cloudflare Worker v5 proxy | Already deployed, handles Yahoo Finance |
| Fonts | Satoshi + JetBrains Mono | Premium look; loaded via @font-face or CDN |

**Critical chart loading rule:**
```js
// CORRECT — script tag injection
const script = document.createElement('script');
script.src = 'https://unpkg.com/lightweight-charts@4.1.0/dist/lightweight-charts.standalone.production.js';
document.head.appendChild(script);

// WRONG — breaks on Vercel
import('https://unpkg.com/lightweight-charts@4.1.0/...') // DO NOT USE
```

---

## 3. Data Flow

```
Yahoo Finance
     │
     ▼
Cloudflare Worker v5
(https://ict-data-proxy.suketu29.workers.dev)
     │
     ├── GET ?source=yf&sym=GC%3DF              → Live price (XAUUSD)
     ├── GET ?source=yf&sym=SI%3DF              → Live price (XAGUSD)
     ├── GET ?source=yf&sym=CL%3DF              → Live price (USOIL)
     ├── GET ?source=yf&sym=NG%3DF              → Live price (NATGAS)
     ├── GET ?source=yf&sym=GC%3DF&type=candle&tf=15m&range=5d  → Candles
     ├── GET ?source=yf&sym=GC%3DF&type=candle&tf=1d&range=2y   → History (WFO)
     └── POST ?source=ai  { body: {apiKey, prompt} }            → Claude AI
          │
          ▼
     React App
     ├── App.js: price refresh every 2s (all 4 symbols)
     ├── ICT Engine: candle analysis every 30s (all 4 symbols)
     ├── Signal Scanner: auto-generate signals when score > 40
     └── WFO Engine: on-demand, downloads 2y history
```

---

## 4. Symbol Configuration

```js
const SYMBOLS = [
  { id: "XAUUSD", name: "Gold",   yf: "GC=F", color: "#e2b340", icon: "⬙",
    pipMultiplier: 10,   pipDigits: 2, pipValuePerLot: 10 },
  { id: "XAGUSD", name: "Silver", yf: "SI=F", color: "#94a3b8", icon: "◈",
    pipMultiplier: 100,  pipDigits: 3, pipValuePerLot: 50 },
  { id: "USOIL",  name: "Crude",  yf: "CL=F", color: "#f97316", icon: "◉",
    pipMultiplier: 100,  pipDigits: 2, pipValuePerLot: 10 },
  { id: "NATGAS", name: "NatGas", yf: "NG=F", color: "#22c55e", icon: "◆",
    pipMultiplier: 1000, pipDigits: 3, pipValuePerLot: 10 },
];
```

**Pip calculation:**
- XAUUSD: `pips = |priceDiff| * 10`   (3000.50 → 3001.50 = 10 pips)
- XAGUSD: `pips = |priceDiff| * 100`  (30.500 → 30.600 = 10 pips)
- USOIL:  `pips = |priceDiff| * 100`  (69.50 → 69.60 = 10 pips)
- NATGAS: `pips = |priceDiff| * 1000` (4.500 → 4.510 = 10 pips)
- INR:    `pips * pipValuePerLot * lotSize * 83`

---

## 5. ICT Analysis Engine (8 Pillars)

| Pillar | Max Pts | Detection |
|---|---|---|
| Market Structure (BOS) | 12 | Price closes beyond recent swing H/L |
| Order Blocks | 10 | Last opposing candle before displacement |
| Fair Value Gaps | 10 | Three-candle gap (H[i-2] < L[i]) |
| Liquidity Sweeps | 11 | Equal H/L swept then reversed |
| Premium/Discount | 7 | Price position vs range equilibrium |
| Session/Killzone | 6 | Active killzone (IST-adjusted) |
| OTE Zone | 9 | Price in 61.8–78.6% Fib retracement |
| Displacement | 8 | 2+ large-body candles in one direction |
| **Total** | **73** | |

**Thresholds:**
- Score >= 70 → HIGH confidence
- Score 45–69 → MEDIUM confidence
- Score < 45 → LOW confidence
- Score > 40 → Signal generated

**Signal parameters:**
- Entry: Current close
- SL: Beyond swing H/L ± 3% of range
- TP1: Entry ± (1.5 × risk)
- TP2: Entry ± (3.0 × risk)

---

## 6. Walk-Forward Optimization (Pardo Method)

```
Full Historical Data (2y daily candles)
├── Window 1: [0%–70%] In-Sample → optimize → params_1
│              [70%–100%] Out-of-Sample → test params_1 → OOS_1
├── Window 2: [14%–84%] In-Sample → optimize → params_2
│              [84%–100%] Out-of-Sample → test params_2 → OOS_2
└── ... N windows
     │
     ▼
Compile all OOS results → Final Report
Robustness: Profitable + WFE >= 50% + MaxDD < 40%
```

---

## 7. UI Design System

**Color tokens (CSS variables):**
```css
/* Dark mode (default) */
--s0: #070b0f;    /* app background */
--s1: #0e1520;    /* card background */
--s2: #151d2b;    /* input background */
--s3: #1e2a3a;    /* borders */
--s4: #253447;    /* hover states */
--t1: #e8edf5;    /* primary text */
--t2: #8899aa;    /* secondary text */
--t3: #4a5a6a;    /* muted text */
--accent: #e2b340;   /* gold */
--bull: #22c55e;     /* green */
--bear: #ef4444;     /* red */
--info: #3b82f6;     /* blue */
```

**Typography:**
- Display: Satoshi (fontshare.com)
- Data: JetBrains Mono (Google Fonts)
- Base: 15px
- Card titles: 17px bold
- Prices: 26px JetBrains Mono bold
- Labels: 12px uppercase 0.5px tracking

---

## 8. Pages Summary

| # | Tab | Key Features |
|---|---|---|
| 1 | Scanner | 4 cards grid, chart with OB/FVG/LIQ/PD toggles, signal summary |
| 2 | Signals | Auto signals + manual form + history table + WhatsApp alert |
| 3 | Paper Trading | ₹10L capital, open positions, auto SL/TP close, P&L dashboard |
| 4 | Walk-Forward | WFO config, run engine, results table, equity curve |
| 5 | Calculator | Real-time position sizing: pips + ₹ risk/reward |
| 6 | Trade Log | Journal: add trades, totals, win/loss count, localStorage |
| 7 | Knowledge | ICT book accordion (10 chapters from Sovereign Trader) |
| 8 | Settings | Worker URL, API keys, WhatsApp, theme, clear data |

---

## 9. Build Order

1. `public/index.html` — meta tags, font preloads
2. `src/styles/theme.css` — full CSS variable system
3. `src/index.css` + `src/index.js` — entry
4. `src/config/` — symbols, constants, theme
5. `src/utils/` — all utility functions
6. `src/engine/` — ICT analysis + detectors + WFO
7. `src/components/` — Header, Nav, Chart, ScannerCard, SignalCard, StatBox, DataTable, Tag
8. `src/data/knowledgeBase.js` — ICT content
9. `src/pages/` — all 8 pages
10. `src/App.js` — wire everything together
11. Verify: imports, chart loading, pip calculations, localStorage

---

## 10. Key Risk Mitigations

| Risk | Mitigation |
|---|---|
| Chart ESM import breaks on Vercel | Script-tag injection only, never `import()` |
| All symbols showing same price | Each fetch passes unique `sym.yf` ticker |
| Font too small | 15px base minimum enforced in theme.css |
| Fake WFO results | Real candle download → IS/OOS split → forward simulation |
| WhatsApp not opening | `window.open(wa.me?text=...)` with encoded message |
| Single-file collapse | 30+ files, max ~200 lines each |

---

*Awaiting approval to proceed to Phase 2 (build).*
