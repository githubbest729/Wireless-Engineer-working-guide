import { useActiveSiteRecord } from '../lib/activeSite.js';
import { useMemo, useRef, useState } from 'react';
import { useStore, download, today, readFileText } from '../lib/util.js';
import { bulkPut } from '../lib/db.js';
import { isIPv4, isMac, isVlan, normalizeMac, findDuplicates, subnetCalc, ipInCidr, macDigits, ipToInt } from '../lib/net.js';
import { objectsToCSV, csvToObjects } from '../lib/csv.js';
import { TextField, AreaField, SelectField, LocalNote, Tabs, Alert, Badge, Sample, useUI } from '../components/ui.jsx';

const COLS = ['site', 'hostname', 'type', 'manufacturer', 'model', 'serial', 'mac', 'ip', 'subnet', 'gateway', 'vlan', 'rack', 'port', 'firmware', 'installDate', 'status', 'warranty', 'notes'];
const EMPTY = Object.fromEntries(COLS.map((c) => [c, '']));
EMPTY.type = 'Access Point'; EMPTY.status = 'Planned';
const TYPES = ['Access Point', 'Switch', 'Router', 'Firewall', 'Wireless Controller', 'Media converter', 'UPS', 'Other'];
const STAT = ['Planned', 'Staged', 'Installed', 'In service', 'Faulty', 'Decommissioned'];

export function validateAsset(a) {
  const e = {};
  if (!a.site.trim()) e.site = 'Required';
  if (!a.hostname.trim()) e.hostname = 'Required';
  if (a.ip && !isIPv4(a.ip)) e.ip = 'Invalid IPv4';
  if (a.gateway && !isIPv4(a.gateway)) e.gateway = 'Invalid IPv4';
  if (a.mac && !isMac(a.mac)) e.mac = 'Invalid MAC';
  if (a.vlan && !isVlan(a.vlan)) e.vlan = 'VLAN 1-4094';
  if (a.subnet) {
    try { subnetCalc(a.subnet.includes('/') ? a.subnet : a.subnet + '/'); } catch { e.subnet = 'Use CIDR e.g. 192.0.2.0/24'; }
    if (!e.subnet && a.ip && isIPv4(a.ip) && !ipInCidr(a.ip, a.subnet)) e.ip = 'IP is outside the subnet';
  }
  if (a.gateway && a.subnet && !e.subnet && isIPv4(a.gateway) && !ipInCidr(a.gateway, a.subnet)) e.gateway = 'Gateway is outside the subnet';
  return e;
}

/** Duplicate scan across all assets for IP, MAC and serial. */
export function scanDuplicates(items) {
  return {
    ip: findDuplicates(items, 'ip', (v) => String(v).trim()),
    mac: findDuplicates(items, 'mac', (v) => macDigits(v)),
    serial: findDuplicates(items, 'serial'),
  };
}

