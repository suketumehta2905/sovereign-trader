/**
 * db.js — Cloud-first data layer
 *
 * Every write goes to localStorage (instant) + Firebase (background).
 * Every page load pulls from Firebase, overrides stale localStorage.
 * Works offline: falls back to localStorage when Firebase is unreachable.
 *
 * All persistent app data should use dbWrite / dbRead / dbMerge.
 */

import { lsGet, lsSet } from './localStorage';
import { cloudRead, cloudWrite, isCloudConfigured } from './cloudSync';

/**
 * Write to localStorage immediately AND push to Firebase in the background.
 * Safe to call anywhere — Firebase write is fire-and-forget.
 */
export function dbWrite(lsKey, cloudKey, data) {
  lsSet(lsKey, data);
  if (isCloudConfigured()) {
    cloudWrite(cloudKey, data).catch(() => {});
  }
}

/**
 * Read data on page mount.
 * 1. Return localStorage value immediately (fast, synchronous — use for useState init)
 * 2. Async: fetch from Firebase; if cloud has data, update localStorage + return cloud data
 * 3. If cloud is empty but local has data, push local up to cloud (migration)
 *
 * Usage:
 *   const [items, setItems] = useState(() => lsGet(LS_KEY, []));
 *   useEffect(() => { dbLoad(LS_KEY, CLOUD_KEY, []).then(setItems); }, []);
 */
export async function dbLoad(lsKey, cloudKey, fallback = null) {
  const local = lsGet(lsKey, fallback);

  if (!isCloudConfigured()) return local;

  try {
    const cloud = await cloudRead(cloudKey);

    if (cloud !== null && cloud !== undefined) {
      // Cloud has data — it's the source of truth
      lsSet(lsKey, cloud);
      return cloud;
    }

    // Cloud is empty/null — upload local data so it's backed up
    if (local !== null && local !== undefined) {
      const isEmpty = Array.isArray(local) ? local.length === 0 : false;
      if (!isEmpty) cloudWrite(cloudKey, local).catch(() => {});
    }
    return local;
  } catch {
    return local;
  }
}

/**
 * Load and merge two arrays (cloud + local) by `id` field.
 * Cloud entries take precedence. Merged result is pushed back to cloud + cached locally.
 *
 * Use for signals, trade log — data that accumulates over time across devices.
 */
export async function dbMerge(lsKey, cloudKey, fallback = []) {
  const local = lsGet(lsKey, fallback);

  if (!isCloudConfigured()) return local;

  try {
    const cloud = await cloudRead(cloudKey);

    if (!Array.isArray(cloud) || cloud.length === 0) {
      // Cloud empty — back up local
      if (local.length > 0) cloudWrite(cloudKey, local).catch(() => {});
      return local;
    }

    if (!Array.isArray(local) || local.length === 0) {
      lsSet(lsKey, cloud);
      return cloud;
    }

    // Merge: prefer cloud entries for same id
    const cloudIds = new Set(cloud.map((item) => item.id));
    const merged   = [...cloud, ...local.filter((item) => !cloudIds.has(item.id))];
    merged.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    lsSet(lsKey, merged);
    // Push merged result back to cloud so all devices stay in sync
    cloudWrite(cloudKey, merged).catch(() => {});
    return merged;
  } catch {
    return local;
  }
}
