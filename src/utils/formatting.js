// Formatting utilities

// Format a price with N decimal places
export function fmt(price, digits = 2) {
  if (price === null || price === undefined || isNaN(price)) return '—';
  return Number(price).toFixed(digits);
}

// Format price for a specific symbol
export function fmtPrice(price, sym) {
  if (!price || !sym) return '—';
  return fmt(price, sym.priceDigits || 2);
}

// Format INR currency
export function fmtINR(amount) {
  if (amount === null || amount === undefined || isNaN(amount)) return '₹—';
  const abs = Math.abs(amount);
  let formatted;
  if (abs >= 10000000) {
    formatted = (amount / 10000000).toFixed(2) + 'Cr';
  } else if (abs >= 100000) {
    formatted = (amount / 100000).toFixed(2) + 'L';
  } else if (abs >= 1000) {
    formatted = (amount / 1000).toFixed(1) + 'K';
  } else {
    formatted = amount.toFixed(2);
  }
  return '₹' + formatted;
}

// Format INR full (no abbreviation) — for trade cards
export function fmtINRFull(amount) {
  if (amount === null || amount === undefined || isNaN(amount)) return '₹—';
  return '₹' + Number(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Format percentage
export function fmtPct(n, digits = 2) {
  if (n === null || n === undefined || isNaN(n)) return '—%';
  const sign = n >= 0 ? '+' : '';
  return sign + Number(n).toFixed(digits) + '%';
}

// Format pips
export function fmtPips(pips, digits = 1) {
  if (pips === null || pips === undefined || isNaN(pips)) return '—';
  return Number(pips).toFixed(digits) + ' pips';
}

// Format timestamp → HH:MM DD/MM
export function fmtTime(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} ${dd}/${mo}`;
}

// Format timestamp → full date
export function fmtDate(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Shorten number for display (1K, 1.2M etc)
export function fmtShort(n) {
  if (!n) return '0';
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(n);
}

// Sign prefix
export function withSign(n) {
  if (!n) return '0';
  return n >= 0 ? '+' + n : String(n);
}
