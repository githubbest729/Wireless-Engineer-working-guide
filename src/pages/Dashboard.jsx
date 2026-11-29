import { Link } from 'react-router-dom';
import { useStore, fmtDate } from '../lib/util.js';
import { progress, CUTOVER_PHASES, evaluateCutover } from '../data/cutover.js';
import { VALIDATION_ITEMS, evaluateAcceptance } from '../data/validation.js';
import { Bar, Badge, Sample, EmptyState } from '../components/ui.jsx';
import { useActiveSite } from '../lib/activeSite.js';
import Icon from '../components/Icon.jsx';

const SEG = { Planned: 'var(--muted)', 'In Progress': 'var(--brand)', Hold: 'var(--warn)', Validated: 'var(--ok)', Accepted: 'var(--ok)', Failed: 'var(--bad)' };
const decKind = (d) => (d === 'GO' ? 'ok' : d === 'HOLD' ? 'warn' : 'bad');

/** Clickable list row: replaces bare underlined links inside cards. */
const Row = ({ to, ico, title, sub }) => (
  <Link className="lrow" to={to}><span className="ico"><Icon name={ico} /></span><span><b>{title}</b>{sub && <span className="muted small"> {sub}</span>}</span><span className="chev" aria-hidden>›</span></Link>
);

export default function Dashboard() {
  const { items: sites, ready } = useStore('sites');
  const { items: cuts } = useStore('cutovers');
  const { items: vals } = useStore('validations');
  const { items: cases } = useStore('support');
  const { items: assets } = useStore('assets');
  const { items: notes } = useStore('notes');
  const activeId = useActiveSite();

  const cutFor = (s) => cuts.find((x) => x.id === `cut-${s.id}`) || { checks: {}, fails: {} };
  const valFor = (s) => vals.find((x) => x.id === `val-${s.id}`);
  const accFor = (s) => { const v = valFor(s); return v ? evaluateAcceptance(v.results, v.required, v.naJustified) : null; };

  const site = sites.find((s) => s.id === activeId) || sites[0];
  const statusCount = sites.reduce((m, s) => ({ ...m, [s.status || 'Planned']: (m[s.status || 'Planned'] || 0) + 1 }), {});
  const ready_ = (statusCount.Validated || 0) + (statusCount.Accepted || 0);
  const recent = [...cases].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).slice(0, 4);

  // Hero data for the active site, derived only from locally entered records.
  let hero = null;
  if (site) {
    const c = cutFor(site); const p = progress(c); const acc = accFor(site); const v = valFor(site);
    const dec = evaluateCutover({ ...c, validationAccepted: !!acc?.ok });
    const done = v ? Object.values(v.results).filter(Boolean).length : 0;
    const phase0 = CUTOVER_PHASES[0].items.every((_, i) => c.checks?.[`${CUTOVER_PHASES[0].id}:${i}`]?.done);
    const steps = [
      { to: '/sites', t: 'Site record created', done: true },
      { to: '/cutover', t: 'Pre-cutover items complete', done: phase0, cta: 'Open' },
      { to: '/support', t: 'Technician support case logged', done: cases.some((x) => x.siteId === site.siteId), cta: 'Log' },
      { to: '/validation', t: 'Validation accepted', done: !!acc?.ok, cta: 'Validate' },
      { to: '/ipam', t: 'Asset and IP records added', done: assets.some((a) => a.site === site.siteId), cta: 'Open' },
      { to: '/notes', t: 'Lessons learned noted', done: notes.some((n) => n.site === site.siteId), cta: 'Add' },
    ];
    hero = { c, p, acc, dec, done, steps, firstOpen: steps.findIndex((x) => !x.done) };
  }

  const total = sites.length;

  return (
    <>
      <h1>Engineering Workspace</h1>
      <p className="note small muted">Everything here is computed from records you entered and bundled sample data. No live network monitoring.</p>

      {/* Slim KPI strip: secondary numbers, each a drill-down */}
      <div className="strip" role="list">
        <Link role="listitem" to="/sites"><b className="mono">{sites.length}</b><span>Sites</span></Link>
        <Link role="listitem" to="/validation"><b className="mono">{ready_}</b><span>Validated</span></Link>
        <Link role="listitem" to="/ipam"><b className="mono">{assets.length}</b><span>Assets</span></Link>
        <Link role="listitem" to="/support"><b className="mono">{cases.length}</b><span>Cases</span></Link>
        <Link role="listitem" to="/notes"><b className="mono">{notes.length}</b><span>Notes</span></Link>
      </div>

      <div className="bento">
        <section className="card hero b7" aria-label="Active site">
          {!site ? (
            <EmptyState icon="pin" title={ready ? 'No active site yet' : 'Loading…'} to="/sites" cta="+ Create first site">Create a site to start a cutover checklist and validation.</EmptyState>
          ) : (
            <>
              <div className="row spread">
                <div><div className="muted small">ACTIVE SITE {site.sample && <Sample />}</div><h2 className="hero-t">{site.siteId} · {site.siteName}</h2><div className="muted small">{site.location || 'No location recorded'}</div></div>
                <div className={`decision d-${hero.dec.decision}`} title="Cutover decision from your entries">{hero.dec.decision}</div>
              </div>
              <p className="small">{hero.dec.reasons[0]}</p>
              <div className="two">
                <div><div className="row spread small"><span>Cutover checklist</span><span className="mono">{hero.p.done}/{hero.p.total}</span></div><Bar pct={hero.p.pct} /></div>
                <div><div className="row spread small"><span>Validation</span><span><span className="mono">{hero.done}/{VALIDATION_ITEMS.length}</span> <Badge kind={hero.acc?.ok ? 'ok' : hero.acc?.failed.length ? 'bad' : 'warn'}>{hero.acc ? hero.acc.status : 'NOT STARTED'}</Badge></span></div><Bar pct={Math.round((hero.done / VALIDATION_ITEMS.length) * 100)} /></div>
              </div>
              <div className="row" style={{ marginTop: 12 }}>
                <Link className="btn primary" to="/cutover">Open cutover</Link>
                <Link className="btn" to="/validation">Validation</Link>
                <Link className="btn" to="/support">Field support</Link>
              </div>
            </>
          )}
        </section>

        <section className="card b5" aria-label="Today's operational workflow">
          <h2>Today’s workflow {site && <span className="muted small">· {site.siteId}</span>}</h2>
          {!site ? <p className="muted small">Select or create a site to track its steps.</p> : (
            <ol className="stepper">
              {hero.steps.map((s, i) => (
                <li key={s.t} className={s.done ? 'done' : i === hero.firstOpen ? 'next' : ''}>
                  <span className="mk" aria-hidden>{s.done ? '✓' : i + 1}</span>
                  <span className="st">{s.t}<span className="sr">{s.done ? ' (done)' : ''}</span></span>
                  {!s.done && <Link className="btn sm" to={s.to}>{s.cta}</Link>}
                </li>
              ))}
            </ol>
          )}
          <p className="small muted">Step status comes from your local records.</p>
        </section>

        <section className="card b6">
          <h2>Deployment readiness</h2>
          {!total ? <EmptyState icon="pin" title="No sites yet" to="/sites" cta="+ Add a site" /> : (
            <>
              <div className="seg" role="img" aria-label={Object.entries(statusCount).map(([k, v]) => `${k} ${v}`).join(', ')}>
                {Object.entries(statusCount).map(([k, v]) => <i key={k} style={{ flex: v, background: SEG[k] || 'var(--accent)' }} title={`${k}: ${v}`} />)}
              </div>
              <div className="legend small">{Object.entries(statusCount).map(([k, v]) => <span key={k}><i style={{ background: SEG[k] || 'var(--accent)' }} />{k} <b className="mono">{v}</b></span>)}</div>
            </>
          )}
        </section>

        <section className="card b6">
          <h2>Sites: cutover &amp; validation</h2>
          {!total && <p className="muted small">Nothing to show until a site exists.</p>}
          {sites.slice(0, 6).map((s) => {
            const c = cutFor(s); const p = progress(c); const acc = accFor(s);
            const d = evaluateCutover({ ...c, validationAccepted: !!acc?.ok });
            return (
              <div key={s.id} className="srow">
                <div className="row spread small"><span><b className="mono">{s.siteId}</b> {s.sample && <Sample />}</span><span><Badge kind={decKind(d.decision)}>{d.decision}</Badge> <Badge kind={acc?.ok ? 'ok' : acc?.failed.length ? 'bad' : ''}>{acc ? acc.status : 'NOT STARTED'}</Badge></span></div>
                <Bar pct={p.pct} />
              </div>
            );
          })}
        </section>

        <section className="card b6">
          <h2>Recent troubleshooting cases</h2>
          {!recent.length ? <EmptyState icon="headset" title="No saved cases" to="/support" cta="Log a case">Cases you save in Field Support appear here.</EmptyState> : recent.map((c) => <div key={c.id} className="small crow"><b className="mono">{c.siteId}</b> {(c.issue || '').slice(0, 60)} <span className="muted">{fmtDate(c.updatedAt)}</span></div>)}
        </section>

        <section className="card b6">
          <h2>Quick access</h2>
          <Row to="/templates" ico="code" title="Configuration templates" sub="access, trunk, VLAN, SNMP, NTP" />
          <Row to="/commands" ico="terminal" title="Network commands" sub="Cisco, Junos, Aruba, Linux, Windows" />
          <Row to="/automation" ico="bot" title="Automation" sub="read-only Python & Ansible" />
          <Row to="/tools" ico="calc" title="Engineering tools" sub="subnet, dBm, VLAN planner" />
        </section>
      </div>
    </>
  );
}
