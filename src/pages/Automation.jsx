import { useSearchParams } from 'react-router-dom';
import { AUTOMATION_TOPICS, SCRIPTS } from '../data/automation.js';
import { Alert, Badge, Code, CopyButton } from '../components/ui.jsx';
import { download } from '../lib/util.js';

export default function Automation() {
  const [sp] = useSearchParams();
  const openId = sp.get('open');
  return (
    <>
      <h1>Network Automation</h1>
      <Alert kind="bad"><b>Safety rules.</b> This module never runs anything for you. Every example is offline or read-only. Never run a script that changes configuration without review, approval, a lab test and a rollback path. Never hard-code or commit credentials. Run scripts only against devices you are authorised to manage.</Alert>
      <h2>Concepts</h2>
      {AUTOMATION_TOPICS.map((t) => (
        <details key={t.title}><summary>{t.title}</summary><div><p>{t.body}</p></div></details>
      ))}
      <h2>Example scripts</h2>
      <p className="muted small">Copy to your own machine. They are templates: adapt file and column names.</p>
      {SCRIPTS.map((s) => (
        <details key={s.id} open={openId === s.id}>
          <summary>{s.title} <Badge kind={s.mode.startsWith('Offline') ? 'ok' : 'warn'}>{s.mode}</Badge></summary>
          <div>
            <p>{s.explain}</p>
            <Code>{s.code}</Code>
            <div className="row"><CopyButton text={s.code} label="Copy code" /><button onClick={() => download(`${s.id}.${s.id === 'ansible' ? 'yml' : 'py'}`, s.code)}>Download</button></div>
            <p className="small muted"><b>Safe execution:</b> run in a Python virtual environment, review the code first, test on sample data, and check output before trusting it.</p>
          </div>
        </details>
      ))}
    </>
  );
}
