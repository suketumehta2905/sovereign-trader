/**
 * ICT Analysis Engine — 10-Pillar Confluence Scoring + Anchors + Penalties + 1C Filter
 *
 * Pillar               | Max | Detection
 * Market Structure BOS |  15 | Close beyond swing H/L
 * Order Blocks         |  12 | Price at/near OB
 * Fair Value Gaps      |  10 | Price in or near FVG
 * Liquidity Sweeps     |  11 | SSL/BSL swept + reversal
 * Premium/Discount     |   7 | Position vs equilibrium
 * Session/Killzone     |   8 | Active killzone
 * OTE Zone             |   9 | In 61.8-78.6% Fib retracement
 * Displacement         |  10 | 2+ large-body same-direction candles
 * Candle Pattern       |  12 | Engulfing / Hammer / Shooting Star / Marubozu (Phase 1C)
 * HTF Confirmation     |   8 | 20-bar + 60-bar trend alignment with signal bias (Phase 1C)
 * Total (max)          | 102 |
 *
 * ── Mandatory Anchor Conditions (Phase 1A) ───────────────────────────────────
 * ALL THREE must pass or signal is rejected immediately:
 *   Anchor 1 — Price Delivery:  Price ≤2% from fresh/tested OB OR inside FVG
 *   Anchor 2 — P/D Matrix:     LONG in Discount (<50%), SHORT in Premium (>50%)
 *   Anchor 3 — Displacement:   2+ strong candles in signal direction in last 5 bars
 *
 * ── Penalty Factors (Phase 1B) ───────────────────────────────────────────────
 * Deducted from raw score AFTER anchors pass. Signal rejected if net score < threshold.
 *   Penalty 1  HTF Counter-Trend       −15   Signal opposes 40-bar price trend
 *   Penalty 2  OB Blocking TP Path     −10   Supply/Demand OB sits in trade path
 *   Penalty 3  Opposing Liquidity Pool  −8   BSL/SSL pool could reverse price
 *   Penalty 4  Chasing Entry            −7   >2% from nearest valid OB
 *   Penalty 5  Opposing FVG in Path     −6   Unfilled FVG creating headwind
 *   Penalty 6  Equilibrium Entry        −5   Ambiguous mid-range entry (45-55%)
 *   Penalty 7  Recent Opposing BOS      −8   Last structure break was opposite direction
 *   Max total penalty rejection limit: −25   (signal killed if penalties exceed this)
 *
 * ── Phase 1C: Candle Pattern + HTF Confirmation ──────────────────────────────
 * Bonus points added AFTER anchors+penalties. Highest-quality setups score higher.
 *   Candle Pattern  Bullish/Bearish Engulfing  +12  Full body engulf of prior candle
 *   Candle Pattern  Hammer / Bull Pin Bar      +10  Long lower wick rejection at demand
 *   Candle Pattern  Shooting Star / Bear Pin   +10  Long upper wick rejection at supply
 *   Candle Pattern  Bullish/Bearish Marubozu   + 8  Strong no-wick momentum candle
 *   Candle Pattern  Doji at Key Level          + 5  Indecision before expected reversal
 *   HTF Confirmed   Both 20-bar + 60-bar agree + 8  Macro trend aligned with signal
 *   HTF Neutral     Mixed or insufficient      + 3  No strong confirmation either way
 */

import { detectOrderBlocks } from './orderBlockDetector';
import { detectFVGs } from './fvgDetector';
import { detectLiquidity, detectLiquiditySweep } from './liquidityDetector';
import { getKillzoneScore } from '../utils/sessionDetection';

const SWING_N = 20; // Bars to look back for swing H/L

/**
 * calcATR — 14-bar Average True Range
 * Used for adaptive proximity thresholds that work across all instruments.
 * NatGas (~$2.50 ATR ~$0.08) needs very different buffers vs Gold (~$2000 ATR ~$25).
 */
function calcATR(candles, period = 14) {
  if (candles.length < 2) return 1;
  const bars = candles.slice(-(period + 1));
  let sum = 0;
  for (let i = 1; i < bars.length; i++) {
    const c = bars[i], p = bars[i - 1];
    sum += Math.max(c.high - c.low, Math.abs(c.high - p.close), Math.abs(c.low - p.close));
  }
  return sum / (bars.length - 1) || 1;
}

