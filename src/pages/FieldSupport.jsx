import { useActiveSiteRecord } from '../lib/activeSite.js';
import { useEffect, useState } from 'react';
import { useStore, fmtDate, download } from '../lib/util.js';
import { CUTOVER_PHASES } from '../data/cutover.js';
import { isIPv4, isVlan } from '../lib/net.js';
import { TextField, AreaField, SelectField, Tabs, Code, CopyButton, LocalNote, Alert, useUI } from '../components/ui.jsx';

const STEPS = ['Confirm technician and site', 'Confirm current deployment stage', 'Identify the affected device', 'Confirm physical connectivity', 'Verify interface state', 'Verify VLAN and addressing', 'Check DHCP and DNS where relevant', 'Verify routing and reachability', 'Check wireless association and signal quality where relevant', 'Review logs and alarms', 'Document findings', 'Escalate when necessary'];
const STEP_HINT = [
  'Read back the site ID and the technician name/contact.', 'Which cutover phase are they in? Are they about to change anything?', 'Hostname, model, location, label.', 'LEDs, cable seated, correct port, swap cable if needed.', 'Switch: interface status, errors, PoE.', 'Access VLAN/trunk, IP/mask/gateway vs site record.', 'Lease obtained? DNS resolves?', 'Ping gateway, then beyond; traceroute.', 'RSSI/SNR, SSID, controller join.', 'Switch/controller/NMS logs around the time of the change.', 'Write what was checked and the result.', 'If blocked or risky, use the summary below.',
];
const EMPTY = { siteId: '', technician: '', phase: CUTOVER_PHASES[0].title, device: '', issue: '', leds: '', link: 'Unknown', port: '', ip: '', vlan: '', changes: '', tried: '', impact: 'No service impact yet', escalation: 'None needed' };

export function buildSummary(f) {
  const t = new Date().toLocaleString();
  return `TECHNICIAN SUPPORT SUMMARY (${t})
Site: ${f.siteId || 'n/a'} | Technician: ${f.technician || 'n/a'}
Phase: ${f.phase}
Device: ${f.device || 'n/a'}
Reported issue: ${f.issue || 'n/a'}
LEDs / alarms: ${f.leds || 'n/a'}
Link status: ${f.link} | Port status: ${f.port || 'n/a'}
IP: ${f.ip || 'n/a'} | VLAN: ${f.vlan || 'n/a'}
Recent config changes: ${f.changes || 'none reported'}
Troubleshooting already performed: ${f.tried || 'none reported'}
Current impact: ${f.impact}
Escalation required: ${f.escalation}
(Entered manually; not live network data.)`;
}

