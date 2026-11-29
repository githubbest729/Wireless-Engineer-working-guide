import { useState } from 'react';
import { Link } from 'react-router-dom';
import { subnetCalc, splitSubnet, isIPv4, formatMac, dbmToMw, mwToDbm, convertRate, UNITS, BYTE_UNITS, transferSeconds, linkBudget, evalPing, rssiQuality, snrQuality, isVlan, findDuplicates, parsePrefix, prefixToMaskInt, intToIp } from '../lib/net.js';
import { CUTOVER_PHASES } from '../data/cutover.js';
import { useStore, download, today } from '../lib/util.js';
import { objectsToCSV } from '../lib/csv.js';
import { TextField, Tabs, Alert, Badge, Code, CopyButton } from '../components/ui.jsx';

const Out = ({ rows }) => <div className="tbl"><table><tbody>{rows.map(([k, v]) => <tr key={k}><th style={{ width: '40%' }}>{k}</th><td className="mono">{String(v)}</td></tr>)}</tbody></table></div>;
const num = (s) => (s === '' || s === null ? NaN : Number(s));

function Subnet() {
  const [v, setV] = useState('192.0.2.77/26');
  const [split, setSplit] = useState('28');
  let r, err, sp;
  try { r = subnetCalc(v); } catch (e) { err = e.message; }
  if (r) { try { sp = splitSubnet(`${r.network}/${r.prefix}`, Number(split)); } catch { /* none */ } }
  return (
    <div className="card">
      <h3>IPv4 subnet calculator</h3>
      <TextField label="Address with prefix or mask" value={v} onChange={setV} error={err} />
      {r && <Out rows={[['Network', `${r.network}/${r.prefix}`], ['Subnet mask', r.mask], ['Wildcard mask', r.wildcard], ['Broadcast', r.broadcast], ['First usable host', r.firstHost], ['Last usable host', r.lastHost], ['Total addresses', r.totalAddresses], ['Usable hosts', r.usableHosts], ['Class / scope', `${r.ipClass} / ${r.scope}`], ['Binary mask', r.binaryMask]]} />}
      {r && (<>
        <h3>Split into smaller subnets</h3>
        <TextField label="New prefix length" value={split} onChange={setSplit} />
        {sp ? <><p className="small muted">{sp.count} subnet(s){sp.truncated ? ' (first 256 shown)' : ''}</p><Code>{sp.subnets.join('\n')}</Code></> : <p className="muted small">New prefix must be longer than /{r.prefix} and at most /32.</p>}
      </>)}
    </div>
  );
}

function Cidr() {
  const rows = [];
  for (let p = 8; p <= 32; p++) rows.push([`/${p}`, intToIp(prefixToMaskInt(p)), 2 ** (32 - p), p >= 31 ? (p === 31 ? 2 : 1) : 2 ** (32 - p) - 2]);
  return (
    <div className="card"><h3>CIDR reference</h3>
      <div className="tbl"><table><thead><tr><th>Prefix</th><th>Mask</th><th>Addresses</th><th>Usable hosts</th></tr></thead><tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className="mono">{c}</td>)}</tr>)}</tbody></table></div>
      <p className="small muted">/31 is for point-to-point links (RFC 3021); /32 is a single host.</p></div>
  );
}

