/**
 * Cloud Sync — Cloudflare Worker KV Storage
 *
 * Uses your EXISTING Cloudflare Worker as the backend.
 * No Firebase account needed — just add KV to your Worker (one-time setup).
 *
 * Storage path: {workerUrl}/kv/{syncKey}/{dataKey}
 *
 * ONE-TIME WORKER SETUP:
 *  1. Cloudflare Dashboard → Workers & Pages → KV → Create namespace → name it "TRADER_KV"
 *  2. Workers → your worker → Settings → Variables → KV Namespace Bindings
 *     → Add binding: Variable name = TRADER_KV, KV namespace = the one you just created
 *  3. In your Worker code, add the /kv/ route handler (code shown in Settings page)
 *  4. Deploy your Worker (wrangler deploy)
 *
 * The sync key acts as your private namespace — only you can access your data.
 * Store your sync key somewhere safe (it auto-saves to a cookie as backup).
 */

import { lsGet, cookieGet } from './localStorage';
import { LS_KEYS, DEFAULT_WORKER_URL } from '../config/constants';

function getConfig() {
  const s = lsGet(LS_KEYS.SETTINGS, {});
  const workerUrl = (s.workerUrl || DEFAULT_WORKER_URL).replace(/\/$/, '');
  // Sync key: prefer localStorage; fall back to cookie backup (survives browser restarts)
  const key = s.syncKey || cookieGet('sov_key', '');
  return { workerUrl, key };
}

export function isCloudConfigured() {
  const { workerUrl, key } = getConfig();
  return !!(workerUrl && key);
}

function buildPath(dataKey) {
  const { workerUrl, key } = getConfig();
  return `${workerUrl}/kv/${encodeURIComponent(key)}/${dataKey}`;
}

/**
 * Read data from Cloudflare KV. Returns null on error or if not configured.
 */
export async function cloudRead(dataKey) {
  if (!isCloudConfigured()) return null;
  try {
    const res = await fetch(buildPath(dataKey), { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Write data to Cloudflare KV (fire-and-forget safe — errors are swallowed).
 * Returns true on success.
 */
export async function cloudWrite(dataKey, data) {
  if (!isCloudConfigured()) return false;
  try {
    const res = await fetch(buildPath(dataKey), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Test connection by writing a ping value.
 * Returns { ok: boolean, msg: string }
 */
export async function testCloudConnection() {
  if (!isCloudConfigured()) {
    return { ok: false, msg: 'Worker URL and Sync Key are not configured.' };
  }
  try {
    const res = await fetch(buildPath('ping'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ts: Date.now(), app: 'sovereign-trader' }),
    });
    if (res.ok) return { ok: true, msg: 'Cloudflare KV connected! Data is now stored permanently in the cloud.' };
    const text = await res.text().catch(() => '');
    if (res.status === 404 || text.includes('not found') || text.includes('Cannot') || text.includes('404')) {
      return {
        ok: false,
        msg: 'Worker /kv/ route not found. Add the KV handler to your Worker (see instructions in Settings).',
      };
    }
    return { ok: false, msg: `Worker error HTTP ${res.status}: ${text.slice(0, 120)}` };
  } catch (e) {
    return { ok: false, msg: `Connection failed: ${e.message}` };
  }
}

/**
 * Generate a random 24-char alphanumeric sync key.
 */
export function generateSyncKey() {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  return Array.from({ length: 24 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}
