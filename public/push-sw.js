// Imported by the generated service worker. Handles Web Push for reminders.
function openDb() { return new Promise((res, rej) => { const r = indexedDB.open('mihwar'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function getCfg() {
  try { const db = await openDb(); return await new Promise(res => { const q = db.transaction('settings').objectStore('settings').get('push'); q.onsuccess = () => res((q.result && q.result.value) || null); q.onerror = () => res(null); }); } catch (e) { return null; }
}
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let items = []; const c = await getCfg();
    if (c && c.url) { try { const r = await fetch(c.url + '/due?device=' + encodeURIComponent(c.device)); if (r.ok) items = (await r.json()).items || []; } catch (err) { /* offline */ } }
    if (!items.length) items = ['\u0644\u062f\u064a\u0643 \u062a\u0630\u0643\u064a\u0631'];
    for (const t of items) await self.registration.showNotification('\u0645\u0650\u062d\u0652\u0648\u064e\u0631', { body: t, icon: '/icon-192.png', tag: t });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => (l.length ? l[0].focus() : clients.openWindow('/'))));
});
