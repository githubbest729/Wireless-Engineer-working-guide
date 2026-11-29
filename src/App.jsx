import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useOnline } from './lib/pwa.js';
import { seedSampleData } from './data/sampleData.js';
import { kvGet } from './lib/db.js';
import { searchContent } from './lib/search.js';
import { Badge } from './components/ui.jsx';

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

export const NAV = [
  ['/', 'Dashboard', '🏠'], ['/fundamentals', 'Fundamentals', '📘'], ['/sites', 'Site Documentation', '📍'],
  ['/topology', 'Topology & Port Maps', '🕸️'], ['/cutover', 'Cutover Operations', '🔁'], ['/support', 'Field Support', '🎧'],
  ['/validation', 'Validation & Acceptance', '✅'], ['/troubleshooting', 'Troubleshooting', '🛠️'], ['/commands', 'Command Reference', '⌨️'],
  ['/ipam', 'IPAM & Assets', '🗂️'], ['/templates', 'Configuration Templates', '🧩'], ['/automation', 'Network Automation', '🤖'],
  ['/sops', 'SOP Library', '📋'], ['/notes', 'Engineering Notes', '📝'], ['/tools', 'Engineering Tools', '🧮'], ['/settings', 'Settings', '⚙️'],
];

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
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('weg-theme') || 'dark');
  const [q, setQ] = useState('');
  const [reminder, setReminder] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  const { needRefresh: [needRefresh], offlineReady: [offlineReady, setOfflineReady], updateServiceWorker } = useRegisterSW();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('weg-theme', theme);
  }, [theme]);
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => {
    seedSampleData().catch(() => {});
    // Backup reminder: 14 days since last export (or never, once the user has created data).
    kvGet('lastBackupAt', null).then((t) => {
      const days = t ? (Date.now() - new Date(t).getTime()) / 864e5 : Infinity;
      setReminder(days > 14);
    }).catch(() => {});
  }, []);
  useEffect(() => {
    const h = () => kvGet('lastBackupAt', null).then((t) => setReminder(!t || (Date.now() - new Date(t).getTime()) / 864e5 > 14));
    window.addEventListener('weg:change', h);
    return () => window.removeEventListener('weg:change', h);
  }, []);

  return (
    <div className="app">
      <aside className={`side ${open ? 'open' : ''}`} aria-label="Primary">
        <div className="brand"><img src={import.meta.env.BASE_URL + 'icons/icon-192.png'} width="28" height="28" alt="" /> Wireless Engineer Guide</div>
        <nav>
          {NAV.map(([to, label, ico]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}><span aria-hidden>{ico}</span>{label}</NavLink>
          ))}
        </nav>
        <div className="foot">v1.0.0 · local-first · no telemetry</div>
      </aside>
      <div className={`scrim ${open ? 'open' : ''}`} onClick={() => setOpen(false)} />
      <div className="main">
        {needRefresh && (
          <div className="banner" role="status">
            <b>Update available.</b> Finish what you are doing, then apply. The page reloads when you click Update.
            <button className="primary" onClick={() => updateServiceWorker(true)}>Update now</button>
          </div>
        )}
        {offlineReady && (
          <div className="banner" role="status">App is cached and ready to work offline. <button onClick={() => setOfflineReady(false)}>Dismiss</button></div>
        )}
        <header className="top">
          <button className="menu-btn" aria-label="Open menu" onClick={() => setOpen(true)}>☰</button>
          <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`); }} role="search">
            <input type="search" placeholder="Search guides, commands, SOPs…" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
          <span className="status" title={online ? 'Browser reports a network connection' : 'No connection: app works offline'}><span className={`dot ${online ? '' : 'off'}`} />{online ? 'Online' : 'Offline'}</span>
          <button aria-label="Toggle theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '☀️' : '🌙'}</button>
        </header>
        {reminder && (
          <div className="banner"><span>Backup reminder: your data lives only in this browser.</span><Link to="/settings">Export a backup</Link></div>
        )}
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
    </div>
  );
}
