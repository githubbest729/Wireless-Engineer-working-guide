import { useEffect, useRef, useState } from 'react';
import { exportAll, importAll, validateBackup, removeSamples, clearAll, kvSet, kvGet, APP_VERSION, DB_VERSION } from '../lib/db.js';
import { seedSampleData } from '../data/sampleData.js';
import { download, readFileText, today, fmtDate, useKV } from '../lib/util.js';
import { useOnline, useInstall } from '../lib/pwa.js';
import { Alert, Badge, useUI } from '../components/ui.jsx';

export default function Settings() {
  const { confirm, toast } = useUI();
  const online = useOnline();
  const install = useInstall();
  const lastBackup = useKV('lastBackupAt', null);
  const fileRef = useRef();
  const [pending, setPending] = useState(null); // { data, check }
  const [theme, setTheme] = useState(localStorage.getItem('weg-theme') || 'dark');
  const [est, setEst] = useState(null);
  const [persisted, setPersisted] = useState(null);

  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setEst(e)).catch(() => {});
    navigator.storage?.persisted?.().then(setPersisted).catch(() => {});
  }, []);

  const applyTheme = (t) => { setTheme(t); localStorage.setItem('weg-theme', t); document.documentElement.setAttribute('data-theme', t); };

  const doExport = async () => {
    const data = await exportAll();
    download(`wireless-guide-backup-${today()}.json`, JSON.stringify(data, null, 2), 'application/json');
    toast('Backup downloaded');
  };

  const pickFile = async (file) => {
    try {
      const data = JSON.parse(await readFileText(file));
      setPending({ data, check: validateBackup(data), name: file.name });
    } catch { toast('File is not valid JSON'); }
  };

  const doImport = async (mode) => {
    const msg = mode === 'replace' ? 'REPLACE all current data with this backup? Existing records will be deleted.' : 'Merge this backup into your current data? Records with the same ID will be overwritten.';
    if (!(await confirm(msg, { okLabel: mode === 'replace' ? 'Replace all' : 'Merge', danger: mode === 'replace' }))) return;
    try {
      const r = await importAll(pending.data, mode);
      toast(`Imported ${r.imported} record(s)${r.duplicates ? `, ${r.duplicates} duplicate ID(s) overwritten` : ''}`);
      setPending(null);
    } catch (e) { toast('Import failed: ' + e.message); }
  };

  return (
    <>
      <h1>Settings</h1>
      <div className="grid g2">
        <div className="card">
          <h2>Appearance</h2>
          <div className="row"><button className={theme === 'dark' ? 'primary' : ''} onClick={() => applyTheme('dark')}>Dark</button><button className={theme === 'light' ? 'primary' : ''} onClick={() => applyTheme('light')}>Light</button></div>
        </div>
        <div className="card">
          <h2>App status</h2>
          <p>Version: <b>{APP_VERSION}</b> · data schema v{DB_VERSION}</p>
          <p>Connection: <Badge kind={online ? 'ok' : 'warn'}>{online ? 'Online' : 'Offline'}</Badge> <span className="small muted">(browser-reported; the app works offline either way)</span></p>
          <p>Installed as app: <Badge kind={install.installed ? 'ok' : ''}>{install.installed ? 'Yes' : 'No'}</Badge></p>
          {!install.installed && install.canPrompt && <button className="primary" onClick={install.prompt}>Install app</button>}
          {!install.installed && !install.canPrompt && <p className="small muted">Use your browser’s “Install app” / “Add to Home Screen” option (iOS: Share → Add to Home Screen).</p>}
          {est && <p className="small muted">Browser storage used: {(est.usage / 1048576).toFixed(2)} MB of {(est.quota / 1048576).toFixed(0)} MB quota{persisted !== null && ` · persistent storage: ${persisted ? 'granted' : 'not granted'}`}</p>}
          {persisted === false && navigator.storage?.persist && <button onClick={async () => setPersisted(await navigator.storage.persist())}>Request persistent storage</button>}
        </div>
      </div>

      <div className="card">
        <h2>Backup and restore</h2>
        <Alert kind="warn">Your data exists only in this browser. Clearing site data, uninstalling, or switching browsers deletes it. Export backups regularly.</Alert>
        <p>Last backup: <b>{lastBackup ? fmtDate(lastBackup) : 'never'}</b></p>
        <div className="row">
          <button className="primary" onClick={doExport}>Export backup (JSON)</button>
          <button onClick={() => fileRef.current.click()}>Import backup…</button>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => { if (e.target.files[0]) pickFile(e.target.files[0]); e.target.value = ''; }} />
        </div>
        {pending && (
          <div style={{ marginTop: 12 }}>
            <h3>Import preview: {pending.name}</h3>
            {pending.check.ok ? (
              <>
                <Alert kind="ok">Backup is valid. Records: {Object.entries(pending.check.counts).map(([k, v]) => `${k} ${v}`).join(', ')}</Alert>
                <div className="row"><button className="primary" onClick={() => doImport('merge')}>Merge into current data</button><button className="danger" onClick={() => doImport('replace')}>Replace all data</button><button onClick={() => setPending(null)}>Cancel</button></div>
              </>
            ) : (
              <><Alert kind="bad"><b>Cannot import:</b><ul className="tight">{pending.check.errors.map((e) => <li key={e}>{e}</li>)}</ul></Alert><button onClick={() => setPending(null)}>Close</button></>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <h2>Data management</h2>
        <div className="row">
          <button onClick={async () => { if (await confirm('Remove all sample records? Your own records are kept.', { okLabel: 'Remove samples' })) { await removeSamples(); toast('Sample data removed'); } }}>Remove sample data</button>
          <button onClick={async () => { if (await confirm('Remove existing sample records and reload fresh sample data?', { okLabel: 'Reset samples', danger: false })) { await removeSamples(); await kvSet('seeded', false); await seedSampleData(); toast('Sample data reset'); } }}>Reset sample data</button>
          <button className="danger" onClick={async () => {
            if (!(await confirm('Delete ALL application data (sites, assets, notes, checklists, templates, settings)? This cannot be undone. Export a backup first.', { okLabel: 'Continue' }))) return;
            if (!(await confirm('Final confirmation: permanently erase everything stored by this app in this browser?', { okLabel: 'Erase everything' }))) return;
            await clearAll(); await kvSet('seeded', true); toast('All data cleared');
          }}>Clear all application data</button>
        </div>
        <p className="small muted">Sample records are marked “sample” and use documentation-only addresses (RFC 5737 / RFC 7042). Records you edit and save become your own and are kept when removing samples.</p>
      </div>

      <div className="card">
        <h2>Privacy and safety</h2>
        <ul className="tight">
          <li>No telemetry, analytics or external requests. Everything runs and is stored locally.</li>
          <li>The app never scans networks or configures devices.</li>
          <li>Do not store passwords, tokens or SNMP/RADIUS secrets in any field.</li>
        </ul>
      </div>
    </>
  );
}
