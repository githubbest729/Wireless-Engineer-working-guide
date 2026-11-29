import { useEffect, useState, useCallback } from 'react';
import { getAll, put, del, kvGet } from './db.js';

/** Live view of an IndexedDB store; refreshes whenever any component writes to it. */
export function useStore(store) {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  const load = useCallback(async () => {
    try { setItems(await getAll(store)); } finally { setReady(true); }
  }, [store]);
  useEffect(() => {
    load();
    const h = (e) => { if (!e.detail || e.detail.store === store) load(); };
    window.addEventListener('weg:change', h);
    return () => window.removeEventListener('weg:change', h);
  }, [load, store]);
  return { items, ready, save: (r) => put(store, r), remove: (id) => del(store, id) };
}

export function useKV(key, fallback) {
  const [v, setV] = useState(fallback);
  useEffect(() => {
    kvGet(key, fallback).then(setV);
    const h = (e) => { if (e.detail?.store === 'kv') kvGet(key, fallback).then(setV); };
    window.addEventListener('weg:change', h);
    return () => window.removeEventListener('weg:change', h);
    // eslint-disable-next-line
  }, [key]);
  return v;
}

export function download(filename, content, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for non-secure contexts / older browsers.
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* ignore */ }
    ta.remove();
    return ok;
  }
}

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString() : '');
export const today = () => new Date().toISOString().slice(0, 10);

export function readFileText(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsText(file);
  });
}

/** Escape text for inclusion in generated HTML reports. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Open a printable report in a new window (user prints / saves as PDF). */
export function printReport(title, bodyHtml) {
  const w = window.open('', '_blank');
  if (!w) { alert('Pop-up blocked. Allow pop-ups to print, or use the HTML download.'); return; }
  w.document.write(reportShell(title, bodyHtml));
  w.document.close();
  w.focus();
}
export function reportShell(title, bodyHtml) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
body{font:14px/1.5 system-ui,Segoe UI,Arial,sans-serif;color:#111;margin:24px;max-width:900px}
h1{font-size:22px;border-bottom:3px solid #1d4ed8;padding-bottom:6px}h2{font-size:16px;margin-top:22px;color:#1e3a8a}
table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #bbb;padding:4px 8px;text-align:left;vertical-align:top;font-size:13px}th{background:#eef2ff;width:32%}
.pass{color:#166534;font-weight:700}.fail{color:#991b1b;font-weight:700}.note{background:#fef9c3;border:1px solid #eab308;padding:8px;margin:10px 0;font-size:12px}
@media print{.noprint{display:none}}</style></head><body>${bodyHtml}
<p class="note">Generated locally by Wireless Engineer Working Guide from manually entered records. Not live network data.</p>
<button class="noprint" onclick="print()">Print / Save as PDF</button></body></html>`;
}

export function kvTable(obj, labels) {
  return `<table>${Object.entries(labels).map(([k, l]) => `<tr><th>${esc(l)}</th><td>${esc(obj[k]) || '&mdash;'}</td></tr>`).join('')}</table>`;
}
