import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { dbmToMw, mwToDbm, fspl } from '../lib/net.js';

const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));
const fmt = (n, d = 2) => (n == null || !Number.isFinite(n) ? '—' : Number(n.toFixed(d)).toString());

/** Rule-of-thumb RF bands. Starting points only: design, vendor and application requirements win. */
const ROWS = [
  ['RSSI at client', '≥ -67 dBm', '-68 to -75 dBm', '< -75 dBm'],
  ['SNR', '≥ 25 dB', '15 to 24 dB', '< 15 dB'],
  ['Retry rate', '< 10 %', '10 to 20 %', '> 20 %'],
  ['Channel utilization', '< 40 %', '40 to 70 %', '> 70 %'],
  ['Co-channel APs heard (≥ -82 dBm)', '0 to 1', '2 to 3', '≥ 4'],
];
export function ThresholdTable() {
  return (
    <div className="card">
      <h2>RF &amp; signal thresholds cheat sheet</h2>
      <div className="tbl"><table>
        <thead><tr><th>Metric</th><th><span className="dotp ok" />Optimal</th><th><span className="dotp warn" />Marginal</th><th><span className="dotp bad" />Poor</th></tr></thead>
        <tbody>{ROWS.map(([m, a, b, c]) => <tr key={m}><th scope="row">{m}</th><td><span className="badge b-ok">{a}</span></td><td><span className="badge b-warn">{b}</span></td><td><span className="badge b-bad">{c}</span></td></tr>)}</tbody>
      </table></div>
      <p className="small muted">Typical starting points, not a standard. Voice/video, high-density and IoT designs set their own targets: use your site design or vendor guidance when it differs.</p>
    </div>
  );
}

