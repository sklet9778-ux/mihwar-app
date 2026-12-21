// Imported by the generated service worker. Handles Web Push for reminders.
function openDb() { return new Promise((res, rej) => { const r = indexedDB.open('mihwar'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function getCfg() {
  try { const db = await openDb(); return await new Promise(res => { const q = db.transaction('settings').objectStore('settings').get('push'); q.onsuccess = () => res((q.result && q.result.value) || null); q.onerror = () => res(null); }); } catch (e) { return null; }
}
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let items = []; const c = await getCfg();
    if (c && c.url && c.device) {
      try {
        const r = await fetch(c.url + '/due?device=' + encodeURIComponent(c.device));
        if (r.ok) { const data = await r.json(); if (data && Array.isArray(data.items)) items = data.items; }
      } catch (err) { /* offline */ }
    }
    // Items are {id, title, fireAt}; plain strings are the legacy format.
    const notes = [];
    for (const it of items) {
      if (typeof it === 'string' && it) notes.push({ id: null, title: it });
      else if (it && typeof it.title === 'string' && it.title) notes.push({ id: it.id || null, title: it.title });
    }
    if (!notes.length) notes.push({ id: null, title: '\u0644\u062f\u064a\u0643 \u062a\u0630\u0643\u064a\u0631' });
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      // Unique tag per reminder so reminders with the same title do not
      // replace each other; fall back to a unique tag when there is no id.
      const tag = n.id ? 'mihwar-' + n.id : 'mihwar-' + Date.now() + '-' + i;
      await self.registration.showNotification('\u0645\u0650\u062d\u0652\u0648\u064e\u0631', {
        body: n.title,
        icon: '/icon-192.png',
        tag,
        data: { id: n.id },
      });
    }
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => (l.length ? l[0].focus() : clients.openWindow('/'))));
});
