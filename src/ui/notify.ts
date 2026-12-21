export async function notify(title: string, body?: string): Promise<boolean> {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    // Unique tag per notification so simultaneous reminders don't replace each other.
    const tag = 'mihwar-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, icon: '/icon-192.png', tag });
    else new Notification(title, { body, icon: '/icon-192.png', tag });
    return true;
  } catch { return false; }
}
