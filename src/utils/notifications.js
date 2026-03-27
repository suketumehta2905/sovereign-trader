// Desktop notifications + WhatsApp deep links

// Request notification permission
export async function requestNotifPerm() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  const result = await Notification.requestPermission();
  return result;
}

// Check current permission
export function notifPermission() {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

// Send a desktop notification
export function sendDesktopNotif(title, body, opts = {}) {
  if (!('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const n = new Notification(title, {
      body,
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      ...opts,
    });
    // Auto close after 6s
    setTimeout(() => n.close(), 6000);
  } catch {}
}

// Build WhatsApp message for a signal
export function buildWhatsAppMessage(signal) {
  const bias = signal.bias === 'LONG' ? '🟢 LONG' : '🔴 SHORT';
  const conf = signal.confidence || 'MEDIUM';
  const lines = [
    `🏛 *Sovereign Trader Signal*`,
    `━━━━━━━━━━━━━━━`,
    `Symbol: *${signal.symbol}*`,
    `Bias: ${bias}`,
    `Confidence: *${conf}* (Score: ${signal.score || 0})`,
    ``,
    `📍 Entry: ${signal.entry}`,
    `🛑 Stop Loss: ${signal.sl}`,
    `🎯 TP1: ${signal.tp1}`,
    `🎯 TP2: ${signal.tp2 || '—'}`,
    ``,
    `🕐 ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`,
    ``,
    `_Sovereign Trader v5.0_`,
  ];
  return lines.join('\n');
}

// Open WhatsApp with pre-filled signal message
export function openWhatsApp(phoneNumber, signal) {
  if (!phoneNumber) return;
  // Clean phone number — remove spaces, dashes, +
  const clean = phoneNumber.replace(/[\s\-+()]/g, '');
  const msg = typeof signal === 'string' ? signal : buildWhatsAppMessage(signal);
  const encoded = encodeURIComponent(msg);
  const url = `https://wa.me/${clean}?text=${encoded}`;
  window.open(url, '_blank');
}

// Signal auto-alert: send desktop notif + optionally open WA
export function signalAlert(signal, whatsappNumber, autoWA = false) {
  const title = `${signal.symbol} ${signal.bias} Signal`;
  const body = `Score: ${signal.score} | Entry: ${signal.entry} | SL: ${signal.sl}`;
  sendDesktopNotif(title, body);
  if (autoWA && whatsappNumber && signal.score >= 70) {
    openWhatsApp(whatsappNumber, signal);
  }
}
