import { IST_OFFSET_HOURS } from '../config/constants';

// Get current UTC hour (fractional)
function getUTCHour() {
  const now = new Date();
  return now.getUTCHours() + now.getUTCMinutes() / 60;
}

// Get current IST time string HH:MM
export function getISTTime() {
  const now = new Date();
  const ist = new Date(now.getTime() + IST_OFFSET_HOURS * 3600 * 1000);
  const hh = String(ist.getUTCHours()).padStart(2, '0');
  const mm = String(ist.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm} IST`;
}

// Check if a UTC hour falls within a range (handles midnight crossover)
function inRange(h, start, end) {
  if (start < end) return h >= start && h < end;
  return h >= start || h < end; // crosses midnight
}

// Sessions defined in UTC
const SESSION_DEFS = [
  { id: 'ASIA',     name: 'Asia Session',     start: 0,  end: 8,  color: '#a855f7' },
  { id: 'LONDON',   name: 'London Session',   start: 7,  end: 16, color: '#3b82f6' },
  { id: 'NEW_YORK', name: 'New York Session',  start: 12, end: 21, color: '#22c55e' },
  { id: 'OVERLAP',  name: 'London/NY Overlap', start: 12, end: 16, color: '#e2b340' },
];

// Killzones in UTC — IST = UTC + 5:30
// Asia KZ:       00:00-02:00 UTC  = 05:30-07:30 IST
// London Open:   07:00-09:00 UTC  = 12:30-14:30 IST
// NY Open:       12:00-14:00 UTC  = 17:30-19:30 IST
// Silver Bullet: 15:00-16:00 UTC  = 20:30-21:30 IST (3-4pm NY)
const KILLZONE_DEFS = [
  { id: 'ASIA_KZ',     name: 'Asia KZ',        startUTC: 0,  endUTC: 2,  color: '#a855f7', ist: '05:30–07:30' },
  { id: 'LONDON_OPEN', name: 'London Open KZ', startUTC: 7,  endUTC: 9,  color: '#3b82f6', ist: '12:30–14:30' },
  { id: 'NY_OPEN',     name: 'NY Open KZ',     startUTC: 12, endUTC: 14, color: '#22c55e', ist: '17:30–19:30' },
  { id: 'SILVER',      name: 'Silver Bullet',  startUTC: 15, endUTC: 16, color: '#e2b340', ist: '20:30–21:30' },
];

// Returns the active session(s)
export function getActiveSessions() {
  const h = getUTCHour();
  return SESSION_DEFS.filter((s) => inRange(h, s.start, s.end));
}

// Returns the primary session label
export function getSession() {
  const active = getActiveSessions();
  if (active.length === 0) return { name: 'Off-Hours', color: '#4a5a6a', active: false };
  // Overlap takes priority
  const overlap = active.find((s) => s.id === 'OVERLAP');
  if (overlap) return { ...overlap, active: true };
  return { ...active[0], active: true };
}

// Returns active killzone (if any)
export function getActiveKillzone() {
  const h = getUTCHour();
  return KILLZONE_DEFS.find((kz) => inRange(h, kz.startUTC, kz.endUTC)) || null;
}

// Is any killzone active?
export function isKillzoneActive() {
  return getActiveKillzone() !== null;
}

// Get score bonus for being in killzone (used in ICT engine)
export function getKillzoneScore() {
  return isKillzoneActive() ? 6 : 0;
}

// All killzone definitions (for knowledge base display)
export { KILLZONE_DEFS, SESSION_DEFS };
