/**
 * Fair Value Gap (FVG) Detector
 *
 * Three-candle signature:
 * Bullish FVG: candle[i-2].high < candle[i].low  → gap between them, candle[i-1] is middle
 * Bearish FVG: candle[i-2].low  > candle[i].high → gap between them, candle[i-1] is middle
 *
 * CE (Consequent Encroachment) = 50% of the gap
 */

const FVG_LOOKBACK = 60;

export function detectFVGs(candles) {
  if (!candles || candles.length < 3) return [];
  const slice = candles.slice(-FVG_LOOKBACK);
  const fvgs = [];

  for (let i = 2; i < slice.length; i++) {
    const c0 = slice[i - 2]; // first candle
    const c1 = slice[i - 1]; // middle candle (inside FVG)
    const c2 = slice[i];     // third candle

    // Bullish FVG: gap exists between c0.high and c2.low
    if (c0.high < c2.low) {
      const top    = c2.low;
      const bottom = c0.high;
      const ce     = (top + bottom) / 2;
      fvgs.push({
        type: 'bullish',
        time: c1.time,
        top,
        bottom,
        ce,
        width: top - bottom,
        filled: false,
      });
    }

    // Bearish FVG: gap exists between c0.low and c2.high
    if (c0.low > c2.high) {
      const top    = c0.low;
      const bottom = c2.high;
      const ce     = (top + bottom) / 2;
      fvgs.push({
        type: 'bearish',
        time: c1.time,
        top,
        bottom,
        ce,
        width: top - bottom,
        filled: false,
      });
    }
  }

  // Mark filled FVGs (price has traded through the entire gap)
  const lastClose = slice[slice.length - 1]?.close || 0;
  return fvgs
    .map((fvg) => ({
      ...fvg,
      filled:
        fvg.type === 'bullish'
          ? lastClose < fvg.bottom
          : lastClose > fvg.top,
    }))
    .filter((fvg) => !fvg.filled) // Only show unfilled FVGs
    .slice(-6); // Last 6 unfilled
}

/**
 * Check if price is in a FVG
 */
export function priceInFVG(candles, price, bias) {
  const fvgs = detectFVGs(candles).filter(
    (f) => (bias === 'LONG' ? f.type === 'bullish' : f.type === 'bearish')
  );
  return fvgs.some((f) => price >= f.bottom && price <= f.top);
}

/**
 * Get nearest FVG to current price
 */
export function getNearestFVG(candles, price, bias) {
  const fvgs = detectFVGs(candles);
  const relevant = bias
    ? fvgs.filter((f) => (bias === 'LONG' ? f.type === 'bullish' : f.type === 'bearish'))
    : fvgs;

  if (!relevant.length) return null;

  return relevant.reduce((best, fvg) => {
    const distA = Math.abs(price - fvg.ce);
    const distB = Math.abs(price - (best ? best.ce : Infinity));
    return distA < distB ? fvg : best;
  }, null);
}
