import { useEffect, useMemo, useState } from 'react';
import { useStore, download, esc, printReport, reportShell, fmtDate } from '../lib/util.js';
import { CUTOVER_PHASES, DECISIONS, evaluateCutover, progress } from '../data/cutover.js';
import { evaluateAcceptance } from '../data/validation.js';
import { useActiveSite, setActiveSite } from '../lib/activeSite.js';
import { Alert, Bar, Badge, List, TextField, AreaField, LocalNote, Tabs, useUI } from '../components/ui.jsx';
import { Link } from 'react-router-dom';

const EMPTY_RB = { trigger: '', prevConfig: '', legacyPlan: '', backout: '', contact: '', confirmation: '' };
const blank = (siteRef) => ({ id: `cut-${siteRef}`, siteRef, checks: {}, fails: {}, rollbackTriggered: false, rollback: { ...EMPTY_RB }, log: [], notes: '' });

export default function Cutover() {
  const { items: sites } = useStore('sites');
  const { items: cuts, save } = useStore('cutovers');
  const { items: vals } = useStore('validations');
  const { toast, confirm } = useUI();
  const activeId = useActiveSite();
  const siteRef = sites.some((s) => s.id === activeId) ? activeId : (sites[0]?.id || '');
  const setSiteRef = setActiveSite; // the header selector and this page share one selection
  const [tab, setTab] = useState('checklist');
  const [note, setNote] = useState('');

  const site = sites.find((s) => s.id === siteRef);
  const inst = useMemo(() => cuts.find((c) => c.id === `cut-${siteRef}`) || (siteRef ? blank(siteRef) : null), [cuts, siteRef]);
  const val = vals.find((v) => v.id === `val-${siteRef}`);
  const validationAccepted = val ? evaluateAcceptance(val.results || {}, val.required || {}, val.naJustified || {}).ok : false;
  const state = inst ? { ...inst, validationAccepted } : null;
  const result = state ? evaluateCutover(state) : null;
  const prog = state ? progress(state) : null;

  const update = (patch) => save({ ...inst, ...patch });
  const toggle = (key) => {
    const cur = inst.checks[key];
    const checks = { ...inst.checks, [key]: cur?.done ? { done: false } : { done: true, at: new Date().toISOString() } };
    update({ checks });
  };
  const toggleFail = (key) => update({ fails: { ...inst.fails, [key]: !inst.fails[key] } });

  const recordDecision = async () => {
    const entry = { at: new Date().toISOString(), decision: result.decision, note, reasons: result.reasons };
    await update({ log: [...inst.log, entry] });
    setNote(''); toast(`Decision ${result.decision} recorded`);
  };

  const reportHtml = () => {
    const rows = CUTOVER_PHASES.map((p) => `<h2>${esc(p.title)}</h2><table>${p.items.map((it, i) => { const k = `${p.id}:${i}`; const c = inst.checks[k]; return `<tr><th>${esc(it.text)}${it.critical ? ' (critical)' : ''}</th><td>${inst.fails[k] ? '<span class="fail">FAILED</span>' : c?.done ? `<span class="pass">Done</span> ${esc(fmtDate(c.at))}` : 'Open'}</td></tr>`; }).join('')}</table>`).join('');
    const rb = Object.entries({ trigger: 'Rollback trigger', prevConfig: 'Previous configuration availability', legacyPlan: 'Legacy equipment recovery plan', backout: 'Backout procedure', contact: 'Escalation contact', confirmation: 'Rollback confirmation' }).map(([k, l]) => `<tr><th>${l}</th><td>${esc(inst.rollback[k]) || '&mdash;'}</td></tr>`).join('');
    const log = inst.log.map((l) => `<tr><th>${esc(fmtDate(l.at))}</th><td><b>${esc(l.decision)}</b> ${esc(l.note)}</td></tr>`).join('');
    return `<h1>Cutover Report: ${esc(site?.siteId)} ${esc(site?.siteName)}</h1>
<p>Current computed decision: <b>${result.decision}</b> | Progress: ${prog.done}/${prog.total} (${prog.pct}%) | Validation accepted: ${validationAccepted ? 'Yes' : 'No / not recorded'}</p>
<ul>${result.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
<h2>Decision log</h2><table>${log || '<tr><td>No decisions recorded</td></tr>'}</table>${rows}<h2>Rollback plan</h2><table>${rb}</table>`;
  };

  if (!sites.length) return (<><h1>Cutover Operations</h1><LocalNote /><div className="card">Create a site in <Link to="/sites">Site Documentation</Link> first. Each site gets its own checklist instance.</div></>);

  return (
    <>
      <h1>Network Cutover Support</h1>
      <LocalNote />
      <div className="card row">
        <label className="f" style={{ minWidth: 260 }}>Site
          <select value={siteRef} onChange={(e) => setSiteRef(e.target.value)}>{sites.map((s) => <option key={s.id} value={s.id}>{s.siteId} — {s.siteName}</option>)}</select>
        </label>
        {prog && <div style={{ flex: 1, minWidth: 200 }}><div className="small muted">Checklist progress: {prog.done}/{prog.total} ({prog.pct}%)</div><Bar pct={prog.pct} /></div>}
      </div>

      {result && (
        <div className="card">
          <div className="row spread">
            <div><span className={`decision d-${result.decision}`}>{result.decision}</span> <span className="muted">{DECISIONS[result.decision].desc}</span></div>
          </div>
          <List items={result.reasons} />
          <p className="small muted">The decision is computed only from checklist entries, failed flags, the rollback trigger and the Validation & Acceptance result you entered for this site. It is not monitoring data.</p>
          <div className="row no-print">
            <input aria-label="Decision note" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
            <button onClick={recordDecision}>Record decision with timestamp</button>
          </div>
        </div>
      )}

      <Tabs value={tab} onChange={setTab} tabs={[['checklist', 'Checklist'], ['rollback', 'Rollback plan'], ['log', `Decision log (${inst?.log.length || 0})`], ['report', 'Report']]} />

      {tab === 'checklist' && inst && CUTOVER_PHASES.map((p) => {
        const done = p.items.filter((_, i) => inst.checks[`${p.id}:${i}`]?.done).length;
        const status = done === 0 ? 'Not started' : done === p.items.length ? 'Complete' : 'In progress';
        return (
          <details key={p.id}>
            <summary>{p.title} <Badge kind={status === 'Complete' ? 'ok' : status === 'In progress' ? 'warn' : ''}>{status} {done}/{p.items.length}</Badge></summary>
            <div>
              {p.items.map((it, i) => {
                const k = `${p.id}:${i}`; const c = inst.checks[k];
                return (
                  <div key={k} className={`chk ${it.critical ? 'crit' : ''}`}>
                    <input type="checkbox" id={k} checked={!!c?.done} onChange={() => toggle(k)} />
                    <label htmlFor={k} style={{ flex: 1 }}><span>{it.text}</span>{c?.done && <div className="small muted">Completed {fmtDate(c.at)}</div>}</label>
                    {it.critical && <label className="small"><input type="checkbox" checked={!!inst.fails[k]} onChange={() => toggleFail(k)} /> Failed</label>}
                  </div>
                );
              })}
              <p className="small muted">★ = critical item (must pass for GO). “Failed” on a critical item forces ESCALATE.</p>
              <h3>Expected results</h3><p>{p.expected}</p>
              <h3>Verification methods</h3><p>{p.verify}</p>
              <h3>Common risks</h3><List items={p.risks} />
              <h3>Troubleshooting actions</h3><List items={p.trouble} />
              <h3>Required documentation</h3><List items={p.docs} />
            </div>
          </details>
        );
      })}

      {tab === 'rollback' && inst && (
        <div className="card">
          <label className="row small" style={{ marginBottom: 8 }}><input type="checkbox" checked={inst.rollbackTriggered} onChange={(e) => update({ rollbackTriggered: e.target.checked })} /> <b>Rollback trigger has been met (forces ESCALATE)</b></label>
          {[['trigger', 'Rollback trigger (what condition/time-box forces rollback)'], ['prevConfig', 'Previous configuration availability (where is it, verified?)'], ['legacyPlan', 'Legacy equipment recovery plan'], ['backout', 'Backout procedure (steps)'], ['contact', 'Escalation contact (name / how to reach)'], ['confirmation', 'Rollback confirmation (how service restoration is confirmed)']].map(([k, l]) => (
            <AreaField key={k} label={l} value={inst.rollback[k]} onChange={(v) => update({ rollback: { ...inst.rollback, [k]: v } })} />
          ))}
          <p className="small muted">Saved automatically. Do not store passwords here.</p>
        </div>
      )}

      {tab === 'log' && inst && (
        <div className="card">{!inst.log.length && <p className="muted">No decisions recorded yet.</p>}
          {[...inst.log].reverse().map((l, i) => <div key={i} className="chk"><Badge kind={l.decision === 'GO' ? 'ok' : l.decision === 'HOLD' ? 'warn' : 'bad'}>{l.decision}</Badge><div><div className="small muted">{fmtDate(l.at)}</div>{l.note}</div></div>)}
        </div>
      )}

      {tab === 'report' && inst && (
        <div className="card row">
          <button className="primary" onClick={() => printReport(`Cutover ${site.siteId}`, reportHtml())}>Print / save as PDF</button>
          <button onClick={() => download(`cutover-${site.siteId}.html`, reportShell(`Cutover ${site.siteId}`, reportHtml()), 'text/html')}>Download HTML</button>
          <button onClick={() => download(`cutover-${site.siteId}.json`, JSON.stringify(inst, null, 2), 'application/json')}>Download JSON</button>
          <button className="danger" onClick={async () => { if (await confirm('Reset the entire cutover checklist for this site? Timestamps and the decision log will be lost.', { okLabel: 'Reset' })) { await save({ ...blank(siteRef), id: inst.id }); toast('Checklist reset'); } }}>Reset checklist</button>
        </div>
      )}
    </>
  );
}