// ---- Channel plan (US / FCC example; other regulatory domains differ) ----
const range = (start, step, count) => Array.from({ length: count }, (_, i) => start + step * i);
const group = (list, n) => Array.from({ length: Math.floor(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
const U5 = [36, 40, 44, 48, 52, 56, 60, 64, 100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 144, 149, 153, 157, 161];
const BANDS = {
  '2.4': { label: '2.4 GHz', widths: [20, 40] },
  '5': { label: '5 GHz', widths: [20, 40, 80, 160] },
  '6': { label: '6 GHz', widths: [20, 40, 80, 160, 320] },
};
function plan(band, w) {
  if (band === '2.4') return w === 20 ? [1, 6, 11].map((c) => ({ c, note: '' })) : [{ c: '3 (1–5) or 8 (6–10)', note: 'Only one non-overlapping 40 MHz channel: avoid in dense sites' }];
  if (band === '5') {
    const n = w / 20; let blocks;
    if (w === 160) blocks = [[36, 40, 44, 48, 52, 56, 60, 64], [100, 104, 108, 112, 116, 120, 124, 128]];
    else blocks = group(U5.filter((c) => c < 165), n).filter((b) => b[b.length - 1] - b[0] === 4 * (n - 1));
    return blocks.map((b) => ({ c: (b[0] + b[b.length - 1]) / 2, span: `${b[0]}–${b[b.length - 1]}`, dfs: b.some((x) => x >= 52 && x <= 144), note: '' }));
  }
  const first = { 20: 1, 40: 3, 80: 7, 160: 15, 320: 31 }[w]; const step = (w / 20) * 4; const count = { 20: 59, 40: 29, 80: 14, 160: 7, 320: 3 }[w];
  return range(first, step, count).map((c) => ({ c, psc: w === 20 ? (c - 5) % 16 === 0 : false, note: '' }));
}
export function ChannelVisualizer() {
  const [band, setBand] = useState('6'); const [w, setW] = useState(20);
  const widths = BANDS[band].widths; const width = widths.includes(w) ? w : 20;
  const list = useMemo(() => plan(band, width), [band, width]);
  const dfs = list.filter((x) => x.dfs).length; const psc = list.filter((x) => x.psc).length;
  return (
    <div className="card">
      <h2>Channel &amp; width visualizer</h2>
      <div className="row"><div role="group" aria-label="Band" className="chips">{Object.entries(BANDS).map(([k, b]) => <button key={k} className={`chip ${band === k ? 'on' : ''}`} aria-pressed={band === k} onClick={() => setBand(k)}>{b.label}</button>)}</div>
        <div role="group" aria-label="Channel width" className="chips">{widths.map((x) => <button key={x} className={`chip ${width === x ? 'on' : ''}`} aria-pressed={width === x} onClick={() => setW(x)}>{x} MHz</button>)}</div></div>
      <p><b>{list.length}</b> non-overlapping {width} MHz channel{list.length === 1 ? '' : 's'}{band === '5' && <> · <b>{dfs}</b> need DFS</>}{band === '6' && width === 20 && <> · <b>{psc}</b> PSC</>}</p>
      <div className="chanwrap">{list.map((x, i) => <span key={i} className={`ch ${x.dfs ? 'dfs' : ''} ${x.psc ? 'psc' : ''}`} title={x.span ? `20 MHz channels ${x.span}` : undefined}>{x.c}{x.dfs ? ' · DFS' : ''}{x.psc ? ' · PSC' : ''}</span>)}</div>
      {list[0]?.note && <p className="small">{list[0].note}</p>}
      <p className="small muted">Center channel numbers, US (FCC) plan as the worked example. Other regulatory domains, DFS rules and AFC-controlled standard-power 6 GHz differ: follow the AP/controller regulatory domain and the site design. PSC = Preferred Scanning Channel (clients probe these first).</p>
    </div>
  );
}

export function RfConverter() {
  const [dbm, setDbm] = useState('20'); const [mw, setMw] = useState('');
  const [d, setD] = useState('30'); const [f, setF] = useState('5500');
  const [tx, setTx] = useState('20'); const [g, setG] = useState('4'); const [loss, setLoss] = useState('0');
  const a = num(dbm), m = num(mw), dist = num(d), freq = num(f), t = num(tx), gain = num(g), cl = num(loss);
  const eirp = t != null && gain != null && cl != null ? t + gain - cl : null;
  return (
    <div className="card">
      <h2>Quick RF converter</h2>
      <div className="grid g3">
        <div><h3>dBm → mW</h3><label className="f">dBm<input inputMode="decimal" value={dbm} onChange={(e) => setDbm(e.target.value)} /></label><p className="mono">{a == null ? '—' : fmt(dbmToMw(a), 4)} mW</p></div>
        <div><h3>mW → dBm</h3><label className="f">mW<input inputMode="decimal" value={mw} onChange={(e) => setMw(e.target.value)} /></label><p className="mono">{m == null || m <= 0 ? '—' : fmt(mwToDbm(m))} dBm</p></div>
        <div><h3>EIRP</h3><div className="row"><label className="f">Tx dBm<input inputMode="decimal" value={tx} onChange={(e) => setTx(e.target.value)} /></label><label className="f">Gain dBi<input inputMode="decimal" value={g} onChange={(e) => setG(e.target.value)} /></label><label className="f">Cable loss dB<input inputMode="decimal" value={loss} onChange={(e) => setLoss(e.target.value)} /></label></div><p className="mono">{fmt(eirp)} dBm · {eirp == null ? '—' : fmt(dbmToMw(eirp), 1)} mW</p></div>
      </div>
      <h3>Free-space path loss</h3>
      <div className="row"><label className="f">Distance (m)<input inputMode="decimal" value={d} onChange={(e) => setD(e.target.value)} /></label><label className="f">Frequency (MHz)<input inputMode="decimal" value={f} onChange={(e) => setF(e.target.value)} /></label></div>
      <p className="mono">{dist > 0 && freq > 0 ? fmt(fspl(dist / 1000, freq)) : '—'} dB</p>
      <p className="small muted">Free-space loss is a best case: walls, floors and multipath add more. For more tools see <Link to="/tools">Engineering Tools</Link>.</p>
    </div>
  );
}
