import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/util.js';
import { searchContent } from '../lib/search.js';
import { setActiveSite } from '../lib/activeSite.js';

/** Ctrl/Cmd+K palette: pages, sites, quick actions and bundled content (commands, SOPs, templates...). */
export default function CommandPalette({ open, onClose, pages }) {
  const nav = useNavigate();
  const { items: sites } = useStore('sites');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef();
  const listRef = useRef();

  useEffect(() => { if (open) { setQ(''); setSel(0); setTimeout(() => inputRef.current?.focus(), 0); } }, [open]);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    const terms = t.split(/\s+/).filter(Boolean);
    const match = (txt) => terms.every((w) => txt.toLowerCase().includes(w));
    const out = [];
    const quick = [
      { g: 'Quick actions', label: 'New site', hint: 'Site Documentation', go: () => nav('/sites') },
      { g: 'Quick actions', label: 'Log a field support case', hint: 'Field Support', go: () => nav('/support') },
      { g: 'Quick actions', label: 'Add an engineering note', hint: 'Notes', go: () => nav('/notes') },
      { g: 'Quick actions', label: 'Open subnet calculator', hint: 'Engineering Tools', go: () => nav('/tools') },
    ];
    pages.forEach(([to, label, ico]) => { if (!terms.length || match(label)) out.push({ g: 'Pages', label: `${ico} ${label}`, hint: to, go: () => nav(to) }); });
    sites.forEach((s) => { if (terms.length && match(`${s.siteId} ${s.siteName} ${s.mgmtIp || ''}`)) out.push({ g: 'Sites (sets active site)', label: `${s.siteId} · ${s.siteName}`, hint: s.status, go: () => { setActiveSite(s.id); nav('/'); } }); });
    quick.forEach((x) => { if (!terms.length || match(x.label)) out.push(x); });
    if (terms.length) {
      searchContent(q, 12).forEach((r) => out.push({ g: 'Guides & reference', label: r.title, hint: r.type, go: () => nav(r.route) }));
      out.push({ g: 'Search', label: `See all results for “${q.trim()}”`, hint: '', go: () => nav(`/search?q=${encodeURIComponent(q.trim())}`) });
    }
    return out;
  }, [q, sites, pages, nav]);

  // Escape closes the palette even if the input has not received focus yet.
  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => { listRef.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [sel]);
  if (!open) return null;

  const run = (r) => { if (!r) return; onClose(); r.go(); };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(results[sel]); }
  };
  let last = '';
  return (
    <div className="pal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pal" role="dialog" aria-modal="true" aria-label="Command palette">
        <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Jump to a page, site, command, SOP…" aria-label="Search" role="combobox" aria-expanded="true" aria-controls="pal-list" />
        <ul id="pal-list" role="listbox" ref={listRef}>
          {results.map((r, i) => {
            const head = r.g !== last ? <li className="pal-g" role="presentation" key={'g' + i}>{r.g}</li> : null; last = r.g;
            return [head, <li key={i} role="option" aria-selected={i === sel} className={i === sel ? 'sel' : ''} onMouseEnter={() => setSel(i)} onClick={() => run(r)}><span>{r.label}</span><span className="muted small">{r.hint}</span></li>];
          })}
          {!results.length && <li className="muted pal-g">No matches</li>}
        </ul>
        <div className="pal-foot small muted">↑↓ navigate · Enter open · Esc close</div>
      </div>
    </div>
  );
}