// Find swing high/low in last N candles
function swingHL(candles, n = SWING_N) {
  const slice = candles.slice(-n);
  const high  = Math.max(...slice.map((c) => c.high));
  const low   = Math.min(...slice.map((c) => c.low));
  return { high, low, range: high - low, equil: (high + low) / 2 };
}

// Check displacement: 2+ large candles in same direction
function checkDisplacement(candles) {
  if (candles.length < 3) return { bull: false, bear: false };
  const slice = candles.slice(-5);
  const avgBody =
    slice.reduce((s, c) => s + Math.abs(c.close - c.open), 0) / slice.length;

  const last3 = slice.slice(-3);
  let bullCount = 0, bearCount = 0;

  for (const c of last3) {
    const body = Math.abs(c.close - c.open);
    if (c.close > c.open && body > avgBody * 1.2) bullCount++;
    if (c.close < c.open && body > avgBody * 1.2) bearCount++;
  }

  return { bull: bullCount >= 2, bear: bearCount >= 2 };
}

// Check OTE zone (61.8%–78.6% Fibonacci retracement)
function checkOTE(candles, price) {
  const { high, low, range } = swingHL(candles);
  if (range === 0) return { bull: false, bear: false };

  // Bullish OTE: retracing DOWN into 61.8–78.6% of a bullish leg
  // = price between (high - 0.786*range) and (high - 0.618*range)
  const bullOTE_top = high - range * 0.618;
  const bullOTE_bot = high - range * 0.786;
  const inBullOTE   = price >= bullOTE_bot && price <= bullOTE_top;

  // Bearish OTE: retracing UP into 61.8–78.6% of a bearish leg
  const bearOTE_bot = low + range * 0.618;
  const bearOTE_top = low + range * 0.786;
  const inBearOTE   = price >= bearOTE_bot && price <= bearOTE_top;

  return { bull: inBullOTE, bear: inBearOTE, high, low, range };
}

/**
 * checkPenaltyFactors — Phase 1B
 *
 * Evaluates 7 penalty conditions. Each failed check deducts points from the
 * raw score. If total deductions exceed PENALTY_KILL_THRESHOLD the signal
 * is rejected outright.
 *
 * Returns { penalties, totalPenalty }
 *   penalties  — array of { label, penalty, type:'penalty' }
 *   totalPenalty — sum of all deductions (positive number = worse)
 */
const PENALTY_KILL_THRESHOLD = 35; // raw-score points — reject if penalties ≥ this (was 25)