function VlanPlan() {
  const [rows, setRows] = useState([{ vlan: '10', name: 'MGMT', subnet: '192.0.2.0/26', purpose: 'Management' }, { vlan: '20', name: 'WLAN-CORP', subnet: '198.51.100.0/24', purpose: 'Corporate Wi-Fi' }]);
  const upd = (i, k, v) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const checks = rows.map((r) => {
    const issues = [];
    if (!isVlan(r.vlan)) issues.push('VLAN must be 1-4094');
    let c = null; try { c = subnetCalc(r.subnet); } catch { issues.push('Invalid subnet'); }
    return { c, issues };
  });
  const dupV = findDuplicates(rows, 'vlan', (v) => String(v).trim());
  const dupN = findDuplicates(rows, 'name');
  const out = rows.map((r, i) => ({ ...r, gateway: checks[i].c?.firstHost || '', usable: checks[i].c?.usableHosts ?? '' }));
  return (
    <div className="card"><h3>VLAN planning worksheet</h3>
      <p className="small muted">Gateway suggestion = first usable address (a convention; follow your standard).</p>
      <div className="tbl"><table><thead><tr><th>VLAN</th><th>Name</th><th>Subnet</th><th>Purpose</th><th>Usable</th><th>Gateway</th><th>Issues</th><th /></tr></thead><tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {['vlan', 'name', 'subnet', 'purpose'].map((k) => <td key={k}><input aria-label={k} value={r[k]} onChange={(e) => upd(i, k, e.target.value)} style={{ width: k === 'purpose' || k === 'subnet' ? 150 : 90 }} /></td>)}
            <td>{checks[i].c?.usableHosts}</td><td className="mono">{checks[i].c?.firstHost}</td>
            <td className="err">{[...checks[i].issues, dupV.has(String(r.vlan).trim().toLowerCase()) ? 'Duplicate VLAN' : '', dupN.has(r.name.trim().toLowerCase()) ? 'Duplicate name' : ''].filter(Boolean).join('; ')}</td>
            <td><button className="link" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button></td>
          </tr>))}
      </tbody></table></div>
      <div className="row" style={{ marginTop: 8 }}>
        <button onClick={() => setRows([...rows, { vlan: '', name: '', subnet: '', purpose: '' }])}>+ Add VLAN</button>
        <button onClick={() => download(`vlan-plan-${today()}.csv`, objectsToCSV(out, ['vlan', 'name', 'subnet', 'purpose', 'gateway', 'usable']), 'text/csv')}>Export CSV</button>
      </div>
    </div>
  );
}

function IpValidate() {
  const [t, setT] = useState('192.0.2.10\n192.0.2.300\n192.0.2.10\n10.0.0\n198.51.100.7');
  const lines = t.split(/[\s,;]+/).filter(Boolean);
  const seen = {};
  lines.forEach((l) => { seen[l] = (seen[l] || 0) + 1; });
  return (
    <div className="card"><h3>IP address validation</h3>
      <textarea aria-label="IP list" rows={6} value={t} onChange={(e) => setT(e.target.value)} />
      <div className="tbl" style={{ marginTop: 8 }}><table><thead><tr><th>Value</th><th>Result</th></tr></thead><tbody>
        {lines.map((l, i) => <tr key={i}><td className="mono">{l}</td><td>{isIPv4(l) ? <Badge kind="ok">valid</Badge> : <Badge kind="bad">invalid</Badge>} {seen[l] > 1 && <Badge kind="warn">duplicate ×{seen[l]}</Badge>}</td></tr>)}
      </tbody></table></div></div>
  );
}

function Mac() {
  const [v, setV] = useState('00:00:5E:00:53:01');
  let f, err; try { f = formatMac(v); } catch (e) { err = e.message; }
  return (
    <div className="card"><h3>MAC address formatter</h3>
      <TextField label="MAC address (any common format)" value={v} onChange={setV} error={err} />
      {f && <Out rows={[['Colon (lower)', f.colon], ['Colon (upper)', f.colonUpper], ['Hyphen', f.hyphen], ['Cisco dotted', f.cisco], ['Plain', f.plain], ['OUI (vendor prefix)', f.oui], ['Multicast bit', f.multicast ? 'set (group address)' : 'clear (unicast)'], ['Locally administered', f.localAdmin ? 'yes' : 'no (universal)']]} />}
    </div>
  );
}

