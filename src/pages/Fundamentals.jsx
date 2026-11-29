import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FUNDAMENTALS } from '../data/fundamentals.js';
import { List, Code, Alert } from '../components/ui.jsx';

export default function Fundamentals() {
  const [sp] = useSearchParams();
  const openId = sp.get('open');
  const [q, setQ] = useState('');
  const items = FUNDAMENTALS.filter((f) => !q || JSON.stringify(f).toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <h1>Wireless Engineer Fundamentals</h1>
      <Alert kind="info">Practical, deployment-focused summaries. Vendor-specific details depend on the platform and software version, so check the vendor documentation and your company procedure.</Alert>
      <input type="search" placeholder="Filter topics…" aria-label="Filter topics" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: '100%', maxWidth: 400, marginBottom: 10 }} />
      {items.map((f) => (
        <details key={f.id} open={openId === f.id} id={f.id}>
          <summary>{f.title}</summary>
          <div>
            <h3>What it is</h3><p>{f.what}</p>
            <h3>Why it matters</h3><p>{f.why}</p>
            <h3>How it is used during deployment</h3><p>{f.deploy}</p>
            <h3>Common failure symptoms</h3><List items={f.symptoms} />
            <h3>Troubleshooting steps</h3><ol className="tight">{f.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            <h3>Relevant commands (platform shown)</h3><Code>{f.cmds.join('\n')}</Code>
            <h3>Field technician considerations</h3><List items={f.field} />
          </div>
        </details>
      ))}
      {!items.length && <p className="muted">No topics match.</p>}
    </>
  );
}
