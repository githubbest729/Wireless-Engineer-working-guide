import { useMemo, useRef, useState } from 'react';
import { useStore, download, today, readFileText } from '../lib/util.js';
import { bulkPut } from '../lib/db.js';
import { isVlan } from '../lib/net.js';
import { objectsToCSV, csvToObjects } from '../lib/csv.js';
import { TextField, SelectField, LocalNote, Tabs, Alert, CopyButton, Code, Sample, useUI } from '../components/ui.jsx';

export const ROLES = ['Firewall', 'Router', 'WAN equipment', 'Core switch', 'Distribution switch', 'Wireless controller', 'Access switch', 'Access point', 'Other'];
const TIER = { Firewall: 0, Router: 0, 'WAN equipment': 0, 'Core switch': 1, 'Distribution switch': 2, 'Wireless controller': 2, 'Access switch': 3, 'Access point': 4, Other: 5 };
const COLS = ['hostname', 'model', 'role', 'iface', 'remoteDevice', 'remoteIface', 'vlan', 'speed', 'duplex', 'cable', 'status', 'notes'];
const EMPTY = { hostname: '', model: '', role: 'Access switch', iface: '', remoteDevice: '', remoteIface: '', vlan: '', speed: '1G', duplex: 'full', cable: 'Copper', status: 'Planned', notes: '' };

/** Build device list and edges from port-map rows. Device-only rows (no iface) just declare a role/model. */
export function buildGraph(rows) {
  const dev = new Map();
  const ensure = (name, model = '', role) => {
    if (!name) return;
    const d = dev.get(name) || { name, model: '', role: null };
    if (model && !d.model) d.model = model;
    if (role && !d.role) d.role = role;
    dev.set(name, d);
  };
  const edges = [];
  rows.forEach((r) => {
    ensure(r.hostname, r.model, r.role);
    if (r.remoteDevice) {
      ensure(r.remoteDevice);
      edges.push(r);
    }
  });
  dev.forEach((d) => { if (!d.role) d.role = 'Other'; });
  return { devices: [...dev.values()], edges };
}