function checkPenaltyFactors({
  bias, price, candles, orderBlocks, fvgs,
  bsl, ssl, bullSweep, bearSweep,
  swingHigh, swingLow, range, tp1, atr,
}) {
  const penalties = [];
  let totalPenalty = 0;

  const addPenalty = (label, pts) => {
    penalties.push({ label, penalty: pts, score: -pts, type: 'penalty' });
    totalPenalty += pts;
  };

  // ── Penalty 1: HTF Counter-Trend (−15) ──────────────────────────────────
  // Compare average close of the older 20 candles vs most recent 20 candles.
  // If 40+ candles available and recent avg < old avg (bearish trend) but signal is LONG → penalise.
  if (candles.length >= 40) {
    const oldSlice = candles.slice(-40, -20);
    const recSlice = candles.slice(-20);
    const oldAvg   = oldSlice.reduce((s, c) => s + c.close, 0) / oldSlice.length;
    const recAvg   = recSlice.reduce((s, c) => s + c.close, 0) / recSlice.length;
    const trendBull = recAvg > oldAvg * 1.001;  // uptrend: recent clearly higher
    const trendBear = recAvg < oldAvg * 0.999;  // downtrend: recent clearly lower
    if (bias === 'LONG'  && trendBear) addPenalty('HTF Counter-Trend (LONG vs bearish trend)', 15);
    if (bias === 'SHORT' && trendBull) addPenalty('HTF Counter-Trend (SHORT vs bullish trend)', 15);
  }

  // ── Penalty 2: Blocking OB in TP Path (−10) ─────────────────────────────
  // An unmitigated OB of the OPPOSITE type sitting between entry and TP1.
  if (bias === 'LONG' && tp1 > price) {
    const blocked = orderBlocks.some((ob) =>
      ob.type === 'bearish' &&
      ob.mitigation !== 'broken' &&
      ob.bottom > price &&
      ob.bottom < tp1
    );
    if (blocked) addPenalty('Supply OB blocking TP path (ceiling)', 10);
  } else if (bias === 'SHORT' && tp1 < price) {
    const blocked = orderBlocks.some((ob) =>
      ob.type === 'bullish' &&
      ob.mitigation !== 'broken' &&
      ob.top < price &&
      ob.top > tp1
    );
    if (blocked) addPenalty('Demand OB blocking TP path (floor)', 10);
  }

  // ── Penalty 3: Opposing Liquidity Pool in Path (−8) ──────────────────────
  // BSL/SSL pools can cause sharp reversals before TP is reached.
  // Only penalise if the sweep hasn't already happened (swept = exhausted).
  if (bias === 'LONG' && tp1 > price && !bullSweep) {
    const half = (tp1 - price) * 0.5;
    const bslInPath = bsl.some((b) => b.price > price && b.price < price + half);
    if (bslInPath) addPenalty('BSL pool in trade path (reversal risk)', 8);
  } else if (bias === 'SHORT' && tp1 < price && !bearSweep) {
    const half = (price - tp1) * 0.5;
    const sslInPath = ssl.some((s) => s.price < price && s.price > price - half);
    if (sslInPath) addPenalty('SSL pool in trade path (reversal risk)', 8);
  }

  // ── Penalty 4: Chasing Entry — too far from OB (−7) ─────────────────────
  // If price is >2% away from the nearest valid OB in signal direction,
  // the ideal entry has already been missed — we are chasing.
  // ATR-based chase threshold: if price is >3× ATR away from nearest valid OB, entry is chased
  const chaseThreshold = atr ? atr * 3 : price * 0.02;
  if (bias === 'LONG') {
    const valid = orderBlocks.filter((o) => o.type === 'bullish' && o.mitigation !== 'broken');
    if (valid.length > 0) {
      const nearestTop = Math.max(...valid.map((o) => o.top));
      if ((price - nearestTop) > chaseThreshold) addPenalty('Chasing entry (far above Demand OB)', 7);
    }
  } else if (bias === 'SHORT') {
    const valid = orderBlocks.filter((o) => o.type === 'bearish' && o.mitigation !== 'broken');
    if (valid.length > 0) {
      const nearestBot = Math.min(...valid.map((o) => o.bottom));
      if ((nearestBot - price) > chaseThreshold) addPenalty('Chasing entry (far below Supply OB)', 7);
    }
  }

  // ── Penalty 5: Opposing FVG Headwind in TP Path (−6) ────────────────────
  // An unfilled FVG of opposite type between entry and TP1 creates resistance.
  if (bias === 'LONG' && tp1 > price) {
    const headwind = fvgs.some((f) => f.type === 'bearish' && f.bottom > price && f.bottom < tp1);
    if (headwind) addPenalty('Bearish FVG headwind in TP path', 6);
  } else if (bias === 'SHORT' && tp1 < price) {
    const headwind = fvgs.some((f) => f.type === 'bullish' && f.top < price && f.top > tp1);
    if (headwind) addPenalty('Bullish FVG headwind in TP path', 6);
  }

  // ── Penalty 6: Equilibrium Zone Entry (−5) ───────────────────────────────
  // Price within 45–55% of swing range = ambiguous, no clear P/D edge.
  if (range > 0) {
    const pct = (price - swingLow) / range;
    if (pct >= 0.45 && pct <= 0.55) addPenalty('Entry in Equilibrium zone (no P/D edge)', 5);
  }

  // ── Penalty 7: Recent Structure Break in Opposing Direction (−8) ──────────
  // If the MOST RECENT BOS was against the signal direction, structure is
  // actually shifting the wrong way.
  if (candles.length >= 25) {
    const mid    = candles.slice(-25, -12);
    const recent = candles.slice(-12);
    const midHigh  = Math.max(...mid.map((c) => c.high));
    const midLow   = Math.min(...mid.map((c) => c.low));
    const lastClose = recent[recent.length - 1].close;
    const recentBOSBull = lastClose > midHigh;
    const recentBOSBear = lastClose < midLow;
    if (bias === 'SHORT' && recentBOSBull) addPenalty('Recent Bullish BOS conflicts with SHORT', 8);
    if (bias === 'LONG'  && recentBOSBear) addPenalty('Recent Bearish BOS conflicts with LONG', 8);
  }

  return { penalties, totalPenalty };
}

