import { useActiveSiteRecord } from '../lib/activeSite.js';
import { useState } from 'react';
import { useStore, download, today, fmtDate } from '../lib/util.js';
import { TextField, AreaField, SelectField, Alert, LocalNote, Sample, Badge, useUI } from '../components/ui.jsx';

export const NOTE_CATS = ['General', 'Troubleshooting', 'Lessons learned', 'Procedure', 'Command snippet', 'Contact (no secrets)', 'Site observation'];
const EMPTY = { title: '', category: 'General', site: '', body: '' };

export default function Notes() {
  const { items, save, remove } = useStore('notes');
  const { items: sites } = useStore('sites');
  const { confirm, toast } = useUI();
  const [form, setForm] = useState(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const active = useActiveSiteRecord();
  const [onlyActive, setOnlyActive] = useState(true);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const rows = items.filter((n) => (!cat || n.category === cat) && (!onlyActive || !active || !n.site || n.site === active.siteId) && (!q || JSON.stringify(n).toLowerCase().includes(q.toLowerCase()))).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast('Title is required');
    await save({ ...form, sample: false }); setForm(null); toast('Note saved');
  };
  const md = (ns) => ns.map((n) => `## ${n.title}\n*${n.category}${n.site ? ' · site ' + n.site : ''} · ${fmtDate(n.updatedAt)}*\n\n${n.body}\n`).join('\n---\n\n');

  return (
    <>
      <h1>Personal Engineering Notes</h1>
      <LocalNote />
      <Alert kind="warn">Private to this browser. Do not store passwords, tokens or other secrets in notes.</Alert>
      <div className="row no-print" style={{ marginBottom: 10 }}>
        <button className="primary" onClick={() => setForm({ ...EMPTY, site: active?.siteId || '' })}>+ New note</button>
        {active && <label className="row small"><input type="checkbox" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} /> Active site + unassigned <b className="mono">{active.siteId}</b></label>}
        <input type="search" placeholder="Search notes…" aria-label="Search notes" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{NOTE_CATS.map((c) => <option key={c}>{c}</option>)}</select>
        <button disabled={!rows.length} onClick={() => download(`notes-${today()}.md`, md(rows), 'text/markdown')}>Export Markdown</button>
        <button disabled={!rows.length} onClick={() => download(`notes-${today()}.json`, JSON.stringify(rows, null, 2), 'application/json')}>Export JSON</button>
      </div>
      {form && (
        <form className="card" onSubmit={submit}>
          <div className="grid g3">
            <TextField label="Title *" value={form.title} onChange={set('title')} />
            <SelectField label="Category" value={form.category} onChange={set('category')} options={NOTE_CATS} />
            <label className="f">Associated site<input list="note-sites" value={form.site} onChange={(e) => set('site')(e.target.value)} /><datalist id="note-sites">{sites.map((s) => <option key={s.id} value={s.siteId} />)}</datalist></label>
            <AreaField label="Note" value={form.body} onChange={set('body')} rows={8} />
          </div>
          <div className="row" style={{ marginTop: 10 }}><button className="primary" type="submit">Save note</button><button type="button" onClick={() => setForm(null)}>Cancel</button></div>
        </form>
      )}
      {!rows.length && <div className="card">No notes match.</div>}
      {rows.map((n) => (
        <div className="card" key={n.id}>
          <div className="row spread"><b>{n.title} {n.sample && <Sample />}</b><span><Badge>{n.category}</Badge> {n.site && <Badge>site {n.site}</Badge>}</span></div>
          <div className="small muted">{fmtDate(n.updatedAt)}</div>
          <p style={{ whiteSpace: 'pre-wrap' }}>{n.body}</p>
          <div className="row no-print"><button onClick={() => setForm({ ...n })}>Edit</button><button className="danger" onClick={async () => { if (await confirm(`Delete note “${n.title}”?`, { okLabel: 'Delete' })) { await remove(n.id); toast('Deleted'); } }}>Delete</button></div>
        </div>
      ))}
    </>
  );
}