export default function IPAM() {
  const { items, save, remove } = useStore('assets');
  const { confirm, toast } = useUI();
  const [tab, setTab] = useState('assets');
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [q, setQ] = useState('');
  const [fSite, setFSite] = useState('');
  const [fStatus, setFStatus] = useState('');
  const active = useActiveSiteRecord();
  const [onlyActive, setOnlyActive] = useState(true);
  const fileRef = useRef();
  const dups = useMemo(() => scanDuplicates(items), [items]);
  const dupCount = dups.ip.size + dups.mac.size + dups.serial.size;
  const sites = [...new Set(items.map((i) => i.site).filter(Boolean))].sort();
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const rows = items.filter((r) => (!q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase())) && (!fSite || r.site === fSite) && (!onlyActive || !active || fSite || !r.site || r.site === active.siteId) && (!fStatus || r.status === fStatus));

  const submit = async (e) => {
    e.preventDefault();
    const a = { ...form, mac: form.mac ? normalizeMac(form.mac) : '' };
    const er = validateAsset(a);
    setErrors(er);
    if (Object.keys(er).length) return;
    const others = items.filter((x) => x.id !== a.id);
    const warn = [];
    if (a.ip && others.some((x) => x.ip.trim() === a.ip.trim())) warn.push(`IP ${a.ip}`);
    if (a.mac && others.some((x) => macDigits(x.mac) === macDigits(a.mac))) warn.push(`MAC ${a.mac}`);
    if (a.serial && others.some((x) => x.serial.trim().toLowerCase() === a.serial.trim().toLowerCase())) warn.push(`serial ${a.serial}`);
    if (warn.length && !(await confirm(`Duplicate detected: ${warn.join(', ')} already exists in another record. Save anyway?`, { danger: false, okLabel: 'Save anyway', title: 'Duplicate warning' }))) return;
    await save({ ...a, sample: false });
    toast('Asset saved'); setForm(null);
  };

  const importCsv = async (file) => {
    const rs = csvToObjects(await readFileText(file));
    const good = [], bad = [];
    rs.forEach((r, i) => { const a = { ...EMPTY, ...r }; const er = validateAsset(a); Object.keys(er).length ? bad.push(`Row ${i + 2}: ${Object.entries(er).map(([k, v]) => `${k} ${v}`).join('; ')}`) : good.push({ ...a, mac: a.mac ? normalizeMac(a.mac) : '' }); });
    if (bad.length && !(await confirm(`${bad.length} invalid row(s) will be skipped:\n${bad.slice(0, 6).join('\n')}${bad.length > 6 ? '\n…' : ''}\n\nImport the ${good.length} valid row(s)?`, { danger: false, okLabel: 'Import valid rows' }))) return;
    if (!good.length) return toast('Nothing to import');
    await bulkPut('assets', good);
    toast(`Imported ${good.length} asset(s)`);
  };

  // IP inventory: group assets by subnet (explicit, else /24 of the address) and show used vs capacity.
  const inventory = useMemo(() => {
    const g = new Map();
    items.filter((a) => a.ip && isIPv4(a.ip)).forEach((a) => {
      const cidr = a.subnet && a.subnet.includes('/') ? a.subnet : a.ip.split('.').slice(0, 3).join('.') + '.0/24 (assumed)';
      const k = cidr;
      if (!g.has(k)) g.set(k, []);
      g.get(k).push(a);
    });
    return [...g].map(([cidr, list]) => {
      let cap = null; try { cap = subnetCalc(cidr.replace(' (assumed)', '')).usableHosts; } catch { /* ignore */ }
      return { cidr, list: list.sort((a, b) => ipToInt(a.ip) - ipToInt(b.ip)), cap };
    });
  }, [items]);

  return (
    <>
      <h1>IPAM & Asset Management</h1>
      <LocalNote />
      <Alert kind="warn"><b>Not an enterprise IPAM.</b> Records are stored only in this browser. They are not shared, replicated or authoritative. Verify against your organisation’s IPAM before assigning addresses, and keep backups (Settings).</Alert>
      <Tabs value={tab} onChange={setTab} tabs={[['assets', `Assets (${items.length})`], ['dups', `Duplicates${dupCount ? ` (${dupCount})` : ''}`], ['inventory', 'IP inventory'], ['edit', form ? 'Edit asset' : 'New asset']]} />

      {tab === 'assets' && (
        <>
          <div className="row no-print" style={{ marginBottom: 8 }}>
            <button className="primary" onClick={() => { setForm({ ...EMPTY, site: active?.siteId || '' }); setErrors({}); setTab('edit'); }}>+ New asset</button>
            <input type="search" placeholder="Search…" aria-label="Search assets" value={q} onChange={(e) => setQ(e.target.value)} />
            <select aria-label="Filter by site" value={fSite} onChange={(e) => setFSite(e.target.value)}><option value="">All sites</option>{sites.map((s) => <option key={s}>{s}</option>)}</select>
            {active && <label className="row small"><input type="checkbox" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} /> Only active site <b className="mono">{active.siteId}</b></label>}
            <select aria-label="Filter by status" value={fStatus} onChange={(e) => setFStatus(e.target.value)}><option value="">All status</option>{STAT.map((s) => <option key={s}>{s}</option>)}</select>
            <button disabled={!items.length} onClick={() => download(`assets-${today()}.csv`, objectsToCSV(items, COLS), 'text/csv')}>Export CSV</button>
            <button disabled={!items.length} onClick={() => download(`assets-${today()}.json`, JSON.stringify(items, null, 2), 'application/json')}>JSON backup</button>
            <button onClick={() => fileRef.current.click()}>Import CSV</button>
            <input ref={fileRef} hidden type="file" accept=".csv" onChange={(e) => { if (e.target.files[0]) importCsv(e.target.files[0]); e.target.value = ''; }} />
          </div>
          <p className="small muted">CSV import columns: {COLS.join(', ')}</p>
          <div className="tbl"><table>
            <thead><tr>{['Site', 'Hostname', 'Type', 'Model', 'Serial', 'MAC', 'IP', 'VLAN', 'Status', ''].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.site}</td><td>{r.hostname} {r.sample && <Sample />}</td><td>{r.type}</td><td>{r.model}</td><td>{r.serial}</td><td className="mono">{r.mac}</td><td className="mono">{r.ip}</td><td>{r.vlan}</td><td>{r.status}</td>
                  <td className="no-print"><button className="link" onClick={() => { setForm({ ...r }); setErrors({}); setTab('edit'); }}>Edit</button><button className="link" onClick={async () => { if (await confirm(`Delete asset ${r.hostname}?`, { okLabel: 'Delete' })) remove(r.id); }}>Delete</button></td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan="10" className="muted">No assets match.</td></tr>}
            </tbody>
          </table></div>
        </>
      )}

      {tab === 'dups' && (
        <div className="card">
          {!dupCount && <Alert kind="ok">No duplicate IP, MAC or serial values found in {items.length} record(s).</Alert>}
          {[['ip', 'IP addresses'], ['mac', 'MAC addresses'], ['serial', 'Serial numbers']].map(([k, label]) => dups[k].size > 0 && (
            <div key={k}><h3>Duplicate {label}</h3>
              {[...dups[k]].map(([val, list]) => <Alert kind="bad" key={val}><b>{val}</b> used by: {list.map((a) => `${a.hostname} (${a.site})`).join(', ')}</Alert>)}
            </div>
          ))}
        </div>
      )}

      {tab === 'inventory' && (
        <>
          {!inventory.length && <div className="card">No assets with valid IP addresses yet.</div>}
          {inventory.map((s) => (
            <div className="card" key={s.cidr}>
              <div className="row spread"><b className="mono">{s.cidr}</b><Badge>{s.list.length} used{s.cap ? ` of ${s.cap} usable` : ''}</Badge></div>
              <div className="tbl"><table><thead><tr><th>IP</th><th>Hostname</th><th>Site</th><th>Status</th></tr></thead>
                <tbody>{s.list.map((a) => <tr key={a.id}><td className="mono">{a.ip}</td><td>{a.hostname}</td><td>{a.site}</td><td>{a.status}</td></tr>)}</tbody></table></div>
            </div>
          ))}
        </>
      )}

      {tab === 'edit' && (form ? (
        <form className="card" onSubmit={submit}>
          <div className="grid g3">
            <TextField label="Site *" value={form.site} onChange={set('site')} error={errors.site} />
            <TextField label="Device hostname *" value={form.hostname} onChange={set('hostname')} error={errors.hostname} />
            <SelectField label="Device type" value={form.type} onChange={set('type')} options={TYPES} />
            <TextField label="Manufacturer" value={form.manufacturer} onChange={set('manufacturer')} />
            <TextField label="Model" value={form.model} onChange={set('model')} />
            <TextField label="Serial number" value={form.serial} onChange={set('serial')} />
            <TextField label="MAC address" value={form.mac} onChange={set('mac')} error={errors.mac} />
            <TextField label="Management IP" value={form.ip} onChange={set('ip')} error={errors.ip} />
            <TextField label="Subnet (CIDR)" value={form.subnet} onChange={set('subnet')} error={errors.subnet} placeholder="192.0.2.0/24" />
            <TextField label="Gateway" value={form.gateway} onChange={set('gateway')} error={errors.gateway} />
            <TextField label="VLAN" value={form.vlan} onChange={set('vlan')} error={errors.vlan} />
            <TextField label="Rack location" value={form.rack} onChange={set('rack')} />
            <TextField label="Switch port" value={form.port} onChange={set('port')} />
            <TextField label="Firmware version" value={form.firmware} onChange={set('firmware')} />
            <TextField label="Installation date" type="date" value={form.installDate} onChange={set('installDate')} />
            <SelectField label="Deployment status" value={form.status} onChange={set('status')} options={STAT} />
            <TextField label="Warranty information" value={form.warranty} onChange={set('warranty')} />
            <AreaField label="Notes" value={form.notes} onChange={set('notes')} />
          </div>
          <div className="row" style={{ marginTop: 10 }}><button className="primary" type="submit">Save asset</button><button type="button" onClick={() => { setForm(null); setTab('assets'); }}>Cancel</button></div>
        </form>
      ) : <div className="card">Choose “New asset” or edit one from the list.</div>)}
    </>
  );
}
