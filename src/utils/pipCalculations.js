import { USD_INR } from '../config/constants';
import { getSymbol } from '../config/symbols';

/**
 * Calculate pips between two prices for a given symbol.
 *
 * XAUUSD: 1 pip = $0.10  → multiplier 10
 * XAGUSD: 1 pip = $0.01  → multiplier 100
 * USOIL:  1 pip = $0.01  → multiplier 100
 * NATGAS: 1 pip = $0.001 → multiplier 1000
 *
 * Formula: pips = |priceDiff| * pipMultiplier
 */
export function calcPips(symId, price1, price2) {
  const sym = typeof symId === 'string' ? getSymbol(symId) : symId;
  if (!sym) return 0;
  const diff = Math.abs(price1 - price2);
  return diff * sym.pipMultiplier;
}

/**
 * Convert pips to INR
 * inr = pips * pipValuePerLot * lotSize * USD_INR
 */
export function pipsToINR(symId, pips, lotSize = 1) {
  const sym = typeof symId === 'string' ? getSymbol(symId) : symId;
  if (!sym) return 0;
  return pips * sym.pipValuePerLot * lotSize * USD_INR;
}

/**
 * Full position sizing calculation
 * Returns all risk/reward metrics for a trade setup
 */
export function calcPosition({ symId, entry, sl, tp1, tp2, lotSize = 1 }) {
  const sym = typeof symId === 'string' ? getSymbol(symId) : symId;
  if (!sym || !entry || !sl) return null;

  const direction = sl < entry ? 'LONG' : 'SHORT';

  const slPips   = calcPips(sym, entry, sl);
  const tp1Pips  = tp1 ? calcPips(sym, entry, tp1) : 0;
  const tp2Pips  = tp2 ? calcPips(sym, entry, tp2) : 0;

  const riskINR  = pipsToINR(sym, slPips,  lotSize);
  const tp1INR   = pipsToINR(sym, tp1Pips, lotSize);
  const tp2INR   = pipsToINR(sym, tp2Pips, lotSize);

  const rrTp1 = slPips > 0 ? +(tp1Pips / slPips).toFixed(2) : 0;
  const rrTp2 = slPips > 0 ? +(tp2Pips / slPips).toFixed(2) : 0;

  return {
    direction,
    slPips:  +slPips.toFixed(sym.pipDigits),
    tp1Pips: +tp1Pips.toFixed(sym.pipDigits),
    tp2Pips: +tp2Pips.toFixed(sym.pipDigits),
    riskINR:  Math.round(riskINR),
    tp1INR:   Math.round(tp1INR),
    tp2INR:   Math.round(tp2INR),
    rrTp1,
    rrTp2,
  };
}

/**
 * Recommend lot size based on account risk %
 * riskPct: e.g. 1 for 1%
 * accountINR: e.g. 1000000 for ₹10L
 */
export function recommendedLots({ symId, entry, sl, riskPct = 1, accountINR = 1000000 }) {
  const sym = typeof symId === 'string' ? getSymbol(symId) : symId;
  if (!sym || !entry || !sl) return 0;
  const riskAmount = accountINR * (riskPct / 100);
  const slPips = calcPips(sym, entry, sl);
  if (slPips === 0) return 0;
  const pipValueINR = sym.pipValuePerLot * USD_INR;
  const lots = riskAmount / (slPips * pipValueINR);
  return +Math.max(0.01, lots).toFixed(2);
}
