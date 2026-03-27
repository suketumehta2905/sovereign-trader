/**
 * Liquidity Detector
 *
 * BSL (Buy Side Liquidity): Equal highs / swing highs above price — targets for bearish raids
 * SSL (Sell Side Liquidity): Equal lows / swing lows below price  — targets for bullish raids
 *
 * Equal H/L: Two or more highs/lows within a small tolerance band
 * Swing H/L: Local pivot points
 */

const LIQ_LOOKBACK = 80;
const EQUAL_TOLERANCE_PCT = 0.001; // 0.1% tolerance for "equal"
const SWING_LOOKBACK = 3; // Bars left/right for swing pivot

export function detectLiquidity(candles) {
  if (!candles || candles.length < 10) return { bsl: [], ssl: [] };
  const slice = candles.slice(-LIQ_LOOKBACK);

  const bsl = []; // Buy side (above price)
  const ssl = []; // Sell side (below price)

  const lastClose = slice[slice.length - 1].close;

  // Find swing highs (BSL) and swing lows (SSL)
  for (let i = SWING_LOOKBACK; i < slice.length - SWING_LOOKBACK; i++) {
    const c = slice[i];

    // Swing high: higher than SWING_LOOKBACK bars on each side
    let isSwingHigh = true;
    let isSwingLow  = true;

    for (let j = 1; j <= SWING_LOOKBACK; j++) {
      if (slice[i - j].high >= c.high) isSwingHigh = false;
      if (slice[i + j].high >= c.high) isSwingHigh = false;
      if (slice[i - j].low  <= c.low)  isSwingLow  = false;
      if (slice[i + j].low  <= c.low)  isSwingLow  = false;
    }

    if (isSwingHigh && c.high > lastClose) {
      bsl.push({ price: c.high, time: c.time, type: 'swing', swept: false });
    }
    if (isSwingLow && c.low < lastClose) {
      ssl.push({ price: c.low, time: c.time, type: 'swing', swept: false });
    }
  }

  // Find equal highs (multiple swing highs within tolerance)
  const highs = slice.map((c, i) => ({ price: c.high, time: c.time, idx: i }));
  for (let i = 0; i < highs.length; i++) {
    for (let j = i + 3; j < highs.length; j++) {
      const diff = Math.abs(highs[i].price - highs[j].price) / highs[i].price;
      if (diff < EQUAL_TOLERANCE_PCT && highs[j].price > lastClose) {
        bsl.push({
          price: (highs[i].price + highs[j].price) / 2,
          time: highs[j].time,
          type: 'equal',
          swept: false,
        });
        break;
      }
    }
  }

  // Find equal lows
  const lows = slice.map((c, i) => ({ price: c.low, time: c.time, idx: i }));
  for (let i = 0; i < lows.length; i++) {
    for (let j = i + 3; j < lows.length; j++) {
      const diff = Math.abs(lows[i].price - lows[j].price) / lows[i].price;
      if (diff < EQUAL_TOLERANCE_PCT && lows[j].price < lastClose) {
        ssl.push({
          price: (lows[i].price + lows[j].price) / 2,
          time: lows[j].time,
          type: 'equal',
          swept: false,
        });
        break;
      }
    }
  }

  // De-dup by price proximity, keep nearest to current price
  const dedupLevels = (levels) => {
    const sorted = [...levels].sort((a, b) => a.price - b.price);
    const deduped = [];
    for (const lvl of sorted) {
      const last = deduped[deduped.length - 1];
      if (!last || Math.abs(lvl.price - last.price) / lvl.price > 0.002) {
        deduped.push(lvl);
      }
    }
    return deduped;
  };

  return {
    bsl: dedupLevels(bsl).slice(-4),
    ssl: dedupLevels(ssl).slice(-4),
  };
}

/**
 * Detect liquidity sweep:
 * Price swept a BSL/SSL level but reversed — strong signal
 */
export function detectLiquiditySweep(candles) {
  if (!candles || candles.length < 5) return { bullSweep: false, bearSweep: false };

  const recent = candles.slice(-10);
  const last = recent[recent.length - 1];
  const prev = recent[recent.length - 2];
  const { bsl, ssl } = detectLiquidity(candles);

  let bullSweep = false; // SSL swept → price went below then recovered → bullish
  let bearSweep = false; // BSL swept → price went above then reversed → bearish

  for (const s of ssl) {
    if (prev.low < s.price && last.close > s.price) {
      bullSweep = true;
      break;
    }
  }

  for (const b of bsl) {
    if (prev.high > b.price && last.close < b.price) {
      bearSweep = true;
      break;
    }
  }

  return { bullSweep, bearSweep, bsl, ssl };
}

/**
 * Get nearest BSL above and SSL below current price
 */
export function getNearestLiquidity(candles, price) {
  const { bsl, ssl } = detectLiquidity(candles);
  const nearBSL = bsl
    .filter((b) => b.price > price)
    .sort((a, b) => a.price - b.price)[0] || null;
  const nearSSL = ssl
    .filter((s) => s.price < price)
    .sort((a, b) => b.price - a.price)[0] || null;
  return { nearBSL, nearSSL };
}
