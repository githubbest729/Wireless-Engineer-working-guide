import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FUNDAMENTALS, CATEGORIES } from '../data/fundamentals.js';
import { List, Code, Alert, Badge } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';
import { ThresholdTable, ChannelVisualizer, RfConverter } from '../components/RfWidgets.jsx';
import { useKV } from '../lib/util.js';
import { kvSet } from '../lib/db.js';

/** Wrap matches of the search terms in <mark>. Terms are escaped, so user input cannot break the regex. */
function Hl({ text, terms }) {
  if (!terms.length || typeof text !== 'string') return text;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'ig');
  return text.split(re).map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p));
}
const Callout = ({ kind, title, children }) => <div className={`callout c-${kind}`}><b>{title}</b><div>{children}</div></div>;

export default function Fundamentals() {
  const [sp] = useSearchParams();
  const openId = sp.get('open');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [active, setActive] = useState('');
  const pins = useKV('pins', []);
  const pinList = Array.isArray(pins) ? pins : [];
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);

  const items = useMemo(() => FUNDAMENTALS.filter((f) => {
    if (cat === 'Pinned' ? !pinList.includes(`fund:${f.id}`) : cat !== 'All' && f.cat !== cat) return false;
    const hay = JSON.stringify(f).toLowerCase();
    return terms.every((t) => hay.includes(t));
  }), [q, cat, pins]); // eslint-disable-line

  const togglePin = (id) => kvSet('pins', pinList.includes(id) ? pinList.filter((x) => x !== id) : [...pinList, id]).then(() => window.dispatchEvent(new CustomEvent('weg:change', { detail: { store: 'kv' } })));

  // Scroll-spy for the "On this page" list.
  useEffect(() => {
    const els = items.map((f) => document.getElementById(f.id)).filter(Boolean);
    if (!els.length || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setActive(v.target.id); }, { rootMargin: '-80px 0px -65% 0px' });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [items]);
  useEffect(() => { if (openId) setTimeout(() => document.getElementById(openId)?.scrollIntoView({ block: 'start' }), 50); }, [openId]);

  const jump = (id) => { const el = document.getElementById(id); if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
  const chips = ['All', ...CATEGORIES, 'Pinned'];

  return (
    <>
      <h1>Wireless Engineer Fundamentals</h1>
      <p className="note small muted"><span aria-hidden>ⓘ</span> Practical, deployment-focused summaries. Vendor detail depends on platform and software version: check vendor documentation and your company procedure.</p>
      <div className="row" style={{ marginBottom: 10 }}>
        <input type="search" placeholder="Filter topics…" aria-label="Filter topics" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: '100%', maxWidth: 340 }} />
        <div className="chips" role="group" aria-label="Category">{chips.map((c) => <button key={c} className={`chip ${cat === c ? 'on' : ''}`} aria-pressed={cat === c} onClick={() => setCat(c)}>{c === 'Pinned' && <Icon name="star" size={14} />}{c}{c === 'Pinned' && pinList.filter((p) => p.startsWith('fund:')).length ? ` (${pinList.filter((p) => p.startsWith('fund:')).length})` : ''}</button>)}</div>
      </div>

      <div className="doc">
        <div className="doc-main">
          {(cat === 'All' || cat === 'RF & Wi-Fi') && !terms.length && <><ThresholdTable /><ChannelVisualizer /><RfConverter /></>}
          {items.map((f) => (
            <details key={f.id} open={openId === f.id || (terms.length > 0 && items.length <= 6) || undefined} id={f.id}>
              <summary>
                <span className="sum-t"><Hl text={f.title} terms={terms} /></span>
                <Badge>{f.cat}</Badge>
                <button type="button" className={`pin ${pinList.includes(`fund:${f.id}`) ? 'on' : ''}`} aria-pressed={pinList.includes(`fund:${f.id}`)} aria-label={`Pin ${f.title}`} onClick={(e) => { e.preventDefault(); togglePin(`fund:${f.id}`); }}><Icon name="star" size={16} /></button>
              </summary>
              <div>
                {f.rule && <Callout kind="rule" title="Rule of thumb">{f.rule}</Callout>}
                {f.th && <div className="ths">{f.th.map(([k, v]) => <span key={k} className="th-chip"><span className="muted">{k}</span> <b className="mono">{v}</b></span>)}</div>}
                {f.pitfall && <Callout kind="pit" title="Field pitfall">{f.pitfall}</Callout>}
                <h3>What it is</h3><p><Hl text={f.what} terms={terms} /></p>
                <h3>Why it matters</h3><p><Hl text={f.why} terms={terms} /></p>
                <h3>Use during deployment</h3><p><Hl text={f.deploy} terms={terms} /></p>
                <div className="two">
                  <div><h3>Failure symptoms</h3><List items={f.symptoms} /></div>
                  <div><h3>Troubleshooting steps</h3><ol className="tight">{f.steps.map((s, i) => <li key={i}>{s}</li>)}</ol></div>
                </div>
                <h3>Relevant commands (platform shown)</h3><Code>{f.cmds.join('\n')}</Code>
                <Callout kind="tip" title="Field technician considerations"><List items={f.field} /></Callout>
              </div>
            </details>
          ))}
          {!items.length && <p className="muted">{cat === 'Pinned' ? 'Nothing pinned yet. Use the star on a topic.' : 'No topics match.'}</p>}
        </div>
        <aside className="toc" aria-label="On this page">
          <div className="toc-h">On this page</div>
          {items.map((f) => <a key={f.id} href={`#/fundamentals?open=${f.id}`} className={active === f.id ? 'on' : ''} onClick={(e) => { e.preventDefault(); jump(f.id); }}>{f.title}</a>)}
        </aside>
      </div>
    </>
  );
}
