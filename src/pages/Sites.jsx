import { useState, useRef } from 'react';
import { useStore, download, esc, kvTable, printReport, reportShell, readFileText, today, useKV } from '../lib/util.js';
import { kvSet, bulkPut } from '../lib/db.js';
import { isIPv4, isMac, isVlan, normalizeMac } from '../lib/net.js';
import { objectsToCSV, csvToObjects } from '../lib/csv.js';
import { TextField, AreaField, SelectField, Badge, Sample, LocalNote, Alert, Tabs, CopyButton, useUI } from '../components/ui.jsx';

export const SITE_FIELDS = [
  ['siteId', 'Site ID'], ['siteName', 'Site name'], ['location', 'Site address / location'], ['siteType', 'Site type'],
  ['deployDate', 'Deployment date'], ['technician', 'Technician name'], ['remoteEngineer', 'Remote support engineer'],
  ['equipModel', 'Equipment model'], ['serial', 'Equipment serial number'], ['mac', 'MAC address'], ['mgmtIp', 'Management IP address'],
  ['vlan', 'VLAN ID'], ['switchHost', 'Switch hostname'], ['switchPort', 'Switch port'], ['apHost', 'AP hostname'], ['apLocation', 'AP location'],
  ['ssid', 'SSID information'], ['uplink', 'Uplink details'], ['media', 'Fiber or copper'], ['rack', 'Rack / cabinet details'],
  ['power', 'Power source'], ['notes', 'Configuration notes'], ['status', 'Deployment status'],
];
export const STATUSES = ['Planned', 'Staged', 'In progress', 'Cutover complete', 'Validated', 'Accepted', 'On hold', 'Rolled back'];
const EMPTY = { siteId: '', siteName: '', location: '', siteType: 'Branch', deployDate: today(), technician: '', remoteEngineer: '', equipModel: '', serial: '', mac: '', mgmtIp: '', vlan: '', switchHost: '', switchPort: '', apHost: '', apLocation: '', ssid: '', uplink: '', media: 'Copper', rack: '', power: '', notes: '', status: 'Planned' };

export function validateSite(s, all) {
  const e = {};
  if (!s.siteId.trim()) e.siteId = 'Required';
  else if (all.some((x) => x.id !== s.id && x.siteId.trim().toLowerCase() === s.siteId.trim().toLowerCase())) e.siteId = 'Site ID already exists';
  if (!s.siteName.trim()) e.siteName = 'Required';
  if (s.mgmtIp && !isIPv4(s.mgmtIp)) e.mgmtIp = 'Invalid IPv4 address';
  if (s.mac && !isMac(s.mac)) e.mac = 'Invalid MAC (12 hex digits)';
  if (s.vlan && !isVlan(s.vlan)) e.vlan = 'VLAN must be 1-4094';
  return e;
}

const DEFAULT_TEMPLATE = `# Site Deployment Report: {{siteId}} - {{siteName}}

Location: {{location}}
Type: {{siteType}} | Status: {{status}} | Date: {{deployDate}}
Technician: {{technician}} | Remote engineer: {{remoteEngineer}}

## Equipment
Model: {{equipModel}}  Serial: {{serial}}  MAC: {{mac}}
Management IP: {{mgmtIp}}  VLAN: {{vlan}}

## Connectivity
Switch: {{switchHost}} port {{switchPort}}
AP: {{apHost}} ({{apLocation}})
SSID: {{ssid}}
Uplink: {{uplink}} ({{media}})
Rack: {{rack}}  Power: {{power}}

## Notes
{{notes}}
`;

const fill = (tpl, s) => tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => s[k] ?? '');

