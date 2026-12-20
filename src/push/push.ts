import { db } from '../db/db';

export const VAPID_PUBLIC = 'BBtGbJOGUff818TEdabNXRxBBmvKmlqEUpiJLPwkz7jsyAM-NdA6RI-Tom4R8CpA7bsCy36CCNhHRrgfHBHYywg';
export interface PushCfg { url: string; device: string; enabled: boolean }

export async function getCfg(): Promise<PushCfg | null> { return (await db.table('settings').get('push'))?.value ?? null; }
const saveCfg = (c: PushCfg) => db.table('settings').put({ key: 'push', value: c, updatedAt: Date.now() });
const b64u = (s: string) => { const p = s.replace(/-/g, '+').replace(/_/g, '/'); const r = atob(p + '='.repeat((4 - p.length % 4) % 4)); return Uint8Array.from(r, c => c.charCodeAt(0)); };
let lastSig = '';

export async function enablePush(url: string) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('unsupported');
  const clean = url.trim().replace(/\/+$/, '');
  if (!/^https:\/\//.test(clean)) throw new Error('url');
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('denied');
  const reg = await navigator.serviceWorker.ready;
  if (!(await reg.pushManager.getSubscription())) await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID_PUBLIC) });
  const old = await getCfg();
  await saveCfg({ url: clean, device: old?.device ?? crypto.randomUUID() + crypto.randomUUID(), enabled: true });
  lastSig = '';
  if (!(await syncReminders(true))) throw new Error('server');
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
    const rems = (await db.table('reminders').toArray()).filter((r: any) => r.enabled && !r.deletedAt && r.fireAt > Date.now() - 60000).map((r: any) => ({ id: r.id, title: r.title, fireAt: r.fireAt }));
    const sig = JSON.stringify(rems); if (!force && sig === lastSig) return true;
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (!sub) return false;
    const res = await fetch(c.url + '/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: c.device, subscription: sub.toJSON(), reminders: rems }) });
    if (res.ok) lastSig = sig; return res.ok;
  } catch { return false; }
}
