import { Link } from 'react-router-dom';
import { useStore, fmtDate } from '../lib/util.js';
import { progress } from '../data/cutover.js';
import { VALIDATION_ITEMS, evaluateAcceptance } from '../data/validation.js';
import { evaluateCutover } from '../data/cutover.js';
import { Alert, Bar, Badge, Sample } from '../components/ui.jsx';

const FLOW = [
  ['/sites', 'Review or create the site record for today’s work'],
  ['/cutover', 'Confirm pre-cutover items and rollback plan'],
  ['/support', 'Start the technician support form when the field team is on site'],
  ['/validation', 'Record validation results as tests are completed'],
  ['/ipam', 'Update asset and IP records'],
  ['/notes', 'Capture lessons learned'],
];

export default function Dashboard() {
  const { items: sites } = useStore('sites');
  const { items: cuts } = useStore('cutovers');
  const { items: vals } = useStore('validations');
  const { items: cases } = useStore('support');
  const { items: assets } = useStore('assets');

  const statusCount = sites.reduce((m, s) => ({ ...m, [s.status]: (m[s.status] || 0) + 1 }), {});
  const ready = (statusCount.Validated || 0) + (statusCount.Accepted || 0);
  const recent = [...cases].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);

  return (
    <>
      <h1>Engineering Workspace</h1>
      <Alert kind="info">Everything on this dashboard is computed from <b>records you entered</b> and <b>bundled sample data</b>. There is no live network monitoring in this app.</Alert>

      <div className="grid g4">
        <div className="card"><div className="muted small">Sites recorded</div><div className="stat">{sites.length}</div></div>
        <div className="card"><div className="muted small">Validated / accepted</div><div className="stat">{ready}</div></div>
        <div className="card"><div className="muted small">Assets recorded</div><div className="stat">{assets.length}</div></div>
        <div className="card"><div className="muted small">Support cases saved</div><div className="stat">{cases.length}</div></div>
      </div>

      <div className="grid g2">
        <div className="card">
          <h2>Today’s operational workflow</h2>
          <ol className="tight">{FLOW.map(([to, t]) => <li key={to}><Link to={to}>{t}</Link></li>)}</ol>
          <p className="small muted">A suggested order, not a schedule pulled from any system.</p>
        </div>
        <div className="card">
          <h2>Deployment readiness (by status)</h2>
          {!sites.length && <p className="muted">No sites yet.</p>}
          {Object.entries(statusCount).map(([k, v]) => <div className="row spread" key={k}><span>{k}</span><Badge>{v}</Badge></div>)}
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <h2>Cutover checklist progress</h2>
          {!sites.length && <p className="muted">Create a site to start a checklist.</p>}
          {sites.map((s) => {
            const c = cuts.find((x) => x.id === `cut-${s.id}`) || { checks: {}, fails: {} };
            const p = progress(c);
            const val = vals.find((v) => v.id === `val-${s.id}`);
            const d = evaluateCutover({ ...c, validationAccepted: val ? evaluateAcceptance(val.results, val.required, val.naJustified).ok : false });
            return (<div key={s.id} style={{ marginBottom: 8 }}><div className="row spread small"><Link to="/cutover">{s.siteId}</Link><span>{p.done}/{p.total} · <Badge kind={d.decision === 'GO' ? 'ok' : d.decision === 'HOLD' ? 'warn' : 'bad'}>{d.decision}</Badge></span></div><Bar pct={p.pct} /></div>);
          })}
        </div>
        <div className="card">
          <h2>Validation checklist progress</h2>
          {!sites.length && <p className="muted">No sites.</p>}
          {sites.map((s) => {
            const v = vals.find((x) => x.id === `val-${s.id}`);
            const acc = v ? evaluateAcceptance(v.results, v.required, v.naJustified) : null;
            const done = v ? Object.values(v.results).filter(Boolean).length : 0;
            return (<div key={s.id} style={{ marginBottom: 8 }}><div className="row spread small"><Link to="/validation">{s.siteId}</Link><span>{done}/{VALIDATION_ITEMS.length} · <Badge kind={acc?.ok ? 'ok' : acc?.failed.length ? 'bad' : 'warn'}>{acc ? acc.status : 'NOT STARTED'}</Badge></span></div><Bar pct={Math.round((done / VALIDATION_ITEMS.length) * 100)} /></div>);
          })}
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <h2>Saved sites</h2>
          {!sites.length && <p className="muted">None.</p>}
          {sites.slice(0, 6).map((s) => <div key={s.id} className="row spread"><span>{s.siteId} · {s.siteName} {s.sample && <Sample />}</span><Badge>{s.status}</Badge></div>)}
          <Link to="/sites">Open Site Documentation →</Link>
        </div>
        <div className="card">
          <h2>Recent troubleshooting cases</h2>
          {!recent.length && <p className="muted">No saved cases. Use <Link to="/support">Field Support</Link>.</p>}
          {recent.map((c) => <div key={c.id} className="small"><b>{c.siteId}</b> {c.issue.slice(0, 60)} <span className="muted">{fmtDate(c.updatedAt)}</span></div>)}
        </div>
      </div>

      <div className="grid g3">
        <div className="card"><h3>Configuration templates</h3><p className="small muted">Access, trunk, VLAN, SNMP, NTP, syslog and more.</p><Link to="/templates">Open templates →</Link></div>
        <div className="card"><h3>Network commands</h3><p className="small muted">Cisco, Junos, Aruba, Linux, Windows.</p><Link to="/commands">Open command reference →</Link></div>
        <div className="card"><h3>Automation tools</h3><p className="small muted">Read-only/offline Python and Ansible examples.</p><Link to="/automation">Open automation →</Link></div>
      </div>
    </>
  );
}
