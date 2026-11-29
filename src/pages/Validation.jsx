import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore, download, esc, printReport, reportShell, fmtDate } from '../lib/util.js';
import { VALIDATION_ITEMS, evaluateAcceptance } from '../data/validation.js';
import { useActiveSite, setActiveSite } from '../lib/activeSite.js';
import { Alert, Bar, Badge, Code, LocalNote, useUI } from '../components/ui.jsx';

const blank = (siteRef) => ({ id: `val-${siteRef}`, siteRef, results: {}, required: {}, naJustified: {}, notes: {}, at: {} });

export default function Validation() {
  const { items: sites } = useStore('sites');
  const { items: vals, save } = useStore('validations');
  const { confirm, toast } = useUI();
  const activeId = useActiveSite();
  const siteRef = sites.some((s) => s.id === activeId) ? activeId : (sites[0]?.id || '');
  const setSiteRef = setActiveSite; // the header selector and this page share one selection
  const [mode, setMode] = useState('all');
  const site = sites.find((s) => s.id === siteRef);
  const rec = useMemo(() => vals.find((v) => v.id === `val-${siteRef}`) || (siteRef ? blank(siteRef) : null), [vals, siteRef]);
  const acc = rec ? evaluateAcceptance(rec.results, rec.required, rec.naJustified) : null;
  const isReq = (it) => rec.required[it.id] ?? it.required;

  const upd = (patch) => save({ ...rec, ...patch });
  const setResult = (id, v) => upd({ results: { ...rec.results, [id]: v || undefined }, at: { ...rec.at, [id]: v ? new Date().toISOString() : undefined } });

  const report = () => {
    const rows = VALIDATION_ITEMS.map((it) => { const r = rec.results[it.id]; return `<tr><th>${esc(it.name)}${isReq(it) ? ' *' : ''}</th><td>${r === 'pass' ? '<span class="pass">PASS</span>' : r === 'fail' ? '<span class="fail">FAIL</span>' : r === 'na' ? 'N/A' + (rec.naJustified[it.id] ? ' (justified)' : '') : 'Not tested'}<br>${esc(rec.notes[it.id] || '')}<br><small>${esc(rec.at[it.id] ? fmtDate(rec.at[it.id]) : '')}</small></td></tr>`; }).join('');
    return `<h1>Acceptance Summary: ${esc(site.siteId)} ${esc(site.siteName)}</h1><p><b>${esc(acc.status)}</b> | Passed ${acc.passed}, N/A ${acc.na}, required open ${acc.pending.length}, required failed ${acc.failed.length}</p><p>* = required by the acceptance criteria entered for this site. Results are manually recorded.</p><table>${rows}</table>`;
  };

  if (!sites.length) return (<><h1>Validation & Acceptance</h1><LocalNote /><div className="card">Create a site in <Link to="/sites">Site Documentation</Link> first.</div></>);
  // siteRef is set in an effect, so the very first render has no record yet.
  if (!rec || !acc) return (<><h1>Network Validation & Acceptance</h1><LocalNote /><div className="card">Loading site…</div></>);
  const list = VALIDATION_ITEMS.filter((it) => mode === 'all' || (mode === 'required' && isReq(it)) || (mode === 'open' && !rec.results[it.id]));
  const cls = acc.ok ? 'ok' : acc.failed.length ? 'bad' : 'warn';

  return (
    <>
      <h1>Network Validation & Acceptance</h1>
      <LocalNote />
      <div className="card row">
        <label className="f" style={{ minWidth: 260 }}>Site
          <select value={siteRef} onChange={(e) => setSiteRef(e.target.value)}>{sites.map((s) => <option key={s.id} value={s.id}>{s.siteId} — {s.siteName}</option>)}</select>
        </label>
        <label className="f">Show<select value={mode} onChange={(e) => setMode(e.target.value)}><option value="all">All items</option><option value="required">Required only</option><option value="open">Not yet tested</option></select></label>
      </div>

      <div className={`alert a-${cls}`}>
        <b>Acceptance status: {acc.status}</b> — {acc.passed} passed, {acc.na} N/A, {acc.pending.length} required open, {acc.failed.length} required failed.
        <Bar pct={Math.round(((acc.passed + acc.na) / acc.total) * 100)} />
        {!acc.ok && <div className="small" style={{ marginTop: 6 }}>This site is <b>not</b> marked operational. {acc.failed.length ? `Fix failures: ${acc.failed.map((f) => f.name).join(', ')}. ` : ''}{acc.pending.length ? `Still to test: ${acc.pending.map((f) => f.name).join(', ')}. ` : ''}{acc.blockedNA.length ? `N/A needs a justification for: ${acc.blockedNA.map((f) => f.name).join(', ')}.` : ''}</div>}
        {acc.ok && <div className="small" style={{ marginTop: 6 }}>All required items you configured have passed. The Cutover module reads this result.</div>}
      </div>

      {list.map((it) => {
        const r = rec.results[it.id];
        return (
          <details key={it.id}>
            <summary>{it.name} {isReq(it) && <Badge>required</Badge>} {r === 'pass' && <Badge kind="ok">PASS</Badge>} {r === 'fail' && <Badge kind="bad">FAIL</Badge>} {r === 'na' && <Badge>N/A</Badge>} {it.wireless && <Badge>wireless</Badge>}</summary>
            <div>
              <p><b>Purpose:</b> {it.purpose}</p>
              <p><b>Command / method (verify syntax per platform):</b></p><Code>{it.method}</Code>
              <p><b>Expected result:</b> {it.expected}</p>
              <p><b>Failure symptoms:</b> {it.failure}</p>
              <p><b>Corrective action:</b> {it.fix}</p>
              <div className="row">
                {[['pass', 'Pass'], ['fail', 'Fail'], ['na', 'Not applicable'], ['', 'Clear']].map(([v, l]) => <button key={v} className={r === v || (!r && !v) ? 'primary' : ''} onClick={() => setResult(it.id, v)}>{l}</button>)}
                <label className="small"><input type="checkbox" checked={isReq(it)} onChange={(e) => upd({ required: { ...rec.required, [it.id]: e.target.checked } })} /> Required for acceptance</label>
                {r === 'na' && isReq(it) && <label className="small"><input type="checkbox" checked={!!rec.naJustified[it.id]} onChange={(e) => upd({ naJustified: { ...rec.naJustified, [it.id]: e.target.checked } })} /> N/A is justified (explain in notes)</label>}
              </div>
              <label className="f" style={{ marginTop: 8 }}>Evidence / notes<textarea rows={2} value={rec.notes[it.id] || ''} onChange={(e) => upd({ notes: { ...rec.notes, [it.id]: e.target.value } })} /></label>
              {rec.at[it.id] && <p className="small muted">Recorded {fmtDate(rec.at[it.id])}</p>}
            </div>
          </details>
        );
      })}

      <div className="card row no-print" style={{ marginTop: 12 }}>
        <button className="primary" onClick={() => printReport(`Acceptance ${site.siteId}`, report())}>Print / save as PDF</button>
        <button onClick={() => download(`acceptance-${site.siteId}.html`, reportShell(`Acceptance ${site.siteId}`, report()), 'text/html')}>Download HTML</button>
        <button className="danger" onClick={async () => { if (await confirm('Clear all validation results for this site?', { okLabel: 'Clear' })) { await save({ ...blank(siteRef), id: rec.id }); toast('Cleared'); } }}>Clear results</button>
      </div>
      <Alert kind="info">Acceptance is calculated only from the Pass/Fail/N-A results you enter. Required items default to the standard set; adjust per site with “Required for acceptance”.</Alert>
    </>
  );
}
