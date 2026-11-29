import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { COMMANDS, PLATFORMS } from '../data/commands.js';
import { Alert, Badge, Code, CopyButton } from '../components/ui.jsx';

export default function Commands() {
  const [sp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') || '');
  const [plat, setPlat] = useState('All');
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = COMMANDS.filter((c) => (plat === 'All' || c.platform === plat) && terms.every((t) => JSON.stringify(c).toLowerCase().includes(t)));
  return (
    <>
      <h1>Network Command Reference</h1>
      <Alert kind="warn"><b>Syntax is platform specific.</b> A command that works on one vendor or OS version may not exist, or may behave differently, on another. Each entry shows its platform. Always verify before use on production devices.</Alert>
      <div className="row" style={{ marginBottom: 10 }}>
        <input type="search" placeholder="Search commands…" aria-label="Search commands" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
        <select aria-label="Platform" value={plat} onChange={(e) => setPlat(e.target.value)}>
          <option>All</option>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}
        </select>
      </div>
      <p className="muted small">{list.length} command(s)</p>
      {list.map((c, i) => (
        <details key={c.platform + c.cmd + i}>
          <summary><code>{c.cmd}</code> <Badge>{c.platform}</Badge></summary>
          <div>
            <p><b>Purpose:</b> {c.purpose}</p>
            <b>Example</b><Code>{c.example}</Code>
            <div className="row"><CopyButton text={c.example} label="Copy example" /></div>
            <p><b>Expected output (illustrative):</b> <span className="mono">{c.expected}</span></p>
            <p><b>How to interpret:</b> {c.interpret}</p>
            <p><b>Troubleshooting relevance:</b> {c.relevance}</p>
          </div>
        </details>
      ))}
    </>
  );
}