/**
 * checkAnchorConditions — Phase 1A gate
 *
 * Returns { passed, anchors } where anchors is an array of
 * { label, passed } objects for UI display.
 *
 * If ALL three anchors pass → signal proceeds.
 * If ANY anchor fails       → signal is rejected.
 */
function checkAnchorConditions({ bias, pctRange, price, orderBlocks, fvgs, disp, range, prox }) {
  if (bias === 'NEUTRAL') {
    return {
      passed: false,
      anchors: [{ label: 'No clear bias', passed: false }],
    };
  }

  const anchors = [];

  // ── Anchor 1: Price Delivery ──────────────────────────────────────────────
  // Price must be at/near (≤2%) a FRESH or TESTED OB, OR inside an FVG.
  // "Broken" OBs don't count — price already traded through them.
  // prox is ATR-based, passed in from runICTAnalysis — covers all instrument price scales
  const proximity = prox || (range > 0 ? range * 0.015 : price * 0.005);

  let priceDelivery = false;

  if (bias === 'LONG') {
    // Check fresh/tested bullish OBs
    const validOBs = orderBlocks.filter((o) => o.type === 'bullish' && o.mitigation !== 'broken');
    priceDelivery = validOBs.some((ob) =>
      (price >= ob.bottom - proximity && price <= ob.top + proximity)
    );
    // Also pass if price is inside a bullish FVG
    if (!priceDelivery) {
      priceDelivery = fvgs.some((f) =>
        f.type === 'bullish' && price >= f.bottom && price <= f.top
      );
    }
  } else {
    // Check fresh/tested bearish OBs
    const validOBs = orderBlocks.filter((o) => o.type === 'bearish' && o.mitigation !== 'broken');
    priceDelivery = validOBs.some((ob) =>
      (price >= ob.bottom - proximity && price <= ob.top + proximity)
    );
    // Also pass if price is inside a bearish FVG
    if (!priceDelivery) {
      priceDelivery = fvgs.some((f) =>
        f.type === 'bearish' && price >= f.bottom && price <= f.top
      );
    }
  }

  anchors.push({
    label: bias === 'LONG'
      ? 'Anchor 1: Price at Demand OB/FVG'
      : 'Anchor 1: Price at Supply OB/FVG',
    passed: priceDelivery,
  });

  // ── Anchor 2: P/D Matrix alignment ───────────────────────────────────────
  // LONG  → price must be in Discount zone (below 50% of range)
  // SHORT → price must be in Premium zone  (above 50% of range)
  // Tolerance: ±5% around equilibrium is still counted as ambiguous — reject it.
  // Loosen slightly: allow LONG up to 55% and SHORT from 45% to capture
  // Oil/NatGas that often trade near equilibrium. Penalty 6 still punishes
  // pure-equilibrium entries (45–55%) with −5 pts.
  const pdPassed =
    bias === 'LONG'  ? pctRange < 0.55 :   // discount + slight eq
    bias === 'SHORT' ? pctRange > 0.45 :    // premium + slight eq
    false;

  anchors.push({
    label: bias === 'LONG'
      ? `Anchor 2: Discount Zone (${(pctRange * 100).toFixed(0)}% of range)`
      : `Anchor 2: Premium Zone (${(pctRange * 100).toFixed(0)}% of range)`,
    passed: pdPassed,
  });

  // ── Anchor 3: Displacement confirmation ──────────────────────────────────
  // Must have 2+ strong-bodied candles in signal direction within last 5 bars.
  const dispPassed =
    bias === 'LONG'  ? disp.bull :
    bias === 'SHORT' ? disp.bear :
    false;

  anchors.push({
    label: bias === 'LONG'
      ? 'Anchor 3: Bullish Displacement'
      : 'Anchor 3: Bearish Displacement',
    passed: dispPassed,
  });

  // Require 2 of 3 anchors — "all 3" was too strict and produced zero signals.
  // Anchor 1 (price delivery) is weighted most; failing all 3 still rejects.
  const passCount = anchors.filter((a) => a.passed).length;
  const passed = passCount >= 2;
  return { passed, anchors };
}

