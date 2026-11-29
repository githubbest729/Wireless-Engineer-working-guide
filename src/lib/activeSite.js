// Globally selected "active site", persisted in localStorage (per-viewer convenience only).
import { useSyncExternalStore } from 'react';
const KEY = 'weg-active-site';
const subs = new Set();
const get = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const setActiveSite = (id) => { try { localStorage.setItem(KEY, id); } catch { /* storage blocked */ } subs.forEach((f) => f()); };
export const useActiveSite = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, get);