const mid = (s) => 'n_' + s.replace(/[^A-Za-z0-9]/g, '_');
const q = (s) => String(s).replace(/"/g, "'");

export function toMermaid({ devices, edges }) {
  const lines = ['graph TD'];
  devices.forEach((d) => lines.push(`  ${mid(d.name)}["${q(d.name)}<br/>${q(d.role)}${d.model ? ' - ' + q(d.model) : ''}"]`));
  edges.forEach((e) => {
    const lab = [e.iface && e.remoteIface ? `${e.iface} - ${e.remoteIface}` : e.iface || e.remoteIface, e.vlan && `VLAN ${e.vlan}`, e.cable].filter(Boolean).join(' / ');
    lines.push(`  ${mid(e.hostname)} ${e.cable === 'Fiber' ? '==' : '--'}"${q(lab)}"${e.cable === 'Fiber' ? '==>' : '-->'} ${mid(e.remoteDevice)}`);
  });
  return lines.join('\n');
}

function Diagram({ graph }) {
  const { devices, edges } = graph;
  const tiers = {};
  devices.forEach((d) => (tiers[TIER[d.role] ?? 5] ||= []).push(d));
  const keys = Object.keys(tiers).map(Number).sort((a, b) => a - b);
  const W = Math.max(640, ...keys.map((k) => tiers[k].length * 150 + 40));
  const pos = {};
  keys.forEach((k, row) => tiers[k].forEach((d, i) => { pos[d.name] = { x: (W / (tiers[k].length + 1)) * (i + 1), y: 50 + row * 100 }; }));
  const H = keys.length * 100 + 30;
  if (!devices.length) return <p className="muted">Add port-map rows to see the diagram.</p>;
  return (
    <div className="tbl" style={{ padding: 6 }}>
      <svg className="topo" viewBox={`0 0 ${W} ${H}`} width="100%" style={{ minWidth: Math.min(W, 640) }} role="img" aria-label="Network topology built from the port map">
        {edges.map((e, i) => pos[e.hostname] && pos[e.remoteDevice] && (
          <g key={i}>
            <line x1={pos[e.hostname].x} y1={pos[e.hostname].y} x2={pos[e.remoteDevice].x} y2={pos[e.remoteDevice].y} strokeWidth={e.cable === 'Fiber' ? 3 : 1.5} strokeDasharray={e.status === 'Down' ? '5 4' : undefined} />
            <text x={(pos[e.hostname].x + pos[e.remoteDevice].x) / 2} y={(pos[e.hostname].y + pos[e.remoteDevice].y) / 2 - 3} textAnchor="middle" style={{ fontSize: 9 }}>{e.iface}{e.remoteIface ? '↔' + e.remoteIface : ''}</text>
          </g>
        ))}
        {devices.map((d) => (
          <g key={d.name}>
            <rect className="node" x={pos[d.name].x - 62} y={pos[d.name].y - 20} width="124" height="40" rx="8" />
            <text x={pos[d.name].x} y={pos[d.name].y - 4} textAnchor="middle" style={{ fontWeight: 700 }}>{d.name.slice(0, 20)}</text>
            <text x={pos[d.name].x} y={pos[d.name].y + 11} textAnchor="middle" style={{ fontSize: 9 }}>{d.role}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function Topology() {
  const { items, save, remove } = useStore('links');
  const { confirm, toast } = useUI();
  const [tab, setTab] = useState('map');
  const [form, setForm] = useState(null);
  const [filter, setFilter] = useState('');
  const [gen, setGen] = useState({ hostname: '', model: '', role: 'Access switch', prefix: 'Gi1/0/', from: 1, to: 24, vlan: '', cable: 'Copper' });
  const fileRef = useRef();
  const graph = useMemo(() => buildGraph(items), [items]);
  const mermaid = useMemo(() => toMermaid(graph), [graph]);
  const rows = items.filter((r) => !filter || JSON.stringify(r).toLowerCase().includes(filter.toLowerCase()));
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.hostname.trim()) return toast('Device hostname is required');
    if (form.vlan && form.vlan !== 'trunk' && !isVlan(form.vlan)) return toast('VLAN must be 1-4094 or "trunk"');
    await save({ ...form, sample: false });
    setForm(null); toast('Saved');
  };

  const generate = async () => {
    const { hostname, prefix, from, to } = gen;
    const a = Number(from), b = Number(to);
    if (!hostname.trim() || !(a >= 0 && b >= a && b - a < 128)) return toast('Need a hostname and a valid port range (max 128 ports)');
    if (gen.vlan && !isVlan(gen.vlan)) return toast('Invalid VLAN');
    const recs = [];
    for (let i = a; i <= b; i++) recs.push({ ...EMPTY, hostname: hostname.trim(), model: gen.model, role: gen.role, iface: `${prefix}${i}`, vlan: gen.vlan, cable: gen.cable, status: 'Unused' });
    await bulkPut('links', recs);
    toast(`Generated ${recs.length} port rows`);
  };

  const importCsv = async (file) => {
    const rs = csvToObjects(await readFileText(file)).filter((r) => r.hostname);
    await bulkPut('links', rs.map((r) => ({ ...EMPTY, ...r, id: undefined })));
    toast(`Imported ${rs.length} rows`);
  };

  return (
    <>
      <h1>Topology & Port Maps</h1>
      <LocalNote />
      <Alert kind="info">The diagram is drawn only from the port-map rows you enter. Add a row with a blank interface to declare a device and its role. Link status is documentation, not live telemetry.</Alert>
      <Tabs value={tab} onChange={setTab} tabs={[['map', `Port map (${items.length})`], ['diagram', 'Diagram'], ['mermaid', 'Mermaid export'], ['gen', 'Port generator']]} />

      {tab === 'map' && (
        <>
          <div className="row no-print" style={{ marginBottom: 8 }}>
            <button className="primary" onClick={() => setForm({ ...EMPTY })}>+ Add row</button>
            <input type="search" placeholder="Filter…" aria-label="Filter port map" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <button disabled={!items.length} onClick={() => download(`portmap-${today()}.csv`, objectsToCSV(items, COLS), 'text/csv')}>Export CSV</button>
            <button disabled={!items.length} onClick={() => download(`portmap-${today()}.json`, JSON.stringify(items, null, 2), 'application/json')}>Export JSON</button>
            <button onClick={() => fileRef.current.click()}>Import CSV</button>
            <input ref={fileRef} hidden type="file" accept=".csv" onChange={(e) => { if (e.target.files[0]) importCsv(e.target.files[0]); e.target.value = ''; }} />
          </div>
          {form && (
            <form className="card" onSubmit={submit}>
              <div className="grid g3">
                <TextField label="Device hostname *" value={form.hostname} onChange={set('hostname')} />
                <TextField label="Device model" value={form.model} onChange={set('model')} />
                <SelectField label="Device role" value={form.role} onChange={set('role')} options={ROLES} />
                <TextField label="Interface" value={form.iface} onChange={set('iface')} />
                <TextField label="Connected device" value={form.remoteDevice} onChange={set('remoteDevice')} />
                <TextField label="Remote interface" value={form.remoteIface} onChange={set('remoteIface')} />
                <TextField label="VLAN (or trunk)" value={form.vlan} onChange={set('vlan')} />
                <SelectField label="Link speed" value={form.speed} onChange={set('speed')} options={['', '10M', '100M', '1G', '2.5G', '5G', '10G', '25G', '40G', '100G']} />
                <SelectField label="Duplex" value={form.duplex} onChange={set('duplex')} options={['', 'full', 'half', 'auto']} />
                <SelectField label="Cable type" value={form.cable} onChange={set('cable')} options={['Copper', 'Fiber', 'DAC', 'Other']} />
                <SelectField label="Connection status" value={form.status} onChange={set('status')} options={['Planned', 'Connected', 'Down', 'Unused', 'Decommissioned']} />
                <TextField label="Notes" value={form.notes} onChange={set('notes')} />
              </div>
              <div className="row" style={{ marginTop: 10 }}><button className="primary" type="submit">Save</button><button type="button" onClick={() => setForm(null)}>Cancel</button></div>
            </form>
          )}
          <div className="tbl">
            <table>
              <thead><tr>{['Device', 'Model', 'Role', 'Interface', 'Connected device', 'Remote if', 'VLAN', 'Speed', 'Duplex', 'Cable', 'Status', 'Notes', ''].map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.hostname} {r.sample && <Sample />}</td><td>{r.model}</td><td>{r.role}</td><td>{r.iface}</td><td>{r.remoteDevice}</td><td>{r.remoteIface}</td><td>{r.vlan}</td><td>{r.speed}</td><td>{r.duplex}</td><td>{r.cable}</td><td>{r.status}</td><td>{r.notes}</td>
                    <td className="no-print"><button className="link" onClick={() => setForm({ ...r })}>Edit</button><button className="link" onClick={async () => { if (await confirm(`Delete this row for ${r.hostname} ${r.iface}?`, { okLabel: 'Delete' })) remove(r.id); }}>Delete</button></td>
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan="13" className="muted">No rows.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
      {tab === 'diagram' && <div className="card"><Diagram graph={graph} /><p className="small muted">Tiers: firewall/router/WAN → core → distribution/controller → access switch → AP. Thick line = fibre. Dashed = status Down.</p></div>}
      {tab === 'mermaid' && (
        <div className="card">
          <p>Paste this into any Mermaid renderer (e.g. Markdown viewers that support Mermaid).</p>
          <Code>{mermaid}</Code>
          <div className="row"><CopyButton text={mermaid} /><button onClick={() => download('topology.mmd', mermaid)}>Download .mmd</button></div>
        </div>
      )}
      {tab === 'gen' && (
        <div className="card">
          <h3>Port map generator</h3>
          <p className="muted small">Creates one row per port with status “Unused” so you can fill them in as you document.</p>
          <div className="grid g3">
            <TextField label="Device hostname" value={gen.hostname} onChange={(v) => setGen({ ...gen, hostname: v })} />
            <TextField label="Model" value={gen.model} onChange={(v) => setGen({ ...gen, model: v })} />
            <SelectField label="Role" value={gen.role} onChange={(v) => setGen({ ...gen, role: v })} options={ROLES} />
            <TextField label="Interface prefix" value={gen.prefix} onChange={(v) => setGen({ ...gen, prefix: v })} />
            <TextField label="From port #" type="number" value={gen.from} onChange={(v) => setGen({ ...gen, from: v })} />
            <TextField label="To port #" type="number" value={gen.to} onChange={(v) => setGen({ ...gen, to: v })} />
            <TextField label="Default VLAN" value={gen.vlan} onChange={(v) => setGen({ ...gen, vlan: v })} />
            <SelectField label="Cable" value={gen.cable} onChange={(v) => setGen({ ...gen, cable: v })} options={['Copper', 'Fiber', 'DAC', 'Other']} />
          </div>
          <button className="primary" style={{ marginTop: 10 }} onClick={generate}>Generate rows</button>
        </div>
      )}
    </>
  );
}
