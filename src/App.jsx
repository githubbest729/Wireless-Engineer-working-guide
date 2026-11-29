import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useOnline } from './lib/pwa.js';
import { seedSampleData } from './data/sampleData.js';
import { kvGet } from './lib/db.js';
import { searchContent } from './lib/search.js';
import { Badge, useUI } from './components/ui.jsx';
import CommandPalette from './components/CommandPalette.jsx';
import { useStore } from './lib/util.js';
import { useActiveSite, setActiveSite } from './lib/activeSite.js';

import Dashboard from './pages/Dashboard.jsx';
import Fundamentals from './pages/Fundamentals.jsx';
import Sites from './pages/Sites.jsx';
import Topology from './pages/Topology.jsx';
import Cutover from './pages/Cutover.jsx';
import FieldSupport from './pages/FieldSupport.jsx';
import Validation from './pages/Validation.jsx';
import Troubleshooting from './pages/Troubleshooting.jsx';
import Commands from './pages/Commands.jsx';
import IPAM from './pages/IPAM.jsx';
import Templates from './pages/Templates.jsx';
import Automation from './pages/Automation.jsx';
import SOPs from './pages/SOPs.jsx';
import Notes from './pages/Notes.jsx';
import Tools from './pages/Tools.jsx';
import Settings from './pages/Settings.jsx';

// Grouped navigation: daily field tools first, reference material last.
export const GROUPS = [
  ['Field Ops', [['/', 'Dashboard', '🏠'], ['/sites', 'Site Documentation', '📍'], ['/cutover', 'Cutover Operations', '🔁'], ['/support', 'Field Support', '🎧'], ['/validation', 'Validation & Acceptance', '✅'], ['/topology', 'Topology & Port Maps', '🕸️']]],
  ['Network Tools', [['/ipam', 'IPAM & Assets', '🗂️'], ['/templates', 'Configuration Templates', '🧩'], ['/commands', 'Command Reference', '⌨️'], ['/tools', 'Engineering Tools', '🧮'], ['/automation', 'Network Automation', '🤖']]],
  ['Reference', [['/troubleshooting', 'Troubleshooting', '🛠️'], ['/fundamentals', 'Fundamentals', '📘'], ['/sops', 'SOP Library', '📋'], ['/notes', 'Engineering Notes', '📝'], ['/settings', 'Settings', '⚙️']]],
];
export const NAV = GROUPS.flatMap(([, l]) => l);
const BOTTOM = [['/', 'Home', '🏠'], ['/cutover', 'Cutover', '🔁'], ['/ipam', 'IPAM', '🗂️'], ['/commands', 'Commands', '⌨️']];
const GO_KEYS = { d: '/', s: '/sites', c: '/cutover', f: '/support', v: '/validation', i: '/ipam', m: '/commands', t: '/tools', n: '/notes', r: '/troubleshooting' };

const lsGet = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };

function SearchPage() {
  const [sp] = useSearchParams();
  const q = sp.get('q') || '';
  const res = searchContent(q);
  return (
    <>
      <h1>Search: “{q}”</h1>
      <p className="muted small">Searches bundled guides, commands, SOPs, templates and checklists. Your own records are searched in their modules.</p>
      {!res.length && <div className="card">No results. Try fewer or different words.</div>}
      {res.map((r, i) => (
        <div className="card" key={i}>
          <Badge>{r.type}</Badge> <Link to={r.route}>{r.title}</Link>
        </div>
      ))}
    </>
  );
}

