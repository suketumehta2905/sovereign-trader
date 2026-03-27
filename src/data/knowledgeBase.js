// ICT Knowledge Base — "The Sovereign Trader" book content

export const KNOWLEDGE_BASE = [
  {
    id: 'ch3',
    chapter: 3,
    title: 'Market Structure',
    icon: '📊',
    sections: [
      {
        title: 'Break of Structure (BOS)',
        content: `A Break of Structure occurs when price closes beyond a previous swing high (bullish BOS) or swing low (bearish BOS). It signals that smart money has shifted its intent.

**Bullish BOS:** Price closes above the previous significant swing high. This signals continuation of an uptrend or a shift from bearish to bullish.

**Bearish BOS:** Price closes below the previous significant swing low. This signals continuation of a downtrend or a shift from bullish to bearish.

*Rule:* Always identify the swing high/low on your HIGHER timeframe first (Daily or 4H), then look for BOS on your entry timeframe (15m or 5m).`,
      },
      {
        title: 'Change of Character (CHoCH)',
        content: `A Change of Character is the FIRST sign of potential reversal — price breaks the most recent internal structure high/low.

**Bullish CHoCH:** In a downtrend, price breaks above the most recent internal high. This is the first signal that buyers may be gaining control.

**Bearish CHoCH:** In an uptrend, price breaks below the most recent internal low.

*Key difference from BOS:* CHoCH is internal, BOS is external. CHoCH = early warning. BOS = confirmation.`,
      },
      {
        title: 'Strong vs Weak Highs/Lows',
        content: `**Strong high:** A high that was NOT broken — it held as resistance and price reversed. Liquidity pools above it (buy stops).

**Weak high:** A high that WAS broken to the upside. It may act as support on retest.

**Strong low:** A low that held and was NOT taken out. Liquidity pools below it (sell stops).

**Weak low:** A low that was swept/taken out.

*Use:* Trade toward strong highs/lows as liquidity targets. Expect bounces from recently broken weak highs/lows.`,
      },
      {
        title: 'Market Structure Shift (MSS)',
        content: `MSS = the moment market reverses character on your working timeframe.

**Steps to identify:**
1. Mark the swing highs and lows on 15m chart
2. Wait for a BOS that displaces price significantly (3+ large candles)
3. That displacement creates an FVG and breaks structure
4. This MSS is your go-ahead to look for entries in the new direction

*The Sovereign Trader uses MSS on 15m as primary entry trigger.*`,
      },
    ],
  },
  {
    id: 'ch4',
    chapter: 4,
    title: 'Liquidity',
    icon: '💧',
    sections: [
      {
        title: 'Buy Side Liquidity (BSL)',
        content: `BSL sits ABOVE price — pools of buy stop orders placed by retail traders above swing highs, equal highs, and resistance levels.

Smart money raids BSL to:
1. Fill large sell orders at premium prices
2. Trigger stop hunts before reversals
3. Create the "Judas Swing" (fake breakout)

**On the chart:** BSL levels appear as horizontal dashed lines ABOVE current price (orange in Sovereign Trader).`,
      },
      {
        title: 'Sell Side Liquidity (SSL)',
        content: `SSL sits BELOW price — pools of sell stop orders placed below swing lows, equal lows, and support levels.

Smart money raids SSL to:
1. Fill large buy orders at discount prices
2. Trigger stop hunts before bullish moves
3. Create inducement for retail to go short

**On the chart:** SSL levels appear as horizontal dashed lines BELOW current price (orange in Sovereign Trader).`,
      },
      {
        title: 'Equal Highs & Lows',
        content: `When price forms two or more highs at the same level → **Equal Highs** = BSL pool above.
When price forms two or more lows at the same level → **Equal Lows** = SSL pool below.

*These are HIGH-PROBABILITY liquidity targets.* ICT calls them "obvious" because retail places stops just above/below these visible levels.

**Trade setup:** Wait for price to sweep equal highs/lows, then look for reversal confirmation (displacement + FVG).`,
      },
      {
        title: 'Internal to External Liquidity Loop',
        content: `Price moves in a continuous loop between internal and external liquidity:

**External → Internal → External:**
1. Price seeks external BSL (swing high) — bearish raid
2. Reverses and seeks internal SSL (recent swing low)
3. Bounces and seeks next external BSL

Understanding which pool is being targeted is the key to knowing WHERE price is going NEXT.

*Sovereign Trader rule:* Always ask "What liquidity pool is price hunting?" before entering.`,
      },
    ],
  },
  {
    id: 'ch5',
    chapter: 5,
    title: 'Order Blocks',
    icon: '🧱',
    sections: [
      {
        title: 'Bullish Order Block',
        content: `A Bullish OB is the LAST BEARISH (red) candle before a significant bullish displacement (BOS upward).

**Identification:**
1. Find a strong bullish displacement (2+ large bull candles closing beyond swing high)
2. Go back to the last bearish candle before displacement began
3. That candle's body = the bullish OB zone

**Price reaction:** When price returns to this OB, expect strong buying pressure. Enter LONG when price enters the OB zone (bottom to top of candle body).

**Mean threshold (50%):** The midpoint of the OB. Price often reacts most aggressively here.`,
      },
      {
        title: 'Bearish Order Block',
        content: `A Bearish OB is the LAST BULLISH (green) candle before a significant bearish displacement (BOS downward).

**Identification:**
1. Find a strong bearish displacement (2+ large bear candles closing beyond swing low)
2. Go back to the last bullish candle before the displacement
3. That candle's body = the bearish OB zone

**Price reaction:** When price returns to this OB from below, expect strong selling. Enter SHORT when price enters the OB zone.

**Mean threshold:** The 50% level of the OB. Most ICT entries target this level.`,
      },
      {
        title: 'Valid vs Invalid Order Blocks',
        content: `**Valid OB criteria:**
- Preceded by a clear BOS/displacement
- Has not been fully traded through (mitigated)
- Located in a Premium zone (for bearish OB) or Discount zone (for bullish OB)
- Aligned with higher timeframe bias

**Invalid OB (avoid):**
- OB that has been completely traded through
- OB in opposite Premium/Discount zone
- OB with no displacement confirmation
- Too many OBs in the same area (confused structure)

*Sovereign Trader rule:* Only trade OBs that are fresh (first touch) and in the correct P/D zone.*`,
      },
    ],
  },
  {
    id: 'ch6',
    chapter: 6,
    title: 'Fair Value Gaps',
    icon: '⊡',
    sections: [
      {
        title: 'FVG Three-Candle Signature',
        content: `A Fair Value Gap (FVG) is a price imbalance created by a rapid 3-candle move:

**Bullish FVG:**
- Candle 1 (high): H1
- Candle 2 (displacement): body creates the gap
- Candle 3 (low): L3
- Gap = L3 > H1 (price jumped over — bullish gap)

**Bearish FVG:**
- Gap = H3 < L1 (price fell through — bearish gap)

*Sovereign Trader uses FVGs on 15m as primary entry zones for the first touch.*`,
      },
      {
        title: 'Consequent Encroachment (CE)',
        content: `The CE is the 50% midpoint of the Fair Value Gap.

**Why it matters:** The CE acts as a magnet for price. When price returns to fill a bullish FVG, it often stalls exactly at the CE before continuing up.

**Entry tactic:** Set limit orders at the CE of the nearest FVG in the direction of your bias.

**Full gap fill:** When price closes THROUGH the entire FVG, the gap is "filled" and loses its significance as support/resistance.`,
      },
      {
        title: 'FVG Rebalancing',
        content: `Price created an imbalance (gap) during displacement. Rebalancing means price returns to fill the gap.

**Partial fill (CE):** Price fills halfway, then continues in original direction. Most common.
**Full fill:** Price fills the entire gap. Weaker signal for continuation.
**Overshoot:** Price blows through the gap. Original displacement was a fake. Reassess bias.

*Sovereign Trader entry model: Enter at FVG CE on the FIRST return to the gap, with stop beyond the OB low.*`,
      },
    ],
  },
  {
    id: 'ch7',
    chapter: 7,
    title: 'Manipulation',
    icon: '🎭',
    sections: [
      {
        title: 'Stop Hunts & Judas Swing',
        content: `**Stop Hunt:** Price moves just enough to trigger retail stop losses before reversing sharply.

**Judas Swing:** A false move at the open of a killzone that "Judas-kisses" (betrays) retail traders.

*Example:* London Open. Price briefly pushes DOWN, triggers sell-stop orders (SSL sweep), then immediately reverses UPWARD for the actual session move.

**How to use:** Wait for the first 15-30 minutes of a killzone. If you see a liquidity sweep + displacement in opposite direction = Judas Swing. Trade the REAL direction.`,
      },
      {
        title: 'AMD Cycle (Accumulation, Manipulation, Distribution)',
        content: `ICT's core market cycle:

**A — Accumulation:** Smart money quietly builds positions. Price ranges, appears directionless. On daily chart, this is often a multi-week consolidation.

**M — Manipulation:** The fake-out. Price sweeps liquidity in the OPPOSITE direction of the real move. Retail traders get trapped. This is the Judas Swing on lower timeframes.

**D — Distribution:** The real move. Smart money distributes (unloads) their positions by moving price strongly. Retail follows too late.

*Sovereign Trader identifies the M phase (liquidity sweep) as the entry trigger.*`,
      },
      {
        title: 'Inducement',
        content: `Inducement is smart money's way of luring retail into bad trades.

**Example:**
1. Uptrend in progress
2. Price creates a small pullback low (inducement level)
3. Retail places buy stops above this pullback high
4. Smart money pushes price ABOVE the pullback high (inducement swept)
5. Then reverses sharply downward

**Rule:** Never buy just because price breaks above a recent swing high. Wait for confirmation that the move is NOT inducement. Look for: Is there bigger liquidity just beyond? Is price in a Premium zone?`,
      },
    ],
  },
  {
    id: 'ch8',
    chapter: 8,
    title: 'Time & Price — Killzones',
    icon: '⏰',
    sections: [
      {
        title: 'Killzone Windows (IST)',
        content: `ICT Killzones are high-probability windows when institutional orders flow:

| Session | UTC | IST |
|---|---|---|
| Asia Killzone | 00:00–02:00 | 05:30–07:30 |
| London Open KZ | 07:00–09:00 | 12:30–14:30 |
| NY Open KZ | 12:00–14:00 | 17:30–19:30 |
| Silver Bullet | 15:00–16:00 | 20:30–21:30 |

**Sovereign Trader trading schedule (IST):**
- Primary: London Open (12:30–14:30 IST)
- Secondary: NY Open (17:30–19:30 IST)
- Avoid: Outside killzones (low probability)`,
      },
      {
        title: 'Silver Bullet Window',
        content: `The Silver Bullet is a 1-hour window with very high probability setups:
- **3:00–4:00 PM New York time** = 20:30–21:30 IST

**Setup:**
1. Wait for London Close (11am NY / 16:30 IST)
2. Let Asia open (10pm NY / 03:30 IST)
3. At Silver Bullet window (3pm NY / 20:30 IST): look for an FVG that forms
4. Enter on the FIRST retest of that FVG
5. Target the liquidity pool above/below

*This is one of the most consistent setups in the ICT model.*`,
      },
      {
        title: 'Daily & Weekly Cycles',
        content: `**Daily Cycle:** ICT markets tend to show:
- Asian Range: Initial balance established
- London Run: Takes out Asian high or low (manipulation)
- NY Session: Actual daily move direction confirmed

**Weekly Cycle:**
- Monday: Range establishment, often a fake move
- Tuesday/Wednesday: Highest probability trend days
- Thursday: Continuation or reversal
- Friday: Profit-taking, reduce exposure

*Sovereign Trader rule: Highest win-rate trades are Tuesday AM London open setups.*`,
      },
    ],
  },
  {
    id: 'ch9',
    chapter: 9,
    title: 'Premium & Discount',
    icon: '⚖',
    sections: [
      {
        title: 'Equilibrium & Zones',
        content: `**Equilibrium (EQ):** The 50% level between the swing high and swing low. Neutral zone.

**Premium Zone:** Above equilibrium (above 50%). Price is expensive. Smart money SELLS here.
- Best zone for bearish entries and OB/FVG shorts

**Discount Zone:** Below equilibrium (below 50%). Price is cheap. Smart money BUYS here.
- Best zone for bullish entries and OB/FVG longs

*Sovereign Trader rule: Only take LONG setups in Discount zone. Only take SHORT setups in Premium zone.*`,
      },
      {
        title: 'OTE Zone (Optimal Trade Entry)',
        content: `The OTE Zone is the 61.8%–78.6% Fibonacci retracement level — the "sweet spot" for institutional entries.

**Bullish OTE setup:**
1. Identify swing low and swing high on 4H or Daily
2. Apply Fib from low to high
3. Wait for price to retrace to 61.8–78.6% (discount zone)
4. Look for bullish OB or FVG at that retracement
5. Enter LONG with SL below swing low

**Why 61.8–78.6%?** This is where smart money re-enters after distribution. Retail stops get hit at 61.8% swing low, clearing the way for the next impulse up.`,
      },
      {
        title: 'Fibonacci Levels in ICT',
        content: `Key Fibonacci levels used by ICT:

| Level | Meaning |
|---|---|
| 0% | Swing Low |
| 38.2% | Shallow retracement (weak) |
| 50% | Equilibrium |
| 61.8% | OTE entry zone begins |
| 70.5% | OTE midpoint |
| 78.6% | OTE entry zone ends |
| 100% | Swing High (external) |

**Setup confirmation:** Price should enter OTE AND show an OB or FVG forming in that zone before entering.`,
      },
    ],
  },
  {
    id: 'ch11',
    chapter: 11,
    title: 'Risk Management',
    icon: '🛡',
    sections: [
      {
        title: '1% Risk Rule',
        content: `Never risk more than 1% of your account per trade.

**For ₹10,00,000 account:**
- Max risk per trade = ₹10,000 (1%)
- Conservative: ₹5,000 (0.5%)

**Why 1%?** Even if you lose 10 trades in a row (extremely unlikely with ICT setups), you only lose 10% of your account. Recovery is easy. Risking 5-10% per trade can wipe accounts in 2-3 bad losses.

*Sovereign Trader follows strict 1% rule.*`,
      },
      {
        title: 'Position Sizing Formula',
        content: `**Formula:**
\`\`\`
Lot Size = Risk Amount (INR) / (SL Pips × Pip Value × USD/INR)
\`\`\`

**Example — XAUUSD:**
- Account: ₹10,00,000 | Risk: 1% = ₹10,000
- Entry: 3000.00 | SL: 2998.00 | SL = 20 pips
- Pip value: $10/lot | USD/INR: 83
- Lot Size = 10,000 / (20 × 10 × 83) = 10,000 / 16,600 = **0.60 lots**

Use the Calculator tab to do this automatically.`,
      },
      {
        title: 'R-Multiples',
        content: `R = 1 unit of risk. Your SL distance = 1R.

**Target structure:**
- TP1 = 1.5R (take partial profit here — 50% of position)
- TP2 = 3R (trail remaining to this target)
- Stop to BE after TP1 hit

**R-multiple tracking:** Log every trade as +1.5R, -1R, +3R etc. This normalises performance across different lot sizes.

*Sovereign Trader monthly target: +15R to +20R per month with 60%+ win rate.*`,
      },
    ],
  },
  {
    id: 'ch13',
    chapter: 13,
    title: 'Psychology',
    icon: '🧠',
    sections: [
      {
        title: 'FOMO & Chasing',
        content: `**FOMO (Fear Of Missing Out):** Entering a trade because you fear missing the move, not because the setup is valid.

**Signs of FOMO:**
- Entering after price has already moved 50%+ of the expected move
- Taking setups outside killzone windows
- Increasing lot size after a winning streak
- Entering at resistance instead of support

**Sovereign Trader antidote:** "If I miss this setup, there will be another identical one tomorrow. My job is to wait for A+ setups only."`,
      },
      {
        title: 'Revenge Trading',
        content: `**Revenge trading:** Taking a trade to "get back" money lost in a previous trade.

**This is the account killer.** It leads to:
- Breaking risk rules (overleveraging)
- Entering without setup confirmation
- Emotional decisions instead of technical

**Sovereign Trader protocol after a loss:**
1. Close the platform for 30 minutes
2. Review the losing trade: Was it a valid setup? Did you follow rules?
3. If you followed rules: accept it as a statistical loss. Move on.
4. If you broke rules: write it in your trade journal. Fix the behaviour.`,
      },
      {
        title: 'Discipline Principles',
        content: `**The 5 Sovereign Trader Disciplines:**

1. **Wait for killzones.** No trading outside the 3 windows.
2. **Confluence required.** Only trade when 3+ pillars align.
3. **Risk first.** Know your SL before your entry.
4. **Journal everything.** Every trade, every emotion.
5. **Process over outcome.** A disciplined bad-luck loss is better than an undisciplined lucky win.

*"The market rewards patience and punishes impulsiveness." — ICT*`,
      },
    ],
  },
  {
    id: 'ch16',
    chapter: 16,
    title: 'Multi-Timeframe Analysis',
    icon: '🔭',
    sections: [
      {
        title: 'Top-Down Framework',
        content: `ICT uses a strict top-down hierarchy:

**Daily (1D):** Macro bias. Is price seeking BSL or SSL? Where is the weekly range high/low?

**4-Hour (4H):** Intermediate structure. Find the key OBs and FVGs that price is drawn to. Confirm macro bias.

**15-Minute (15m):** Entry timeframe. Look for MSS, OB, FVG in the direction of Daily+4H bias.

**5-Minute (5m):** Precise entry. Refine entry point within the 15m setup. Look for 5m FVG to enter.

*The Scanner in Sovereign Trader runs on 15m candles as the primary analysis timeframe.*`,
      },
      {
        title: 'Confluence Across Timeframes',
        content: `True high-probability setups have alignment across ALL timeframes:

**Example (XAUUSD LONG setup):**
- Daily: Price in Discount zone, seeking BSL above
- 4H: Bullish OB at 61.8% Fib (OTE zone)
- 15m: MSS bullish, 15m FVG created
- 5m: 5m FVG at exact 4H OB level

**Score: 4/4 — A+ setup.**

**Never trade against higher timeframe bias.** A 15m bearish setup during a Daily bullish trend is a C-grade setup. Sovereign Trader only trades A and B grades.`,
      },
      {
        title: 'Timeframe Hierarchy for Each Symbol',
        content: `**Gold (XAUUSD):** Weekly → Daily → 4H → 1H → 15m → 5m
**Silver (XAGUSD):** Daily → 4H → 1H → 15m
**Crude Oil (USOIL):** Daily → 4H → 1H → 15m
**Natural Gas (NATGAS):** Daily → 4H → 15m

*Gold is the most sophisticated and requires the full hierarchy.
NATGAS moves faster and is more volatile — tighter stops needed.*

**Sovereign Trader recommended lot sizes (₹10L account, 1% risk):**
- XAUUSD: 0.3–0.6 lots
- XAGUSD: 0.2–0.5 lots
- USOIL: 0.5–1.0 lots
- NATGAS: 0.2–0.4 lots`,
      },
    ],
  },
];
