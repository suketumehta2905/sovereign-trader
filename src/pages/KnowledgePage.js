import React, { useState } from 'react';

// ── Abbreviations glossary ────────────────────────────────────────────────────
const GLOSSARY = [
  {
    category: 'ICT Concepts',
    color: '#e2b340',
    icon: '📐',
    terms: [
      { abbr: 'ICT',    full: 'Inner Circle Trader',                  desc: 'Trading methodology developed by Michael J. Huddleston. Focuses on institutional order flow, smart money concepts and price delivery.' },
      { abbr: 'SMC',    full: 'Smart Money Concepts',                  desc: 'A broader term for trading approaches that track institutional ("smart money") activity — includes ICT, order blocks, FVGs and liquidity.' },
      { abbr: 'OB',     full: 'Order Block',                           desc: 'The last opposing candle before a strong displacement move. Institutions leave unfilled orders here. Bullish OB = last bearish candle before a bullish leg. Bearish OB = last bullish candle before a bearish leg.' },
      { abbr: 'FVG',    full: 'Fair Value Gap',                        desc: 'A three-candle imbalance where candle 1\'s high is below candle 3\'s low (bullish FVG) or candle 1\'s low is above candle 3\'s high (bearish FVG). Price tends to return and fill these gaps.' },
      { abbr: 'IFVG',   full: 'Inverted Fair Value Gap',               desc: 'An FVG that has been fully mitigated (filled) and now acts as support/resistance in the opposite direction.' },
      { abbr: 'BOS',    full: 'Break of Structure',                    desc: 'Price closes beyond a prior swing high (bullish BOS) or swing low (bearish BOS), confirming a trend continuation or shift.' },
      { abbr: 'CHoCH',  full: 'Change of Character',                   desc: 'The first BOS in the opposite direction of the prevailing trend — early signal of a trend reversal.' },
      { abbr: 'MSB',    full: 'Market Structure Break',                desc: 'Same as BOS — used interchangeably. Confirmation that price has broken a key swing level.' },
      { abbr: 'P/D',    full: 'Premium / Discount',                    desc: 'Premium = upper 50% of the swing range (sell zone). Discount = lower 50% (buy zone). Measured from swing low to swing high using the 50% equilibrium as the midpoint.' },
      { abbr: 'EQ',     full: 'Equilibrium',                           desc: 'The 50% midpoint of a price range. ICT traders look to buy in discount (below EQ) and sell in premium (above EQ).' },
      { abbr: 'OTE',    full: 'Optimal Trade Entry',                   desc: 'The 61.8%–78.6% Fibonacci retracement zone within a swing — considered the highest-probability entry area in ICT methodology.' },
      { abbr: 'AMD',    full: 'Accumulation / Manipulation / Distribution', desc: 'The three-phase ICT market cycle. Accumulation = institutions quietly building positions. Manipulation = Judas swing to sweep liquidity. Distribution = institutions delivering price to targets.' },
      { abbr: 'BSL',    full: 'Buy-Side Liquidity',                    desc: 'Clusters of buy stop orders sitting above swing highs and equal highs. Institutions drive price up to sweep BSL before reversing lower.' },
      { abbr: 'SSL',    full: 'Sell-Side Liquidity',                   desc: 'Clusters of sell stop orders sitting below swing lows and equal lows. Institutions drive price down to sweep SSL before reversing higher.' },
      { abbr: 'LIQ',    full: 'Liquidity',                             desc: 'Generic term for stop orders accumulated at key levels (swing highs, swing lows, equal highs/lows). Institutions need liquidity to fill large orders.' },
      { abbr: 'IPDA',   full: 'Interbank Price Delivery Algorithm',    desc: 'ICT\'s concept of how price is algorithmically delivered from one liquidity level to the next, respecting premium/discount zones and FVGs.' },
      { abbr: 'PD Array', full: 'Premium / Discount Array',            desc: 'The hierarchy of ICT tools used to identify where price is likely to react: OBs > FVGs > Mitigation Blocks > Breaker Blocks > Rejection Blocks.' },
      { abbr: 'KZ',     full: 'Kill Zone',                             desc: 'High-probability trading sessions: Asia KZ (00:00–02:00 UTC), London KZ (07:00–09:00 UTC), NY Open KZ (12:00–14:00 UTC), Silver Bullet (15:00–16:00 UTC).' },
      { abbr: 'UTAD',   full: 'Upthrust After Distribution',           desc: 'A false breakout above a distribution range that sweeps buy-side liquidity before price collapses. Wyckoff distribution phase signal.' },
      { abbr: 'BUEC',   full: 'Back-Up to the Edge of the Creek',      desc: 'Wyckoff re-accumulation term. Price pulls back after a breakout to test the breakout level before continuing higher.' },
    ],
  },
  {
    category: 'Chart & Signal Terms',
    color: '#3b82f6',
    icon: '📊',
    terms: [
      { abbr: 'SL',     full: 'Stop Loss',                             desc: 'The price level where a losing trade is automatically closed to limit risk. Placed beyond the invalidation point of the setup (e.g. below demand OB for a long).' },
      { abbr: 'TP',     full: 'Take Profit',                           desc: 'The price target where a winning trade is closed. TP1 = first target (1.5× risk), TP2 = extended target (3× risk).' },
      { abbr: 'TP1',    full: 'Take Profit 1',                         desc: 'First partial profit target. Set at 1.5× the risk distance (entry to stop loss). Recommended to close 50–75% of position here.' },
      { abbr: 'TP2',    full: 'Take Profit 2',                         desc: 'Second extended profit target. Set at 3× the risk distance. Let remaining position run to this level.' },
      { abbr: 'RR',     full: 'Risk-to-Reward Ratio',                  desc: 'The ratio of potential profit to potential loss. TP1 = 1.5R, TP2 = 3R. ICT setups target a minimum of 1:2 RR.' },
      { abbr: 'OHLCV',  full: 'Open, High, Low, Close, Volume',        desc: 'The five data points that make up a candlestick bar. Open = first price, High = highest price, Low = lowest price, Close = last price, Volume = total contracts traded.' },
      { abbr: 'TF',     full: 'Timeframe',                             desc: 'The duration of each candle bar: 1m (1 minute), 5m, 15m, 1h (1 hour), 1D (Daily). Higher TFs show macro structure; lower TFs show entry precision.' },
      { abbr: 'HTF',    full: 'Higher Timeframe',                      desc: 'A longer-duration chart used for bias and structure. E.g. if trading 15m entries, the 1h or 4h is the HTF for directional context.' },
      { abbr: 'LTF',    full: 'Lower Timeframe',                       desc: 'A shorter-duration chart used for precise entry timing and confirmation (e.g. 1m or 5m for a 15m setup).' },
      { abbr: 'WFO',    full: 'Walk-Forward Optimisation',             desc: 'A backtesting methodology that splits historical data into in-sample (optimisation) and out-of-sample (verification) periods to prevent curve-fitting.' },
      { abbr: 'IS',     full: 'In-Sample',                             desc: 'The training portion of historical data used to optimise strategy parameters (70% of data in this app).' },
      { abbr: 'OOS',    full: 'Out-of-Sample',                         desc: 'The unseen test portion of data used to verify WFO results (30% of data). Profitable OOS = robust strategy.' },
      { abbr: 'WFE',    full: 'Walk-Forward Efficiency',               desc: 'OOS return ÷ IS return × 100. Above 50% = strategy is robust and not curve-fitted.' },
      { abbr: 'P&L',    full: 'Profit and Loss',                       desc: 'Net financial result of trades. Displayed in both USD (raw) and INR (₹) in the Paper Trading and Trade Log tabs.' },
      { abbr: 'ATR',    full: 'Average True Range',                    desc: 'A volatility measure calculated over the last 14 candles. Used in AMD phase detection to classify low/high volatility regimes.' },
    ],
  },
  {
    category: 'Scoring & Confluence',
    color: '#22c55e',
    icon: '🎯',
    terms: [
      { abbr: 'HIGH',   full: 'High Confidence Signal',                desc: 'Score ≥ 70/100. All anchors passed, minimal penalties, strong multi-pillar confluence. Highest-quality trade setup.' },
      { abbr: 'MEDIUM', full: 'Medium Confidence Signal',              desc: 'Score 50–69/100. Anchors passed, some penalties present. Trade with reduced position size.' },
      { abbr: 'LOW',    full: 'Low Confidence Signal',                 desc: 'Score < 50/100 or anchors failed. Not recommended for trading. Monitor only.' },
      { abbr: 'LONG',   full: 'Long / Buy Bias',                       desc: 'Bullish directional bias. ICT engine detected more bullish confluence than bearish. Expected price delivery is upward.' },
      { abbr: 'SHORT',  full: 'Short / Sell Bias',                     desc: 'Bearish directional bias. ICT engine detected more bearish confluence than bullish. Expected price delivery is downward.' },
      { abbr: 'NEUTRAL','full': 'Neutral / No Clear Bias',             desc: 'Bull and bear scores are too close to determine direction. No trade signal generated.' },
      { abbr: 'FRESH',  full: 'Fresh Zone',                            desc: 'An OB or FVG that has not yet been tested (price has not returned to it). Highest probability for a reaction.' },
      { abbr: 'TESTED', full: 'Tested Zone',                           desc: 'An OB or FVG that price has touched once. Still valid but with reduced probability of holding.' },
      { abbr: 'BROKEN', full: 'Broken Zone',                           desc: 'An OB or FVG that price has traded through. Zone is invalidated and shown in grey.' },
    ],
  },
  {
    category: 'Market Phases (AMD)',
    color: '#a855f7',
    icon: '🔄',
    terms: [
      { abbr: 'ACCUMULATION', full: 'Accumulation Phase',              desc: 'Institutions quietly building long positions in a sideways, low-volatility range. Characterised by equal highs and lows, compressed ATR, and price at discount. "The Quiet Harvest."' },
      { abbr: 'MANIPULATION', full: 'Manipulation Phase',              desc: 'The Judas Swing — a deliberate false move to sweep stop losses (SSL or BSL) before the real move. Followed by a sharp displacement in the true direction. "The Engineering of Consent."' },
      { abbr: 'DISTRIBUTION', full: 'Distribution Phase',              desc: 'Institutions quietly unloading positions at premium levels after markup. Watch for UTAD (false breakout above highs). Range-bound at highs with shrinking volume.' },
      { abbr: 'MARKUP',       full: 'Markup Phase',                    desc: 'Bullish expansion phase following accumulation. Strong displacement candles, higher highs and higher lows. Buy pullbacks to OBs and FVGs in discount.' },
      { abbr: 'MARKDOWN',     full: 'Markdown Phase',                  desc: 'Bearish expansion phase following distribution. Strong displacement down, lower highs and lower lows. Sell rallies to bearish OBs and FVGs in premium.' },
    ],
  },
  {
    category: 'Sessions & Times (IST)',
    color: '#f97316',
    icon: '🕐',
    terms: [
      { abbr: 'IST',    full: 'Indian Standard Time (UTC+5:30)',       desc: 'All times in this app are displayed in IST. This is the primary timezone for Indian traders.' },
      { abbr: 'Asia KZ',   full: 'Asia Kill Zone',                    desc: 'IST: 05:30–07:30. Low volatility session. Range forms that London will manipulate.' },
      { abbr: 'London KZ', full: 'London Kill Zone',                  desc: 'IST: 12:30–14:30. High volatility. Often the manipulation phase of the AMD cycle — sweeps Asia highs/lows.' },
      { abbr: 'NY KZ',     full: 'New York Kill Zone',                desc: 'IST: 17:30–19:30. Highest volatility. Often the true distribution/markup move of the day.' },
      { abbr: 'Silver Bullet', full: 'Silver Bullet Window',          desc: 'IST: 20:30–21:30. ICT-specific high-probability window. Look for FVG entries after a manipulation spike.' },
      { abbr: 'Dead Zone', full: 'Dead / Overlap Zone',               desc: 'IST: 00:30–05:30. Low institutional participation. Avoid trading during this period.' },
    ],
  },
  {
    category: 'Data & Technical',
    color: '#94a3b8',
    icon: '⚙️',
    terms: [
      { abbr: 'TD',     full: 'Twelve Data',                           desc: 'Primary candle data source. Provides real spot prices for XAU/USD and XAG/USD. Free plan: 800 API requests/day.' },
      { abbr: 'YF',     full: 'Yahoo Finance',                         desc: 'Fallback candle data source via Cloudflare Worker. Returns futures data (GC=F for gold, SI=F for silver) when Twelve Data is unavailable.' },
      { abbr: 'GC=F',   full: 'Gold Futures (CME/NYMEX)',              desc: 'CME gold futures ticker on Yahoo Finance. Typically $5–35 above spot XAU/USD due to futures premium (contango).' },
      { abbr: 'SI=F',   full: 'Silver Futures (CME/NYMEX)',            desc: 'CME silver futures ticker. Slightly above spot XAG/USD.' },
      { abbr: 'CL=F',   full: 'Crude Oil WTI Futures',                 desc: 'NYMEX WTI crude oil futures ticker. Used for USOIL price and candle data.' },
      { abbr: 'NG=F',   full: 'Natural Gas Futures',                   desc: 'NYMEX natural gas futures ticker. Used for NATGAS price and candle data.' },
      { abbr: 'XAUUSD', full: 'Gold / US Dollar (Spot)',               desc: 'The spot price of gold against the US dollar. 1 standard lot = 100 oz. Pip = $0.10 (10 pips per $1 move).' },
      { abbr: 'XAGUSD', full: 'Silver / US Dollar (Spot)',             desc: 'The spot price of silver against the US dollar. 1 standard lot = 5,000 oz.' },
      { abbr: 'USOIL',  full: 'US Crude Oil WTI (Spot)',               desc: 'West Texas Intermediate crude oil. Priced per barrel in USD.' },
      { abbr: 'NATGAS', full: 'Natural Gas (Spot)',                     desc: 'Henry Hub natural gas spot price. Priced per MMBtu (million British thermal units).' },
      { abbr: 'KV',     full: 'Key-Value Store (Cloudflare)',           desc: 'The Cloudflare Workers KV database used to sync your settings and data across browsers. Requires a sync key (auto-generated in Settings).' },
      { abbr: 'INR',    full: 'Indian Rupee (₹)',                       desc: 'Profit/loss and position sizing is converted to INR using a fixed USD/INR rate (configurable). 1 USD ≈ ₹83.' },
    ],
  },
];