function Throughput() {
  const [val, setVal] = useState('1'); const [from, setFrom] = useState('Gbps');
  const [size, setSize] = useState('500'); const [rate, setRate] = useState('100');
  const units = [...Object.keys(UNITS), ...Object.keys(BYTE_UNITS)];
  const n = num(val);
  const secs = transferSeconds(num(size), num(rate));
  return (
    <div className="card"><h3>Throughput conversion</h3>
      <div className="row"><TextField label="Value" value={val} onChange={setVal} /><label className="f">Unit<select value={from} onChange={(e) => setFrom(e.target.value)}>{units.map((u) => <option key={u}>{u}</option>)}</select></label></div>
      {!Number.isNaN(n) && <Out rows={units.filter((u) => u !== from).map((u) => [u, +convertRate(n, from, u).toPrecision(8)])} />}
      <h3>Transfer time estimate</h3>
      <div className="row"><TextField label="File size (MB)" value={size} onChange={setSize} /><TextField label="Link rate (Mbps)" value={rate} onChange={setRate} /></div>
      {isFinite(secs) && secs > 0 && <p>≈ <b>{secs < 120 ? `${secs.toFixed(1)} s` : `${(secs / 60).toFixed(1)} min`}</b> at line rate (real throughput is lower because of protocol overhead, Wi-Fi airtime and contention).</p>}
    </div>
  );
}

function Rf() {
  const [dbm, setDbm] = useState('20'); const [mw, setMw] = useState('100');
  const [rssi, setRssi] = useState('-62'); const [noise, setNoise] = useState('-92');
  const snr = num(rssi) - num(noise);
  let fromMw = ''; try { fromMw = mwToDbm(num(mw)).toFixed(2) + ' dBm'; } catch { fromMw = 'enter a value > 0'; }
  return (
    <div className="card"><h3>dBm ↔ mW</h3>
      <div className="grid g2">
        <div><TextField label="dBm" value={dbm} onChange={setDbm} />{!Number.isNaN(num(dbm)) && <p className="mono">{dbmToMw(num(dbm)).toPrecision(5)} mW</p>}</div>
        <div><TextField label="mW" value={mw} onChange={setMw} /><p className="mono">{fromMw}</p></div>
      </div>
      <h3>RSSI / SNR reference</h3>
      <div className="grid g2"><TextField label="RSSI (dBm)" value={rssi} onChange={setRssi} /><TextField label="Noise floor (dBm)" value={noise} onChange={setNoise} /></div>
      {!Number.isNaN(snr) && <Out rows={[['SNR', `${snr} dB`], ['Signal', rssiQuality(num(rssi))], ['SNR rating', snrQuality(snr)]]} />}
      <p className="small muted">Thresholds are common design guidelines (e.g. -67 dBm for voice/video, 25 dB SNR). Your site design and client requirements take priority.</p>
      <div className="tbl"><table><thead><tr><th>RSSI</th><th>Typical meaning</th></tr></thead><tbody>
        {[[-50, 'Excellent'], [-60, 'Very good'], [-67, 'Good (voice/video design target)'], [-70, 'Fair'], [-80, 'Poor'], [-90, 'Unusable']].map(([r, m]) => <tr key={r}><td className="mono">≥ {r} dBm</td><td>{m}</td></tr>)}</tbody></table></div>
    </div>
  );
}

