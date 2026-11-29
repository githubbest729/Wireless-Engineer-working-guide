import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TEMPLATES, extractVars, renderTemplate } from '../data/templates.js';
import { useStore, download, readFileText, today } from '../lib/util.js';
import { bulkPut } from '../lib/db.js';
import { Alert, Badge, Code, CopyButton, TextField, Field, useUI } from '../components/ui.jsx';

export default function Templates() {
  const [sp] = useSearchParams();
  const { items: custom, save, remove } = useStore('templates');
  const { confirm, toast } = useUI();
  const all = useMemo(() => [...TEMPLATES.map((t) => ({ ...t, builtin: true })), ...custom], [custom]);
  const [selId, setSelId] = useState(sp.get('open') || TEMPLATES[0].id);
  const sel = all.find((t) => t.id === selId) || all[0];
  const [vals, setVals] = useState({});
  const [body, setBody] = useState(null); // edited body (null = unchanged)
  const [name, setName] = useState('');
  const [q, setQ] = useState('');
  const fileRef = useRef();
  const text = body ?? sel.body;
  const vars = extractVars(text);
  const out = renderTemplate(text, vals);
  const left = extractVars(out);
  const shown = all.filter((t) => !q || (t.name + t.vendor + t.desc + t.body).toLowerCase().includes(q.toLowerCase()));

  const pick = (id) => { setSelId(id); setBody(null); setName(''); };
  const saveCustom = async () => {
    const nm = name.trim() || `${sel.name} (custom)`;
    const r = await save({ name: nm, vendor: sel.vendor, desc: 'Custom template', body: text });
    toast('Saved as custom template'); pick(r.id);
  };
  const exportCustom = () => download(`custom-templates-${today()}.json`, JSON.stringify({ app: 'weg-templates', templates: custom }, null, 2), 'application/json');
  const importCustom = async (file) => {
    try {
      const d = JSON.parse(await readFileText(file));
      if (d.app !== 'weg-templates' || !Array.isArray(d.templates)) throw new Error('Not a template export');
      const ok = d.templates.filter((t) => t && typeof t.name === 'string' && typeof t.body === 'string');
      await bulkPut('templates', ok.map((t) => ({ name: t.name, vendor: t.vendor || 'Custom', desc: t.desc || '', body: t.body })));
      toast(`Imported ${ok.length} template(s)`);
    } catch (e) { toast('Import failed: ' + e.message); }
  };

  return (
    <>
      <h1>Configuration Templates</h1>
      <Alert kind="bad"><b>Review before applying.</b> These are example templates with placeholders only. They contain no real addresses or credentials. Syntax is vendor/OS specific. Check every generated line against your platform documentation and the approved design before applying to a production device, ideally with a rollback timer.</Alert>
      <div className="grid g2" style={{ gridTemplateColumns: 'minmax(220px,1fr) 2fr' }}>
        <div className="card">
          <input type="search" placeholder="Filter templates…" aria-label="Filter templates" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: '100%', marginBottom: 8 }} />
          {shown.map((t) => (
            <div key={t.id}><button className={`link ${t.id === sel.id ? 'primary' : ''}`} style={{ textAlign: 'left', width: '100%', fontWeight: t.id === sel.id ? 700 : 400 }} onClick={() => pick(t.id)}>{t.name}</button><div className="small muted" style={{ paddingLeft: 4 }}>{t.vendor}</div></div>
          ))}
          <div className="row" style={{ marginTop: 10 }}>
            <button onClick={exportCustom} disabled={!custom.length}>Export custom</button>
            <button onClick={() => fileRef.current.click()}>Import</button>
            <input ref={fileRef} type="file" hidden accept=".json" onChange={(e) => { if (e.target.files[0]) importCustom(e.target.files[0]); e.target.value = ''; }} />
          </div>
        </div>
        <div>
          <div className="card">
            <div className="row spread"><h2 style={{ margin: 0 }}>{sel.name}</h2><Badge>{sel.vendor}</Badge></div>
            <p className="muted">{sel.desc}</p>
            <h3>Variables</h3>
            {!vars.length && <p className="muted small">No placeholders in this template.</p>}
            <div className="grid g3">{vars.map((v) => <TextField key={v} label={`<${v}>`} value={vals[v] || ''} onChange={(x) => setVals({ ...vals, [v]: x })} />)}</div>
            <h3>Generated output</h3>
            <Code>{out}</Code>
            {left.length > 0 && <Alert kind="warn">Unresolved placeholders: {left.map((v) => `<${v}>`).join(', ')}. Do not apply until they are filled.</Alert>}
            <div className="row"><CopyButton text={out} label="Copy to clipboard" /><button onClick={() => download(`${sel.id}.txt`, out)}>Download .txt</button></div>
          </div>
          <div className="card">
            <h3>Edit template</h3>
            <p className="small muted">Use <code>&lt;UPPER_CASE_NAME&gt;</code> for variables. Do not put passwords or real secrets in templates.</p>
            <textarea className="mono" rows={10} aria-label="Template body" value={text} onChange={(e) => setBody(e.target.value)} />
            <div className="row" style={{ marginTop: 8 }}>
              <input aria-label="Custom template name" placeholder="Name for custom copy" value={name} onChange={(e) => setName(e.target.value)} />
              <button className="primary" onClick={saveCustom}>Save as custom template</button>
              {!sel.builtin && <button onClick={async () => { await save({ ...sel, body: text }); toast('Updated'); setBody(null); }}>Update this template</button>}
              {!sel.builtin && <button className="danger" onClick={async () => { if (await confirm(`Delete custom template "${sel.name}"?`, { okLabel: 'Delete' })) { await remove(sel.id); pick(TEMPLATES[0].id); } }}>Delete</button>}
              {body !== null && <button onClick={() => setBody(null)}>Revert edits</button>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