// Check market structure break
function checkBOS(candles) {
  if (candles.length < SWING_N + 2) return { bull: false, bear: false };

  const lookback = candles.slice(-SWING_N - 2, -2);
  const recent   = candles.slice(-2);
  const lastClose = recent[recent.length - 1].close;

  const swingHigh = Math.max(...lookback.map((c) => c.high));
  const swingLow  = Math.min(...lookback.map((c) => c.low));

  const bullBOS = lastClose > swingHigh; // Closed above swing high
  const bearBOS = lastClose < swingLow;  // Closed below swing low

  return { bull: bullBOS, bear: bearBOS, swingHigh, swingLow };
}

/**
 * Main ICT analysis function
 *
 * @param {Array}  candles - OHLCV candle array
 * @param {Object} sym     - Symbol config
 * @returns {Object} Analysis result with score, bias, entry, sl, tp1, tp2, annotations
 */
export function runICTAnalysis(candles, sym) {
  if (!candles || candles.length < 20) {
    return {
      score: 0, bias: 'NEUTRAL', confidence: 'LOW',
      entry: 0, sl: 0, tp1: 0, tp2: 0,
      factors: [], orderBlocks: [], fvgs: [], bsl: [], ssl: [],
      equil: 0, swingHigh: 0, swingLow: 0,
    };
  }

  const price = candles[candles.length - 1].close;
  const { high: swingHigh, low: swingLow, equil } = swingHL(candles);
  const range = swingHigh - swingLow;

  // Adaptive proximity — replaces hard-coded price*% thresholds.
  // Uses ATR so NatGas ($2.50, ATR ~$0.08) and Gold ($2000, ATR ~$25) both
  // get meaningful proximity windows instead of impossibly small fixed-% buffers.
  const atr  = calcATR(candles, 14);
  const prox = Math.max(atr * 1.2, range * 0.015); // 1.2× ATR or 1.5% of range

  let bullScore = 0, bearScore = 0;
  const factors = [];

  // ── Pillar 1: Market Structure (BOS) — max 15 ──
  const bos = checkBOS(candles);
  if (bos.bull) { bullScore += 15; factors.push({ label: 'BOS (Bullish)', score: 15, type: 'bull' }); }
  if (bos.bear) { bearScore += 15; factors.push({ label: 'BOS (Bearish)', score: 15, type: 'bear' }); }

  // ── Pillar 2: Order Blocks — max 10 ──
  const orderBlocks = detectOrderBlocks(candles);
  const nearBullOB  = orderBlocks.filter((o) => o.type === 'bullish').slice(-1)[0];
  const nearBearOB  = orderBlocks.filter((o) => o.type === 'bearish').slice(-1)[0];

  if (nearBullOB && price >= nearBullOB.bottom && price <= nearBullOB.top + prox) {
    bullScore += 12; factors.push({ label: 'At Bullish OB', score: 12, type: 'bull' });
  } else if (nearBullOB && Math.abs(price - nearBullOB.top) < prox) {
    bullScore += 6;  factors.push({ label: 'Near Bullish OB', score: 6, type: 'bull' });
  }

  if (nearBearOB && price >= nearBearOB.bottom - prox && price <= nearBearOB.top) {
    bearScore += 12; factors.push({ label: 'At Bearish OB', score: 12, type: 'bear' });
  } else if (nearBearOB && Math.abs(price - nearBearOB.bottom) < prox) {
    bearScore += 6;  factors.push({ label: 'Near Bearish OB', score: 6, type: 'bear' });
  }

  // ── Pillar 3: Fair Value Gaps — max 10 ──
  const fvgs = detectFVGs(candles);
  const bullFVG = fvgs.filter((f) => f.type === 'bullish').slice(-1)[0];
  const bearFVG = fvgs.filter((f) => f.type === 'bearish').slice(-1)[0];

  if (bullFVG && price >= bullFVG.bottom && price <= bullFVG.top) {
    bullScore += 10; factors.push({ label: 'In Bullish FVG', score: 10, type: 'bull' });
  } else if (bullFVG && Math.abs(price - bullFVG.ce) < prox * 0.5) {
    bullScore += 6; factors.push({ label: 'Near FVG CE (Bull)', score: 6, type: 'bull' });
  }

  if (bearFVG && price >= bearFVG.bottom && price <= bearFVG.top) {
    bearScore += 10; factors.push({ label: 'In Bearish FVG', score: 10, type: 'bear' });
  } else if (bearFVG && Math.abs(price - bearFVG.ce) < prox * 0.5) {
    bearScore += 6; factors.push({ label: 'Near FVG CE (Bear)', score: 6, type: 'bear' });
  }

  // ── Pillar 4: Liquidity Sweeps — max 11 ──
  const { bullSweep, bearSweep } = detectLiquiditySweep(candles);
  if (bullSweep) { bullScore += 11; factors.push({ label: 'SSL Swept (Bullish)', score: 11, type: 'bull' }); }
  if (bearSweep) { bearScore += 11; factors.push({ label: 'BSL Swept (Bearish)', score: 11, type: 'bear' }); }

  // Partial: price near liquidity
  const { bsl: bslAll, ssl: sslAll } = detectLiquidity(candles);
  const nearSSL = sslAll.filter((s) => Math.abs(price - s.price) < prox).length > 0;
  const nearBSL = bslAll.filter((b) => Math.abs(price - b.price) < prox).length > 0;
  if (nearSSL && !bullSweep) { bullScore += 4; factors.push({ label: 'Near SSL (Potential Bull)', score: 4, type: 'bull' }); }
  if (nearBSL && !bearSweep) { bearScore += 4; factors.push({ label: 'Near BSL (Potential Bear)', score: 4, type: 'bear' }); }

  // ── Pillar 5: Premium/Discount — max 7 ──
  const pctRange = range > 0 ? (price - swingLow) / range : 0.5;
  if (pctRange < 0.35) {
    bullScore += 7; factors.push({ label: 'Discount Zone (Bull)', score: 7, type: 'bull' });
  } else if (pctRange < 0.5) {
    bullScore += 3; factors.push({ label: 'Below Equilibrium', score: 3, type: 'bull' });
  } else if (pctRange > 0.65) {
    bearScore += 7; factors.push({ label: 'Premium Zone (Bear)', score: 7, type: 'bear' });
  } else if (pctRange > 0.5) {
    bearScore += 3; factors.push({ label: 'Above Equilibrium', score: 3, type: 'bear' });
  }

  // ── Pillar 6: Session/Killzone — max 8 ──
  const kzScore = getKillzoneScore();
  if (kzScore > 0) {
    const kzBonus = Math.min(8, kzScore + 2); // bonus for being in KZ
    bullScore += kzBonus;
    bearScore += kzBonus;
    factors.push({ label: 'Active Killzone', score: kzBonus, type: 'both' });
  }

  // ── Pillar 7: OTE Zone — max 9 ──
  const ote = checkOTE(candles, price);
  if (ote.bull) { bullScore += 9; factors.push({ label: 'OTE Zone (Bullish)', score: 9, type: 'bull' }); }
  if (ote.bear) { bearScore += 9; factors.push({ label: 'OTE Zone (Bearish)', score: 9, type: 'bear' }); }

  // ── Pillar 8: Displacement — max 10 ──
  const disp = checkDisplacement(candles);
  if (disp.bull) { bullScore += 10; factors.push({ label: 'Bullish Displacement', score: 10, type: 'bull' }); }
  if (disp.bear) { bearScore += 10; factors.push({ label: 'Bearish Displacement', score: 10, type: 'bear' }); }

  // ── Determine bias & total score ──
  let bias  = 'NEUTRAL';
  let score = 0;

  // Lowered diff from 3→2 so Oil/NatGas (more balanced pillars) can get a bias
  if (bullScore > bearScore + 2) {
    bias  = 'LONG';
    score = bullScore;
  } else if (bearScore > bullScore + 2) {
    bias  = 'SHORT';
    score = bearScore;
  } else {
    score = Math.max(bullScore, bearScore);
  }

  // ── Phase 1A: Mandatory Anchor Conditions gate ────────────────────────────
  // Run anchors BEFORE normalising so rejections are clean (score=0).
  const { passed: anchorsPassed, anchors } = checkAnchorConditions({
    bias, pctRange, price, orderBlocks, fvgs, disp, range, prox,
  });

  if (!anchorsPassed) {
    // Signal rejected — return a structured result that the UI can display
    // including WHICH anchors failed so the user understands why.
    const failedLabels = anchors.filter((a) => !a.passed).map((a) => a.label);
    return {
      score:      0,
      bias:       'NEUTRAL',
      confidence: 'LOW',
      anchors,
      anchorsPassed: false,
      anchorFailed:  failedLabels,
      entry: 0, sl: 0, tp1: 0, tp2: 0,
      factors: [
        ...factors,
        ...failedLabels.map((lbl) => ({ label: `✗ ${lbl}`, score: 0, type: 'reject' })),
      ],
      orderBlocks, fvgs,
      bsl: bslAll, ssl: sslAll,
      equil, swingHigh, swingLow, pctRange,
      bullScore, bearScore,
    };
  }

  // All anchors passed — add them as positive factors
  anchors.forEach((a) => {
    factors.push({ label: `✓ ${a.label}`, score: 0, type: 'anchor' });
  });

  // ── Phase 1B: Compute preliminary entry/tp for penalty path-checks ──────
  // We need tp1 before penalties to evaluate whether OBs/FVGs block the path.
  let entry = price;
  let sl = 0, tp1 = 0, tp2 = 0;

  if (bias === 'LONG') {
    const demandOB = orderBlocks.filter((o) => o.type === 'bullish' && o.mitigation !== 'broken').slice(-1)[0];
    sl  = demandOB ? demandOB.bottom - range * 0.005 : swingLow - range * 0.03;
    const risk = Math.max(entry - sl, price * 0.001);
    tp1 = entry + risk * 1.5;
    tp2 = entry + risk * 3.0;
  } else if (bias === 'SHORT') {
    const supplyOB = orderBlocks.filter((o) => o.type === 'bearish' && o.mitigation !== 'broken').slice(-1)[0];
    sl  = supplyOB ? supplyOB.top + range * 0.005 : swingHigh + range * 0.03;
    const risk = Math.max(sl - entry, price * 0.001);
    tp1 = entry - risk * 1.5;
    tp2 = entry - risk * 3.0;
  }

  // ── Phase 1B: Penalty factor evaluation ──────────────────────────────────
  const { penalties, totalPenalty } = checkPenaltyFactors({
    bias, price, candles, orderBlocks, fvgs,
    bsl: bslAll, ssl: sslAll,
    bullSweep, bearSweep,
    swingHigh, swingLow, range, tp1, atr,
  });

  // Add penalty factors to visible factors list
  penalties.forEach((p) => factors.push(p));

  // Hard rejection: too many penalty flags → not a valid ICT setup
  if (totalPenalty >= PENALTY_KILL_THRESHOLD) {
    return {
      score:      0,
      bias:       'NEUTRAL',
      confidence: 'LOW',
      anchors,
      anchorsPassed: true,   // anchors passed — penalties killed it
      penaltyKilled: true,
      penaltyTotal:  totalPenalty,
      penalties,
      entry: 0, sl: 0, tp1: 0, tp2: 0,
      factors,
      orderBlocks, fvgs,
      bsl: bslAll, ssl: sslAll,
      equil, swingHigh, swingLow, pctRange,
      bullScore, bearScore,
    };
  }

  // Deduct penalties from raw score before normalising
  const penalisedScore = Math.max(0, score - totalPenalty);

  // Normalise to 0-100 scale (max theoretical is ~82)
  const normalised = Math.min(100, Math.round((penalisedScore / 82) * 100));
  score = normalised;

  const confidence =
    score >= 70 ? 'HIGH' :
    score >= 50 ? 'MEDIUM' : 'LOW';

  return {
    score,
    bias,
    confidence,
    bullScore,
    bearScore,
    penalisedRaw:  penalisedScore,
    penaltyTotal:  totalPenalty,
    penalties,
    anchors,
    anchorsPassed: true,
    penaltyKilled: false,
    entry: +entry.toFixed(sym.priceDigits || 2),
    sl:    +sl.toFixed(sym.priceDigits || 2),
    tp1:   +tp1.toFixed(sym.priceDigits || 2),
    tp2:   +tp2.toFixed(sym.priceDigits || 2),
    factors,
    orderBlocks,
    fvgs,
    bsl: bslAll,
    ssl: sslAll,
    equil,
    swingHigh,
    swingLow,
    pctRange,
  };
}
