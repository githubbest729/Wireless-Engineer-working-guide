import { useEffect, useState } from 'react';

export function useOnline() {
  const [on, setOn] = useState(navigator.onLine);
  useEffect(() => {
    const u = () => setOn(true), d = () => setOn(false);
    window.addEventListener('online', u); window.addEventListener('offline', d);
    return () => { window.removeEventListener('online', u); window.removeEventListener('offline', d); };
  }, []);
  return on;
}

export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

/** Captures the browser install prompt (Chromium). iOS Safari has no prompt: use Share > Add to Home Screen. */
export function useInstall() {
  const [evt, setEvt] = useState(null);
  const [installed, setInstalled] = useState(isStandalone());
  useEffect(() => {
    const h = (e) => { e.preventDefault(); setEvt(e); };
    const a = () => { setInstalled(true); setEvt(null); };
    window.addEventListener('beforeinstallprompt', h); window.addEventListener('appinstalled', a);
    return () => { window.removeEventListener('beforeinstallprompt', h); window.removeEventListener('appinstalled', a); };
  }, []);
  return {
    installed,
    canPrompt: !!evt,
    prompt: async () => { if (!evt) return; evt.prompt(); await evt.userChoice; setEvt(null); },
  };
}
