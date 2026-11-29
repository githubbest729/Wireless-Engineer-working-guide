import { useSearchParams } from 'react-router-dom';
import { SOPS } from '../data/sops.js';
import { List, Alert, CopyButton } from '../components/ui.jsx';
import { download } from '../lib/util.js';

const toMd = (s) => `# ${s.title}\n\n**Objective:** ${s.objective}\n\n**Scope:** ${s.scope}\n\n## Prerequisites\n${s.prereq.map((x) => `- ${x}`).join('\n')}\n\n## Required tools\n${s.tools.map((x) => `- ${x}`).join('\n')}\n\n## Procedure\n${s.steps.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n## Verification\n${s.verify.map((x) => `- ${x}`).join('\n')}\n\n## Risks\n${s.risks.map((x) => `- ${x}`).join('\n')}\n\n## Rollback\n${s.rollback}\n\n## Documentation requirements\n${s.docs.map((x) => `- ${x}`).join('\n')}\n`;

export default function SOPs() {
  const [sp] = useSearchParams();
  const openId = sp.get('open');
  return (
    <>
      <h1>Engineering SOP Library</h1>
      <Alert kind="info">Generic engineering SOPs, not any employer's internal procedure. Adapt them to the actual company process, change control and tooling.</Alert>
      {SOPS.map((s) => (
        <details key={s.id} open={openId === s.id}>
          <summary>{s.title}</summary>
          <div>
            <p><b>Objective:</b> {s.objective}</p>
            <p><b>Scope:</b> {s.scope}</p>
            <h3>Prerequisites</h3><List items={s.prereq} />
            <h3>Required tools</h3><List items={s.tools} />
            <h3>Procedure</h3><ol className="tight">{s.steps.map((x, i) => <li key={i}>{x}</li>)}</ol>
            <h3>Verification</h3><List items={s.verify} />
            <h3>Risks</h3><List items={s.risks} />
            <h3>Rollback</h3><p>{s.rollback}</p>
            <h3>Documentation requirements</h3><List items={s.docs} />
            <div className="row no-print"><CopyButton text={toMd(s)} label="Copy as Markdown" /><button onClick={() => download(`${s.id}.md`, toMd(s), 'text/markdown')}>Download .md</button><button onClick={() => window.print()}>Print</button></div>
          </div>
        </details>
      ))}
    </>
  );
}
