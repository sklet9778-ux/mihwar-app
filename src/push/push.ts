import { db } from '../db/db';

export const VAPID_PUBLIC = 'BBtGbJOGUff818TEdabNXRxBBmvKmlqEUpiJLPwkz7jsyAM-NdA6RI-Tom4R8CpA7bsCy36CCNhHRrgfHBHYywg';
export interface PushCfg { url: string; device: string; enabled: boolean }

export async function getCfg(): Promise<PushCfg | null> { return (await db.table('settings').get('push'))?.value ?? null; }
const saveCfg = (c: PushCfg) => db.table('settings').put({ key: 'push', value: c, updatedAt: Date.now() });
const b64u = (s: string) => { const p = s.replace(/-/g, '+').replace(/_/g, '/'); const r = atob(p + '='.repeat((4 - p.length % 4) % 4)); return Uint8Array.from(r, c => c.charCodeAt(0)); };
const normKey = (s: string) => s.trim().replace(/=+$/, '');
let lastSig = '';

/**
 * Ask the server for its VAPID public key, if it exposes one.
 * Returns the key, or null when the endpoint doesn't exist / can't be read —
 * in that case the UI shows a standing warning instead of a hard failure.
 */
export async function fetchServerKey(url: string): Promise<string | null> {
  for (const path of ['/vapid-public-key', '/public-key', '/key']) {
    try {
      const res = await fetch(url + path);
      if (!res.ok) continue;
      const text = (await res.text()).trim();
      try {
        const j = JSON.parse(text);
        const k = j.publicKey ?? j.vapidPublicKey ?? j.key;
        if (typeof k === 'string' && k) return k;
      } catch { if (/^[A-Za-z0-9_-]{40,}$/.test(text)) return text; }
    } catch { /* try next path */ }
  }
  return null;
}

/** True when an existing subscription was created with this app's VAPID key. */
function subKeyMatches(sub: PushSubscription): boolean {
  const k = sub.options.applicationServerKey;
  if (!k) return false;
  const bytes = new Uint8Array(k as ArrayBuffer);
  const mine = b64u(VAPID_PUBLIC);
  return bytes.length === mine.length && bytes.every((b, i) => b === mine[i]);
}

export async function enablePush(url: string): Promise<{ keyChecked: boolean }> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('unsupported');
  const clean = url.trim().replace(/\/+$/, '');
  if (!/^https:\/\//.test(clean)) throw new Error('url');
  // A server whose VAPID key differs from the app's can never deliver to our
  // subscription; fail loudly here instead of silently never notifying.
  const serverKey = await fetchServerKey(clean);
  if (serverKey && normKey(serverKey) !== normKey(VAPID_PUBLIC)) throw new Error('key-mismatch');
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('denied');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub && !subKeyMatches(sub)) { await sub.unsubscribe(); sub = null; }
  if (!sub) await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID_PUBLIC) });
  const old = await getCfg();
  await saveCfg({ url: clean, device: old?.device ?? crypto.randomUUID() + crypto.randomUUID(), enabled: true });
  lastSig = '';
  if (!(await syncReminders(true))) throw new Error('server');
  return { keyChecked: !!serverKey };
}
export async function disablePush() {
  const c = await getCfg(); if (!c) return;
  try { await fetch(c.url + '/forget', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: c.device }) }); } catch { /* offline */ }
  try { await (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.unsubscribe(); } catch { /* ignore */ }
  await saveCfg({ ...c, enabled: false });
}
/** Sends the pending reminders to the push server. Skips when nothing changed. */
export async function syncReminders(force = false): Promise<boolean> {
  try {
    const c = await getCfg(); if (!c?.enabled || !navigator.onLine) return false;
    // Unique tag per reminder so notifications don't replace each other on the device.
    const rems = (await db.table('reminders').toArray()).filter((r: any) => r.enabled && !r.deletedAt && r.fireAt > Date.now() - 60000)
      .map((r: any) => ({ id: r.id, title: r.title, fireAt: r.fireAt, tag: 'mihwar-rem-' + r.id }));
    const sig = JSON.stringify(rems); if (!force && sig === lastSig) return true;
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (!sub) return false;
    const res = await fetch(c.url + '/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: c.device, subscription: sub.toJSON(), reminders: rems }) });
    if (res.ok) lastSig = sig; return res.ok;
  } catch { return false; }
}
