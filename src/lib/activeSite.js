// Globally selected "active site", persisted in localStorage (per-viewer convenience only).
import { useSyncExternalStore } from 'react';
const KEY = 'weg-active-site';
const subs = new Set();
const get = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const setActiveSite = (id) => { try { localStorage.setItem(KEY, id); } catch { /* storage blocked */ } subs.forEach((f) => f()); };
export const useActiveSite = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, get);

// The record of the active site (falls back to the first site). Used to scope pages to one site.
import { useStore } from './util.js';
export function useActiveSiteRecord() {
  const { items } = useStore('sites');
  const id = useActiveSite();
  return items.find((s) => s.id === id) || items[0] || null;
}
