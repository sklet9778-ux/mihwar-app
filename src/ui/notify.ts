export async function notify(title: string, body?: string): Promise<boolean> {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, icon: '/icon-192.png', tag: body ?? title });
    else new Notification(title, { body, icon: '/icon-192.png' });
    return true;
  } catch { return false; }
}
