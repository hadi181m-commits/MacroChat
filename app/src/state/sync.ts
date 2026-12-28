import { clock } from '../logic/dates';
import { hashData, hasData, mergeData } from '../logic/sync';
import type { AppData } from '../logic/types';
import { applyData, DATA_KEYS, get, load, raw, save, services, set, snapshot, subscribe } from './store';

let hash: string | null = null, stamp: string | null = null, ready = false, uidNow: string | null = null, running: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined, retry: ReturnType<typeof setTimeout> | undefined;
const done = (at: string, d: AppData) => { hash = hashData(d); stamp = at; if (uidNow) save(`mc_sync_${uidNow}`, { stamp, hash }); set({ sync: 'idle', syncedAt: clock() }); };
const push = async () => { const d = snapshot(); done(await services.sync.push(uidNow!, d), d); };
const failed = () => { set({ sync: navigator.onLine ? 'error' : 'offline' }); clearTimeout(retry); retry = setTimeout(syncNow, 20000); };

async function first(id: string) {
  set({ sync: 'syncing' });
  try {
    const known = load<{ stamp: string; hash: string } | null>(`mc_sync_${id}`, null), row = await services.sync.pull();
    if (uidNow !== id) return;
    const mine = snapshot();
    if (!row) await push();
    else if (known && known.stamp === row.updated_at) { hash = known.hash; stamp = known.stamp; set({ sync: 'idle' }); }
    else if (!known) {
      if (hasData(mine) && hasData(row.data)) { set({ conflict: row.data, sync: 'idle' }); stamp = row.updated_at; return; }
      if (hasData(row.data)) done(row.updated_at, applyData(row.data)); else await push();
    } else if (hashData(mine) === known.hash) done(row.updated_at, applyData(row.data));
    else { applyData(mergeData(mine, row.data)); await push(); }
    ready = true; later();
  } catch { ready = true; failed(); }
}
export async function resolveConflict(how: 'cloud' | 'device' | 'both') {
  const theirs = get().conflict; if (!theirs) return;
  set({ conflict: null, sync: 'syncing' });
  try {
    if (how === 'cloud') done(stamp!, applyData(theirs)); else { if (how === 'both') applyData(mergeData(snapshot(), theirs)); await push(); }
  } catch { failed(); }
  ready = true;
}
export function syncNow(): Promise<void> {
  if (!uidNow || !ready || get().conflict) return Promise.resolve();
  if (running) return running;
  running = (async () => {
    set({ sync: 'syncing' });
    try {
      const at = await services.sync.stamp(), dirty = hashData(snapshot()) !== hash;
      if (at && at !== stamp) {
        const row = await services.sync.pull();
        if (row) { if (!dirty) done(row.updated_at, applyData(row.data)); else { applyData(mergeData(snapshot(), row.data)); await push(); } }
      } else if (dirty || !at) await push(); else set({ sync: 'idle' });
    } catch { failed(); }
  })().finally(() => { running = null; if (get().sync === 'idle') later(); });
  return running;
}
function later() { if (!uidNow || !ready || hashData(snapshot()) === hash) return; clearTimeout(timer); timer = setTimeout(syncNow, 1500); }

export function startSync() {
  const off = services.auth.onChange((u) => {
    const same = get().user?.id === u?.id && get().user !== undefined;
    if (same) return;
    set({ user: u }); uidNow = u?.id || null; ready = false; hash = stamp = null;
    if (u && !services.demo) first(u.id); else if (u) { hash = hashData(snapshot()); ready = true; stamp = null; set({ sync: 'idle', syncedAt: clock() }); }
  });
  let prev = snapshot();
  const un = subscribe(() => {
    const n = snapshot(), changed = (Object.keys(n) as (keyof AppData)[]).some((k) => k !== 'v' && n[k] !== prev[k]);
    if (changed) { prev = n; later(); }
  });
  const wake = () => { if (document.visibilityState === 'visible') syncNow(); }, lost = () => set({ sync: 'offline' });
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('offline', lost);
  return () => { off(); un(); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); removeEventListener('offline', lost); };
}
/** Clears this device and reloads. Only called once the cloud copy is safe, or the account is gone. */
export function wipeDevice() { [...DATA_KEYS, `mc_sync_${uidNow}`].forEach((k) => raw.set(k, null)); location.reload(); }
export async function logOut(): Promise<boolean> {
  await syncNow();
  if (!services.demo && hashData(snapshot()) !== hash) return false;
  await services.auth.signOut(); if (!services.demo) wipeDevice();
  return true;
}
