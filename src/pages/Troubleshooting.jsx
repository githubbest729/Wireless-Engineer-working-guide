import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TROUBLESHOOTING } from '../data/troubleshooting.js';
import { List, Code, Alert, CopyButton } from '../components/ui.jsx';
import { useStore } from '../lib/util.js';
import { Link } from 'react-router-dom';

export default function Troubleshooting() {
  const [sp] = useSearchParams();
  const openId = sp.get('open');
  const [q, setQ] = useState('');
  const { items: notes } = useStore('notes');
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const items = TROUBLESHOOTING.filter((t) => { const h = JSON.stringify(t).toLowerCase(); return terms.every((x) => h.includes(x)); });
  const mine = terms.length ? notes.filter((n) => n.category === 'Troubleshooting' && terms.every((x) => JSON.stringify(n).toLowerCase().includes(x))) : [];
  return (
    <>
      <h1>Troubleshooting Knowledge Base</h1>
      <Alert kind="warn">Work from Layer 1 upward and change one thing at a time. Commands are examples labelled by platform. Confirm syntax for your device and OS version.</Alert>
      <input type="search" placeholder="Search symptoms, causes, commands (e.g. dhcp, crc, poe)…" aria-label="Search troubleshooting" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: '100%', maxWidth: 520, marginBottom: 10 }} />
      <p className="muted small">{items.length} of {TROUBLESHOOTING.length} guides</p>
      {items.map((t) => (
        <details key={t.id} open={openId === t.id}>
          <summary>{t.category}</summary>
          <div>
            <h3>Symptoms</h3><List items={t.symptoms} />
            <h3>Possible causes</h3><List items={t.causes} />
            <h3>Diagnostic sequence</h3><ol className="tight">{t.sequence.map((s, i) => <li key={i}>{s}</li>)}</ol>
            <h3>Commands</h3><Code>{t.commands.join('\n')}</Code>
            <div className="row"><CopyButton text={t.commands.join('\n')} label="Copy commands" /></div>
            <h3>Expected output</h3><p>{t.expected}</p>
            <h3>Interpretation</h3><p>{t.interpretation}</p>
            <h3>Corrective actions</h3><List items={t.fixes} />
            <h3>Escalation conditions</h3><p>{t.escalate}</p>
            {t.notes && (<><h3>Resolution notes</h3><p>{t.notes}</p></>)}
          </div>
        </details>
      ))}
      {mine.length > 0 && (<><h2>Your troubleshooting notes</h2>{mine.map((n) => <div className="card" key={n.id}><b>{n.title}</b><p>{n.body}</p></div>)}</>)}
      <p className="small muted">Record your own findings in <Link to="/notes">Engineering Notes</Link> using the category “Troubleshooting”.</p>
    </>
  );
}
