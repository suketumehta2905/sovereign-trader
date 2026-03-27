// localStorage + cookie helper wrappers — safe, JSON-parsed

export function lsGet(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function lsSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function lsRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

export function lsClear() {
  try {
    localStorage.clear();
  } catch {}
}

// Clear only app data keys (prefix st_) — preserves st_settings (user credentials)
export function lsClearApp() {
  try {
    const KEEP = new Set([LS_KEYS_INTERNAL.SETTINGS, LS_KEYS_INTERNAL.THEME]);
    const keys = Object.keys(localStorage).filter(
      (k) => k.startsWith('st_') && !KEEP.has(k)
    );
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {}
}

// Internal — avoids circular import with constants.js
const LS_KEYS_INTERNAL = {
  SETTINGS: 'st_settings',
  THEME:    'st_theme',
};

// ── Cookie helpers ──────────────────────────────────────────
// Used as a persistent backup for the sync key.
// Cookies survive localStorage clears (unless user explicitly clears cookies too).

export function cookieSet(key, value, days = 365) {
  try {
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${key}=${encodeURIComponent(JSON.stringify(value))}; expires=${expires}; path=/; SameSite=Strict`;
  } catch {}
}

export function cookieGet(key, fallback = null) {
  try {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = document.cookie.match(new RegExp('(?:^|; )' + escaped + '=([^;]*)'));
    if (!match) return fallback;
    return JSON.parse(decodeURIComponent(match[1]));
  } catch {
    return fallback;
  }
}
