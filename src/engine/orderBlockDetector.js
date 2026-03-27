/**
 * Order Block Detector
 *
 * Bullish OB: Last bearish (red) candle before a bullish displacement upward
 * Bearish OB: Last bullish (green) candle before a bearish displacement downward
 *
 * Returns array of OB objects for chart annotation
 */

const OB_LOOKBACK = 200; // Candles to scan for order blocks
const DISPLACEMENT_FACTOR = 1.0; // Body must be X× average body size (relaxed for more detections)

function avgBody(candles) {
  const bodies = candles.map((c) => Math.abs(c.close - c.open));
  return bodies.reduce((a, b) => a + b, 0) / bodies.length;
}

/**
 * Mitigation status:
 *   'fresh'   — price has NOT returned to the zone after formation (unmitigated ✓)
 *   'tested'  — price entered zone but held above/below the 50% level (partially mitigated ~)
 *   'broken'  — price traded through the 50%+ level of the zone (fully mitigated ✗)
 *
 * Bullish OB (demand): mitigated when a later candle's LOW enters the zone top
 * Bearish OB (supply): mitigated when a later candle's HIGH enters the zone bottom
 */
function checkMitigation(ob, slice, obIndex) {
  let enteredZone   = false;
  let brokeThrough  = false;

  for (let j = obIndex + 2; j < slice.length; j++) {
    const c = slice[j];
    if (ob.type === 'bullish') {
      // Demand zone: price re-entering from above
      if (c.low <= ob.top) {
        enteredZone = true;
        if (c.low < ob.mid) brokeThrough = true; // went through 50%
      }
    } else {
      // Supply zone: price re-entering from below
      if (c.high >= ob.bottom) {
        enteredZone = true;
        if (c.high > ob.mid) brokeThrough = true;
      }
    }
  }

  if (!enteredZone)  return { mitigated: false, mitigation: 'fresh'  };
  if (!brokeThrough) return { mitigated: true,  mitigation: 'tested' };
  return              { mitigated: true,  mitigation: 'broken' };
}

export function detectOrderBlocks(candles) {
  if (!candles || candles.length < 10) return [];
  const slice = candles.slice(-OB_LOOKBACK);
  const avg = avgBody(slice);
  const obs = [];

  for (let i = 1; i < slice.length - 1; i++) {
    const cur  = slice[i];      // The OB candle itself
    const next = slice[i + 1];  // The displacement candle immediately after

    const nextBody = Math.abs(next.close - next.open);
    const curTop   = Math.max(cur.open, cur.close); // Body top
    const curBot   = Math.min(cur.open, cur.close); // Body bottom
    const curMid   = (curTop + curBot) / 2;

    /**
     * ICT Bullish Order Block (Demand Zone):
     * - cur is a BEARISH candle (close < open) — the last down candle
     * - next is a BULLISH displacement candle (close > open, significant body)
     * - next closes ABOVE cur body top — confirms price left the zone with intent
     *
     * Zone = body of cur (open to close of the bearish candle)
     */
    if (
      cur.close < cur.open &&                          // cur IS bearish (the OB candle)
      next.close > next.open &&                        // next is bullish (displacement)
      nextBody >= avg * DISPLACEMENT_FACTOR &&         // displacement is significant
      next.close > curTop                              // displacement closes above OB body top
    ) {
      if (curTop - curBot >= avg * 0.1) {
        obs.push({
          type:      'bullish',
          time:       cur.time,
          top:        curTop,
          bottom:     curBot,
          mid:        curMid,
          valid:      true,
          sliceIndex: i,
          ...checkMitigation({ type: 'bullish', top: curTop, bottom: curBot, mid: curMid }, slice, i),
        });
      }
    }

    /**
     * ICT Bearish Order Block (Supply Zone):
     * - cur is a BULLISH candle (close > open) — the last up candle
     * - next is a BEARISH displacement candle (close < open, significant body)
     * - next closes BELOW cur body bottom — confirms price left the zone with intent
     *
     * Zone = body of cur (open to close of the bullish candle)
     */
    if (
      cur.close > cur.open &&                          // cur IS bullish (the OB candle)
      next.close < next.open &&                        // next is bearish (displacement)
      nextBody >= avg * DISPLACEMENT_FACTOR &&         // displacement is significant
      next.close < curBot                              // displacement closes below OB body bottom
    ) {
      if (curTop - curBot >= avg * 0.1) {
        obs.push({
          type:      'bearish',
          time:       cur.time,
          top:        curTop,
          bottom:     curBot,
          mid:        curMid,
          valid:      true,
          sliceIndex: i,
          ...checkMitigation({ type: 'bearish', top: curTop, bottom: curBot, mid: curMid }, slice, i),
        });
      }
    }
  }

  // Return last 8 of each type
  const bullOBs = obs.filter((o) => o.type === 'bullish').slice(-8);
  const bearOBs = obs.filter((o) => o.type === 'bearish').slice(-8);
  return [...bullOBs, ...bearOBs].sort((a, b) => a.time - b.time);
}

/**
 * Check if current price is inside or near an OB
 * Returns the nearest relevant OB or null
 */
export function getNearestOB(candles, currentPrice, bias) {
  const obs = detectOrderBlocks(candles);
  const relevant = obs.filter((ob) =>
    bias === 'LONG' ? ob.type === 'bullish' : ob.type === 'bearish'
  );

  // Find OB whose range contains or is nearest to price
  let best = null;
  let bestDist = Infinity;

  for (const ob of relevant) {
    if (currentPrice >= ob.bottom && currentPrice <= ob.top) {
      return { ...ob, inside: true };
    }
    const dist = Math.min(
      Math.abs(currentPrice - ob.top),
      Math.abs(currentPrice - ob.bottom)
    );
    if (dist < bestDist) {
      bestDist = dist;
      best = ob;
    }
  }

  return best ? { ...best, inside: false, distance: bestDist } : null;
}