function LinkBudget() {
  const [f, setF] = useState({ txDbm: '20', txGainDbi: '3', rxGainDbi: '0', lossDb: '5', dKm: '0.05', fMHz: '5180', rxSensDbm: '-75' });
  const set = (k) => (v) => setF({ ...f, [k]: v });
  const p = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, num(v)]));
  const ok = ['txDbm', 'txGainDbi', 'rxGainDbi', 'lossDb', 'dKm', 'fMHz'].every((k) => !Number.isNaN(p[k])) && p.dKm > 0 && p.fMHz > 0;
  const r = ok ? linkBudget({ ...p, rxSensDbm: f.rxSensDbm === '' ? undefined : p.rxSensDbm }) : null;
  return (
    <div className="card"><h3>Link budget (learning calculator)</h3>
      <p className="small muted">Free-space path loss only. Real indoor links add walls, multipath and fade margin.</p>
      <div className="grid g3">
        <TextField label="Tx power (dBm)" value={f.txDbm} onChange={set('txDbm')} /><TextField label="Tx antenna gain (dBi)" value={f.txGainDbi} onChange={set('txGainDbi')} />
        <TextField label="Rx antenna gain (dBi)" value={f.rxGainDbi} onChange={set('rxGainDbi')} /><TextField label="Cable/other losses (dB)" value={f.lossDb} onChange={set('lossDb')} />
        <TextField label="Distance (km)" value={f.dKm} onChange={set('dKm')} /><TextField label="Frequency (MHz)" value={f.fMHz} onChange={set('fMHz')} />
        <TextField label="Rx sensitivity (dBm, optional)" value={f.rxSensDbm} onChange={set('rxSensDbm')} />
      </div>
      {r && <Out rows={[['Free-space path loss', `${r.fsplDb.toFixed(1)} dB`], ['Received power', `${r.rxDbm.toFixed(1)} dBm`], ['Link margin', r.marginDb === null ? 'n/a' : `${r.marginDb.toFixed(1)} dB ${r.marginDb >= 10 ? '(healthy: ≥10 dB is a common target)' : r.marginDb >= 0 ? '(thin margin)' : '(link would fail)'}`]]} />}
    </div>
  );
}

function PingEval() {
  const [f, setF] = useState({ sent: '100', received: '98', avgMs: '12', maxMs: '40', lossLimitPct: '1', avgLimitMs: '50' });
  const set = (k) => (v) => setF({ ...f, [k]: v });
  let r, err;
  try { r = evalPing({ sent: num(f.sent), received: num(f.received), avgMs: num(f.avgMs), maxMs: num(f.maxMs), lossLimitPct: num(f.lossLimitPct), avgLimitMs: num(f.avgLimitMs) }); } catch (e) { err = e.message; }
  return (
    <div className="card"><h3>Latency and packet-loss evaluation</h3>
      <p className="small muted">Enter ping summary values and your acceptance limits. This evaluates numbers you type; it does not send any traffic.</p>
      <div className="grid g3">
        <TextField label="Packets sent" value={f.sent} onChange={set('sent')} /><TextField label="Packets received" value={f.received} onChange={set('received')} />
        <TextField label="Average RTT (ms)" value={f.avgMs} onChange={set('avgMs')} /><TextField label="Max RTT (ms)" value={f.maxMs} onChange={set('maxMs')} />
        <TextField label="Loss limit (%)" value={f.lossLimitPct} onChange={set('lossLimitPct')} /><TextField label="Average latency limit (ms)" value={f.avgLimitMs} onChange={set('avgLimitMs')} />
      </div>
      {err && <p className="err">{err}</p>}
      {r && <Alert kind={r.pass ? 'ok' : 'bad'}><b>{r.pass ? 'PASS' : 'FAIL'}</b> — loss {r.lossPct.toFixed(1)}%{r.findings.map((x, i) => <div key={i}>• {x}</div>)}</Alert>}
    </div>
  );
}

function PortGen() {
  const [g, setG] = useState({ prefix: 'Gi1/0/', from: '1', to: '8', pattern: 'AP-<SITE>-<N>' });
  const a = Number(g.from), b = Number(g.to);
  const ok = Number.isInteger(a) && Number.isInteger(b) && b >= a && b - a < 128;
  const rows = ok ? Array.from({ length: b - a + 1 }, (_, i) => ({ interface: `${g.prefix}${a + i}`, description: g.pattern.replace('<N>', String(a + i).padStart(2, '0')) })) : [];
  return (
    <div className="card"><h3>Port mapping generator (preview)</h3>
      <div className="grid g3"><TextField label="Interface prefix" value={g.prefix} onChange={(v) => setG({ ...g, prefix: v })} /><TextField label="From" value={g.from} onChange={(v) => setG({ ...g, from: v })} /><TextField label="To" value={g.to} onChange={(v) => setG({ ...g, to: v })} /><TextField label="Description pattern (<N> = number)" value={g.pattern} onChange={(v) => setG({ ...g, pattern: v })} /></div>
      {!ok && <p className="err">Use whole numbers, to ≥ from, max 128 ports.</p>}
      {ok && <><Code>{rows.map((r) => `${r.interface}\t${r.description}`).join('\n')}</Code><div className="row"><CopyButton text={rows.map((r) => `${r.interface}\t${r.description}`).join('\n')} /><button onClick={() => download('ports.csv', objectsToCSV(rows), 'text/csv')}>CSV</button></div></>}
      <p className="small muted">To save generated ports into your port map, use the generator in <Link to="/topology">Topology & Port Maps</Link>.</p>
    </div>
  );
}

