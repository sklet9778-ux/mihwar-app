// Reload at most once a minute when a new service worker takes control,
// so an open page picks up a fresh deploy promptly without reload loops.
export function shouldReloadOnControllerChange(lastReloadAt: number, now: number): boolean {
  return now - lastReloadAt > 60_000;
}

const KEY = 'mihwar-sw-reloaded-at';

export function installSwAutoUpdate(register: (opts: {
  immediate: boolean;
  onRegisteredSW: (url: string, reg: ServiceWorkerRegistration | undefined) => void;
}) => void): void {
  if (!('serviceWorker' in navigator)) return;
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; } // first install, not an update
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (!shouldReloadOnControllerChange(last, Date.now())) return;
    sessionStorage.setItem(KEY, String(Date.now()));
    window.location.reload();
  });
  register({
    immediate: true,
    onRegisteredSW: (_url, reg) => {
      if (!reg) return;
      const check = () => { reg.update().catch(() => {}); };
      check();
      setInterval(check, 60_000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
      window.addEventListener('focus', check);
    },
  });
}