export default function App() {
  const online = useOnline();
  const { toast, confirm } = useUI();
  const [open, setOpen] = useState(false); // mobile drawer
  const [collapsed, setCollapsed] = useState(() => lsGet('weg-collapsed', '0') === '1');
  const [field, setField] = useState(() => lsGet('weg-field', '0') === '1');
  const [theme, setTheme] = useState(() => lsGet('weg-theme', 'dark'));
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const [reminder, setReminder] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  const { items: sites } = useStore('sites');
  const activeId = useActiveSite();
  const { needRefresh: [needRefresh], offlineReady: [offlineReady, setOfflineReady], updateServiceWorker } = useRegisterSW();

  useEffect(() => { document.documentElement.setAttribute('data-theme', theme); lsSet('weg-theme', theme); }, [theme]);
  useEffect(() => { document.documentElement.toggleAttribute('data-field', field); lsSet('weg-field', field ? '1' : '0'); }, [field]);
  useEffect(() => { lsSet('weg-collapsed', collapsed ? '1' : '0'); }, [collapsed]);
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  // "Cached for offline" is transient information: a 4 second toast, not a banner.
  useEffect(() => { if (offlineReady) { toast('App cached: ready to work offline', 4000); setOfflineReady(false); } }, [offlineReady]); // eslint-disable-line
  useEffect(() => {
    seedSampleData().catch(() => {});
    const check = () => kvGet('lastBackupAt', null).then((t) => setReminder(!t || (Date.now() - new Date(t).getTime()) / 864e5 > 14)).catch(() => {});
    check();
    window.addEventListener('weg:change', check);
    return () => window.removeEventListener('weg:change', check);
  }, []);

  // Keyboard shortcuts: Ctrl/Cmd+K or / palette, ? help, "g" then a letter to go to a page.
  useEffect(() => {
    let g = 0;
    const h = (e) => {
      const t = e.target; const typing = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((v) => !v); return; }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') { e.preventDefault(); setPalette(true); }
      else if (e.key === '?') setHelp((v) => !v);
      else if (e.key === 'Escape') setHelp(false);
      else if (g && Date.now() - g < 1500 && GO_KEYS[e.key]) { nav(GO_KEYS[e.key]); g = 0; }
      else if (e.key === 'g') g = Date.now();
      else g = 0;
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [nav]);

  const applyUpdate = async () => {
    if (await confirm('Reload now to install the update? Save any open form first: unsaved edits would be lost.', { title: 'Update ready', danger: false, okLabel: 'Reload & update' })) updateServiceWorker(true);
  };
  const side = (to, label, ico) => (
    <NavLink key={to} to={to} end={to === '/'} title={collapsed ? label : undefined} className={({ isActive }) => (isActive ? 'active' : '')}><span className="ico" aria-hidden>{ico}</span><span className="lbl">{label}</span></NavLink>
  );

  return (
    <div className={`app ${collapsed ? 'collapsed' : ''}`}>
      <aside className={`side ${open ? 'open' : ''}`} aria-label="Primary">
        <div className="brand"><img src={import.meta.env.BASE_URL + 'icons/icon-192.png'} width="28" height="28" alt="" /><span className="lbl">Wireless Engineer Guide</span></div>
        <nav>
          {GROUPS.map(([g, list]) => (
            <div className="grp" key={g}><div className="grp-h lbl">{g}</div>{list.map(([to, l, i]) => side(to, l, i))}</div>
          ))}
        </nav>
        <div className="foot"><button className="collapse-btn" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? '»' : '« Collapse'}</button><span className="lbl">v1.1.0 · local-first · no telemetry</span></div>
      </aside>
      <div className={`scrim ${open ? 'open' : ''}`} onClick={() => setOpen(false)} />
      <div className="main">
        <header className="top">
          <button className="menu-btn" aria-label="Open menu" onClick={() => setOpen(true)}>☰</button>
          <button className="search-trigger" onClick={() => setPalette(true)} aria-label="Search and jump (Ctrl+K)"><span aria-hidden>🔍</span><span className="sh">Search or jump to…</span><kbd>Ctrl K</kbd></button>
          {sites.length > 0 && (
            <label className="active-site" title="Active site: used by the dashboard">
              <span className="sr">Active site</span>
              <select value={sites.some((s) => s.id === activeId) ? activeId : sites[0].id} onChange={(e) => setActiveSite(e.target.value)}>
                {sites.map((s) => <option key={s.id} value={s.id}>{s.siteId}</option>)}
              </select>
            </label>
          )}
          <span className="sp" />
          {needRefresh && <button className="pill warn" onClick={applyUpdate}>⬆<span className="pl"> Update ready</span></button>}
          {reminder && <Link className="pill warn" to="/settings" title="No backup exported in the last 14 days. Your data lives only in this browser.">💾<span className="pl"> Backup due</span></Link>}
          <span className="status" title={online ? 'Browser reports a network connection' : 'No connection: app works offline'}><span className={`dot ${online ? '' : 'off'}`} /><span className="sh">{online ? 'Online' : 'Offline'}</span></span>
          <button className={field ? 'primary' : ''} aria-pressed={field} title="Field mode: larger text and higher contrast for bright light" onClick={() => setField(!field)}>Aa</button>
          <button aria-label="Toggle theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '☀️' : '🌙'}</button>
          <button aria-label="Keyboard shortcuts" className="sh" onClick={() => setHelp(true)}>?</button>
        </header>
        <main className="content" id="main">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/fundamentals" element={<Fundamentals />} />
            <Route path="/sites" element={<Sites />} />
            <Route path="/topology" element={<Topology />} />
            <Route path="/cutover" element={<Cutover />} />
            <Route path="/support" element={<FieldSupport />} />
            <Route path="/validation" element={<Validation />} />
            <Route path="/troubleshooting" element={<Troubleshooting />} />
            <Route path="/commands" element={<Commands />} />
            <Route path="/ipam" element={<IPAM />} />
            <Route path="/templates" element={<Templates />} />
            <Route path="/automation" element={<Automation />} />
            <Route path="/sops" element={<SOPs />} />
            <Route path="/notes" element={<Notes />} />
            <Route path="/tools" element={<Tools />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="*" element={<><h1>Not found</h1><Link to="/">Back to dashboard</Link></>} />
          </Routes>
        </main>
      </div>
      <nav className="bottom" aria-label="Quick navigation">
        {BOTTOM.map(([to, l, i]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}><span aria-hidden>{i}</span>{l}</NavLink>)}
        <button onClick={() => setOpen(true)}><span aria-hidden>☰</span>More</button>
      </nav>
      <CommandPalette open={palette} onClose={() => setPalette(false)} pages={NAV} />
      {help && (
        <div className="modal-bg" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onClick={() => setHelp(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Keyboard shortcuts</h3>
            <table><tbody>
              {[['Ctrl/Cmd + K or /', 'Command palette'], ['g then d / s / c / f', 'Dashboard / Sites / Cutover / Field support'], ['g then v / i / m / t', 'Validation / IPAM / Commands / Tools'], ['g then n / r', 'Notes / Troubleshooting'], ['?', 'This help'], ['Esc', 'Close dialogs']].map(([k, v]) => <tr key={k}><td><kbd>{k}</kbd></td><td>{v}</td></tr>)}
            </tbody></table>
            <div className="row" style={{ justifyContent: 'flex-end', marginTop: 10 }}><button className="primary" onClick={() => setHelp(false)}>Close</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