export default function FieldSupport() {
  const { items, save, remove } = useStore('support');
  const { items: sites } = useStore('sites');
  const { toast, confirm } = useUI();
  const [tab, setTab] = useState('form');
  const [f, setF] = useState({ ...EMPTY });
  const [checked, setChecked] = useState({});
  const active = useActiveSiteRecord();
  const [onlyActive, setOnlyActive] = useState(true);
  // Pre-fill the site for a new case from the global active site (never overwrites what you typed).
  useEffect(() => { if (active) setF((x) => (x.siteId ? x : { ...x, siteId: active.siteId })); }, [active?.siteId]); // eslint-disable-line
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const errs = {};
  if (f.ip && !isIPv4(f.ip)) errs.ip = 'Invalid IPv4 address';
  if (f.vlan && !isVlan(f.vlan)) errs.vlan = 'VLAN must be 1-4094';
  const summary = buildSummary(f);

  const saveCase = async () => {
    if (Object.keys(errs).length) return toast('Fix validation errors first');
    if (!f.siteId.trim() || !f.issue.trim()) return toast('Site ID and reported issue are required to save');
    const r = await save({ ...f, steps: checked, summary });
    setF((x) => ({ ...x, id: r.id })); // later saves update this case instead of duplicating it
    toast('Case saved');
  };

  return (
    <>
      <h1>Remote Field Technician Support</h1>
      <LocalNote />
      <Tabs value={tab} onChange={setTab} tabs={[['form', 'Support form'], ['steps', 'Remote support checklist'], ['cases', `Saved cases (${items.length})`]]} />
      {tab === 'form' && (
        <>
          <div className="card grid g3">
            <label className="f">Site ID *<input list="site-ids" value={f.siteId} onChange={(e) => set('siteId')(e.target.value)} /><datalist id="site-ids">{sites.map((s) => <option key={s.id} value={s.siteId}>{s.siteName}</option>)}</datalist></label>
            <TextField label="Technician name" value={f.technician} onChange={set('technician')} />
            <SelectField label="Current deployment phase" value={f.phase} onChange={set('phase')} options={CUTOVER_PHASES.map((p) => p.title)} />
            <TextField label="Device being installed" value={f.device} onChange={set('device')} />
            <TextField label="Observed LEDs or alarms" value={f.leds} onChange={set('leds')} />
            <SelectField label="Link status" value={f.link} onChange={set('link')} options={['Unknown', 'Up', 'Down', 'Flapping', 'Up with errors']} />
            <TextField label="Port status (as read by technician)" value={f.port} onChange={set('port')} />
            <TextField label="IP address" value={f.ip} onChange={set('ip')} error={errs.ip} />
            <TextField label="VLAN" value={f.vlan} onChange={set('vlan')} error={errs.vlan} />
            <SelectField label="Current impact" value={f.impact} onChange={set('impact')} options={['No service impact yet', 'Delayed work only', 'Degraded service', 'Site down', 'Multiple sites affected']} />
            <SelectField label="Required escalation" value={f.escalation} onChange={set('escalation')} options={['None needed', 'Team lead', 'Network engineering', 'Controller/NMS owner', 'Carrier/ISP', 'Vendor support', 'Rollback decision needed']} />
            <AreaField label="Reported issue *" value={f.issue} onChange={set('issue')} />
            <AreaField label="Recent configuration changes" value={f.changes} onChange={set('changes')} />
            <AreaField label="Troubleshooting already performed" value={f.tried} onChange={set('tried')} />
          </div>
          <div className="card">
            <h3>Structured summary (copy to chat, email or ticket)</h3>
            <Code>{summary}</Code>
            <div className="row"><CopyButton text={summary} label="Copy summary" /><button className="primary" onClick={saveCase}>Save case</button><button onClick={() => setF({ ...EMPTY })}>New blank form</button></div>
          </div>
        </>
      )}
      {tab === 'steps' && (
        <div className="card">
          <p className="muted small">Work through in order. Ask one question at a time and have the technician read back the answer.</p>
          {STEPS.map((s, i) => (
            <div key={s} className="chk"><input type="checkbox" id={`st${i}`} checked={!!checked[i]} onChange={() => setChecked({ ...checked, [i]: !checked[i] })} /><label htmlFor={`st${i}`}><b>{i + 1}. {s}</b><div className="muted small">{STEP_HINT[i]}</div></label></div>
          ))}
          <p className="small muted">Checked steps are saved with the case when you press “Save case”.</p>
          <Alert kind="warn">Never ask a technician to run an unreviewed command or change production configuration on your word alone. Follow the approved change procedure.</Alert>
        </div>
      )}
      {tab === 'cases' && (
        <>
          {!items.length && <div className="card">No saved cases yet.</div>}
          {active && <label className="row small"><input type="checkbox" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} /> Only active site <b className="mono">{active.siteId}</b></label>}
          {[...items].filter((c) => !onlyActive || !active || c.siteId === active.siteId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((c) => (
            <details key={c.id}><summary>{c.siteId}: {c.issue.slice(0, 70)} <span className="muted small">{fmtDate(c.updatedAt)}</span></summary>
              <div><Code>{c.summary}</Code>
                <div className="row"><CopyButton text={c.summary} /><button onClick={() => { setF({ ...EMPTY, ...c }); setChecked(c.steps || {}); setTab('form'); }}>Edit</button><button onClick={() => download(`support-${c.siteId}.txt`, c.summary)}>Download</button><button className="danger" onClick={async () => { if (await confirm('Delete this saved case?', { okLabel: 'Delete' })) remove(c.id); }}>Delete</button></div></div></details>
          ))}
        </>
      )}
    </>
  );
}