// ── Single term row ───────────────────────────────────────────────────────────
function TermRow({ term }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      onClick={() => setOpen((o) => !o)}
      style={{
        padding: '11px 16px',
        borderBottom: '1px solid var(--s3)',
        cursor: 'pointer',
        background: open ? 'var(--s2)' : 'transparent',
        transition: 'background 0.15s',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 13, fontWeight: 800,
          color: 'var(--accent)', minWidth: 110, flexShrink: 0,
        }}>
          {term.abbr}
        </span>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)', flex: 1 }}>
          {term.full}
        </span>
        <span style={{
          fontSize: 11, color: 'var(--t3)',
          transform: open ? 'rotate(180deg)' : 'none',
          transition: 'transform 0.2s',
        }}>▾</span>
      </div>
      {open && (
        <p style={{
          marginTop: 8, fontSize: 12, color: 'var(--t2)',
          lineHeight: 1.7, paddingLeft: 122,
        }}>
          {term.desc}
        </p>
      )}
    </div>
  );
}

// ── Category card ─────────────────────────────────────────────────────────────
function CategoryCard({ cat }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: 16 }}>
      {/* Header */}
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 14,
          padding: '16px 20px', background: 'transparent', border: 'none',
          cursor: 'pointer', borderBottom: open ? '1px solid var(--s3)' : 'none',
        }}
      >
        <span style={{ fontSize: 20 }}>{cat.icon}</span>
        <span style={{ fontWeight: 800, fontSize: 15, color: 'var(--t1)', flex: 1, textAlign: 'left' }}>
          {cat.category}
        </span>
        <span style={{
          fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10,
          background: cat.color + '22', color: cat.color,
        }}>
          {cat.terms.length} terms
        </span>
        <span style={{
          fontSize: 12, color: 'var(--t3)',
          transform: open ? 'rotate(180deg)' : 'none',
          transition: 'transform 0.2s',
        }}>▾</span>
      </button>
      {/* Terms */}
      {open && (
        <div>
          {cat.terms.map((t) => <TermRow key={t.abbr} term={t} />)}
        </div>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function KnowledgePage() {
  const [search, setSearch] = useState('');

  const q = search.trim().toLowerCase();
  const filtered = q
    ? GLOSSARY.map((cat) => ({
        ...cat,
        terms: cat.terms.filter(
          (t) =>
            t.abbr.toLowerCase().includes(q) ||
            t.full.toLowerCase().includes(q) ||
            t.desc.toLowerCase().includes(q)
        ),
      })).filter((cat) => cat.terms.length > 0)
    : GLOSSARY;

  const totalTerms = GLOSSARY.reduce((s, c) => s + c.terms.length, 0);

  return (
    <div>
      {/* Header */}
      <div className="card" style={{ marginBottom: 20, padding: '20px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
          <span style={{ fontSize: 26 }}>📖</span>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--t1)' }}>
              Glossary of Abbreviations
            </div>
            <div style={{ fontSize: 12, color: 'var(--t2)', marginTop: 2 }}>
              {totalTerms} terms across {GLOSSARY.length} categories · Click any term to expand its definition
            </div>
          </div>
        </div>
        {/* Search */}
        <input
          type="text"
          placeholder="Search abbreviations… (e.g. OB, FVG, BOS, AMD)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            width: '100%', padding: '10px 14px', fontSize: 13,
            background: 'var(--s2)', border: '1px solid var(--s3)',
            borderRadius: 8, color: 'var(--t1)', outline: 'none',
            boxSizing: 'border-box',
          }}
        />
        {q && (
          <div style={{ marginTop: 8, fontSize: 12, color: 'var(--t3)' }}>
            {filtered.reduce((s, c) => s + c.terms.length, 0)} result(s) for "{search}"
          </div>
        )}
      </div>

      {/* Category cards */}
      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--t3)' }}>
          No abbreviations found for "{search}"
        </div>
      ) : (
        filtered.map((cat) => <CategoryCard key={cat.category} cat={cat} />)
      )}
    </div>
  );
}
