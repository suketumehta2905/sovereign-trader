import { LS_KEYS } from './constants';

// Apply theme to <html> data-theme attribute
export function applyTheme(mode) {
  document.documentElement.setAttribute('data-theme', mode);
  try {
    localStorage.setItem(LS_KEYS.THEME, mode);
  } catch {}
}

// Get saved theme (default: dark)
export function getSavedTheme() {
  try {
    return localStorage.getItem(LS_KEYS.THEME) || 'dark';
  } catch {
    return 'dark';
  }
}

// Toggle between dark and light
export function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}
