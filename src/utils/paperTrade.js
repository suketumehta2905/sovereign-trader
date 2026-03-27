/**
 * paperTrade.js — shared utility for opening paper trades from signals/scanner
 *
 * Writes to ALL three localStorage keys that PaperTradingPage reads from
 * AND syncs the full account object to Firebase in one call.
 */

import { lsGet, lsSet } from './localStorage';
import { LS_KEYS, STARTING_CAPITAL_INR } from '../config/constants';
import { dbWrite } from './db';

const CLOUD_KEY = 'paper_account';

/**
 * Open a paper trade from a signal or analysis object.
 *
 * @param {object} params  — { symbol, bias, entry, sl, tp1, tp2, score, source, lots }
 * @returns {boolean}       true if trade was opened, false if missing required fields
 */
export function openPaperTrade({ symbol, bias, entry, sl, tp1, tp2 = null, score = 0, source = 'SIGNAL', lots = 1 }) {
  if (!symbol || !bias || !entry || !sl || !tp1) return false;

  const positions = lsGet(LS_KEYS.PAPER_TRADES,   []);
  const history   = lsGet('st_paper_hist',         []);
  const balance   = lsGet(LS_KEYS.PAPER_BALANCE,   STARTING_CAPITAL_INR);

  const pos = {
    id:       Date.now(),
    symbol,
    bias,
    entry:    Number(entry),
    sl:       Number(sl),
    tp1:      Number(tp1),
    tp2:      tp2 ? Number(tp2) : null,
    lots:     Number(lots) || 1,
    openTime: Date.now(),
    source,
    score,
  };

  const updatedPositions = [pos, ...positions];

  // ── Write to the three individual LS keys PaperTradingPage reads on mount ──
  lsSet(LS_KEYS.PAPER_TRADES,  updatedPositions);
  lsSet('st_paper_hist',       history);
  lsSet(LS_KEYS.PAPER_BALANCE, balance);

  // ── Write the full account to Firebase under 'paper_account' ──────────────
  dbWrite(CLOUD_KEY, CLOUD_KEY, {
    positions: updatedPositions,
    history,
    balance,
  });

  return true;
}