function Readiness() {
  const { items: sites } = useStore('sites');
  const { items: cuts } = useStore('cutovers');
  const [ref, setRef] = useState('');
  const sid = ref || sites[0]?.id;
  const c = cuts.find((x) => x.id === `cut-${sid}`);
  const pre = CUTOVER_PHASES.slice(0, 5);
  let total = 0, done = 0, crit = 0, critDone = 0; const open = [];
  pre.forEach((p) => p.items.forEach((it, i) => { total++; const d = c?.checks?.[`${p.id}:${i}`]?.done; if (d) done++; if (it.critical) { crit++; if (d) critDone++; else open.push(it.text); } }));
  const ready = crit === critDone;
  return (
    <div className="card"><h3>Cutover readiness calculator</h3>
      <p className="small muted">Uses the pre-cutover checklist (phases 1–5) entered for the chosen site in Cutover Operations.</p>
      {!sites.length ? <p>Create a site first.</p> : (<>
        <label className="f">Site<select value={sid} onChange={(e) => setRef(e.target.value)}>{sites.map((s) => <option key={s.id} value={s.id}>{s.siteId} — {s.siteName}</option>)}</select></label>
        <Out rows={[['Pre-cutover items complete', `${done} / ${total} (${Math.round((done / total) * 100)}%)`], ['Critical items complete', `${critDone} / ${crit}`]]} />
        <Alert kind={ready ? 'ok' : 'warn'}><b>{ready ? 'READY to start the cutover window' : 'NOT READY'}</b>{!ready && <ul className="tight">{open.map((o) => <li key={o}>{o}</li>)}</ul>}</Alert></>)}
    </div>
  );
}

const TOOLS = [['subnet', 'Subnet'], ['cidr', 'CIDR'], ['vlan', 'VLAN plan'], ['ip', 'IP validation'], ['mac', 'MAC'], ['rate', 'Throughput'], ['rf', 'RF / dBm'], ['link', 'Link budget'], ['ping', 'Ping eval'], ['ports', 'Port generator'], ['ready', 'Readiness'], ['tpl', 'Config generator']];

export default function Tools() {
  const [t, setT] = useState('subnet');
  return (
    <>
      <h1>Engineering Tools</h1>
      <Alert kind="info">All calculations run locally in your browser on the values you type. Results are aids: confirm against your design and platform documentation.</Alert>
      <Tabs value={t} onChange={setT} tabs={TOOLS} />
      {t === 'subnet' && <Subnet />}{t === 'cidr' && <Cidr />}{t === 'vlan' && <VlanPlan />}{t === 'ip' && <IpValidate />}{t === 'mac' && <Mac />}
      {t === 'rate' && <Throughput />}{t === 'rf' && <Rf />}{t === 'link' && <LinkBudget />}{t === 'ping' && <PingEval />}{t === 'ports' && <PortGen />}{t === 'ready' && <Readiness />}
      {t === 'tpl' && <div className="card"><h3>Configuration template generator</h3><p>The template engine (variables, editing, copy, save, import/export) lives in <Link to="/templates">Configuration Templates</Link>.</p></div>}
    </>
  );
}