export default function Sites() {
  const { items, save, remove } = useStore('sites');
  const { confirm, toast } = useUI();
  const [tab, setTab] = useState('list');
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [q, setQ] = useState('');
  const tpl = useKV('siteTemplate', DEFAULT_TEMPLATE);
  const [tplDraft, setTplDraft] = useState(null);
  const fileRef = useRef();

  const filtered = items.filter((s) => !q || JSON.stringify(s).toLowerCase().includes(q.toLowerCase()));
  const startNew = () => { setForm({ ...EMPTY }); setErrors({}); setTab('edit'); };
  const edit = (s) => { setForm({ ...s }); setErrors({}); setTab('edit'); };
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    const normalized = { ...form, mac: form.mac ? normalizeMac(form.mac) : '' };
    // Saving through the form marks a record as the user's own (sample:false) so "Remove sample data" keeps it.
    const er = validateSite(normalized, items);
    setErrors(er);
    if (Object.keys(er).length) return;
    await save({ ...normalized, sample: false });
    toast('Site saved');
    setForm(null); setTab('list');
  };

  const report = (s) => `<h1>Site Deployment Report</h1>${kvTable(s, Object.fromEntries(SITE_FIELDS))}`;
  const exportCsv = () => download(`sites-${today()}.csv`, objectsToCSV(items, SITE_FIELDS.map((f) => f[0])), 'text/csv');
  const exportJson = () => download(`sites-${today()}.json`, JSON.stringify(items, null, 2), 'application/json');
  const importCsv = async (file) => {
    const rows = csvToObjects(await readFileText(file));
    const good = [], bad = [];
    rows.forEach((r, i) => {
      const s = { ...EMPTY, ...r };
      const er = validateSite(s, [...items, ...good]);
      Object.keys(er).length ? bad.push(`Row ${i + 2}: ${Object.values(er).join(', ')}`) : good.push(s);
    });
    if (bad.length && !(await confirm(`${bad.length} row(s) have problems and will be skipped:\n${bad.slice(0, 6).join('\n')}\n\nImport the ${good.length} valid row(s)?`, { danger: false, okLabel: 'Import valid rows' }))) return;
    await bulkPut('sites', good.map((g) => ({ ...g, id: undefined })));
    toast(`Imported ${good.length} site(s)`);
  };

  return (
    <>
      <h1>Site Deployment Documentation</h1>
      <LocalNote />
      <Tabs value={tab} onChange={setTab} tabs={[['list', `Sites (${items.length})`], ['edit', form ? 'Edit site' : 'New site'], ['template', 'Report template']]} />

      {tab === 'list' && (
        <>
          <div className="row no-print" style={{ marginBottom: 10 }}>
            <button className="primary" onClick={startNew}>+ New site</button>
            <input type="search" placeholder="Search sites…" aria-label="Search sites" value={q} onChange={(e) => setQ(e.target.value)} />
            <button onClick={exportCsv} disabled={!items.length}>Export CSV</button>
            <button onClick={exportJson} disabled={!items.length}>Export JSON</button>
            <button onClick={() => fileRef.current.click()}>Import CSV</button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => { if (e.target.files[0]) importCsv(e.target.files[0]); e.target.value = ''; }} />
          </div>
          {!filtered.length && <div className="card">No sites yet. Create one with “New site”.</div>}
          <div className="grid g2">
            {filtered.map((s) => (
              <div className="card" key={s.id}>
                <div className="row spread"><b>{s.siteId}</b><span>{s.sample && <Sample />} <Badge kind={s.status === 'Accepted' || s.status === 'Validated' ? 'ok' : s.status === 'On hold' || s.status === 'Rolled back' ? 'bad' : ''}>{s.status}</Badge></span></div>
                <div>{s.siteName}</div>
                <div className="muted small">{s.location} · {s.equipModel || 'no model'} · {s.mgmtIp || 'no IP'}</div>
                <div className="row no-print" style={{ marginTop: 8 }}>
                  <button onClick={() => edit(s)}>Edit</button>
                  <button onClick={() => printReport(`Site ${s.siteId}`, report(s))}>Print report</button>
                  <button onClick={() => download(`site-${s.siteId}.html`, reportShell(`Site ${s.siteId}`, report(s)), 'text/html')}>HTML</button>
                  <button onClick={() => download(`site-${s.siteId}.md`, fill(tpl, s), 'text/markdown')}>Markdown</button>
                  <button className="danger" onClick={async () => { if (await confirm(`Delete site ${s.siteId}? This cannot be undone.`, { okLabel: 'Delete' })) { await remove(s.id); toast('Site deleted'); } }}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'edit' && (form ? (
        <form onSubmit={submit} className="card">
          <div className="grid g3">
            <TextField label="Site ID *" value={form.siteId} onChange={set('siteId')} error={errors.siteId} />
            <TextField label="Site name *" value={form.siteName} onChange={set('siteName')} error={errors.siteName} />
            <TextField label="Site address / location" value={form.location} onChange={set('location')} />
            <SelectField label="Site type" value={form.siteType} onChange={set('siteType')} options={['Branch', 'Campus', 'Warehouse', 'Retail', 'Data closet', 'Outdoor', 'Other']} />
            <TextField label="Deployment date" type="date" value={form.deployDate} onChange={set('deployDate')} />
            <TextField label="Technician name" value={form.technician} onChange={set('technician')} />
            <TextField label="Remote support engineer" value={form.remoteEngineer} onChange={set('remoteEngineer')} />
            <TextField label="Equipment model" value={form.equipModel} onChange={set('equipModel')} />
            <TextField label="Equipment serial number" value={form.serial} onChange={set('serial')} />
            <TextField label="MAC address" value={form.mac} onChange={set('mac')} error={errors.mac} placeholder="00:00:5e:00:53:01" />
            <TextField label="Management IP address" value={form.mgmtIp} onChange={set('mgmtIp')} error={errors.mgmtIp} placeholder="192.0.2.10" />
            <TextField label="VLAN ID" value={form.vlan} onChange={set('vlan')} error={errors.vlan} />
            <TextField label="Switch hostname" value={form.switchHost} onChange={set('switchHost')} />
            <TextField label="Switch port" value={form.switchPort} onChange={set('switchPort')} />
            <TextField label="AP hostname" value={form.apHost} onChange={set('apHost')} />
            <TextField label="AP location" value={form.apLocation} onChange={set('apLocation')} />
            <TextField label="SSID information (no passwords)" value={form.ssid} onChange={set('ssid')} />
            <TextField label="Uplink details" value={form.uplink} onChange={set('uplink')} />
            <SelectField label="Fiber or copper" value={form.media} onChange={set('media')} options={['Copper', 'Fiber', 'Both']} />
            <TextField label="Rack / cabinet details" value={form.rack} onChange={set('rack')} />
            <TextField label="Power source" value={form.power} onChange={set('power')} />
            <SelectField label="Deployment status" value={form.status} onChange={set('status')} options={STATUSES} />
            <AreaField label="Configuration notes (do not enter passwords)" value={form.notes} onChange={set('notes')} />
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="primary" type="submit">Save site</button>
            <button type="button" onClick={() => { setForm(null); setTab('list'); }}>Cancel</button>
          </div>
        </form>
      ) : <div className="card">Pick “New site” or Edit a site from the list.</div>)}

      {tab === 'template' && (
        <div className="card">
          <p>Edit the Markdown report template. Use <code>{'{{fieldName}}'}</code> variables: {SITE_FIELDS.map((f) => f[0]).join(', ')}. The template is used by each site’s “Markdown” download.</p>
          <textarea rows={18} className="mono" aria-label="Report template" value={tplDraft ?? tpl} onChange={(e) => setTplDraft(e.target.value)} />
          <div className="row" style={{ marginTop: 8 }}>
            <button className="primary" onClick={async () => { await kvSet('siteTemplate', tplDraft ?? tpl); setTplDraft(null); toast('Template saved'); }}>Save template</button>
            <button onClick={async () => { await kvSet('siteTemplate', DEFAULT_TEMPLATE); setTplDraft(null); }}>Reset to default</button>
            <CopyButton text={tplDraft ?? tpl} />
          </div>
          <Alert kind="info">Do not record passwords, keys or SNMP secrets in site records.</Alert>
        </div>
      )}
    </>
  );
}
