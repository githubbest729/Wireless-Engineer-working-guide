// Pure networking / RF helpers. No DOM or storage access so they can be unit-tested in Node.

/** Strict dotted-quad IPv4 check (no leading zeros, each octet 0-255). */
export function isIPv4(s) {
  if (typeof s !== 'string') return false;
  const p = s.trim().split('.');
  if (p.length !== 4) return false;
  return p.every((o) => /^(0|[1-9]\d{0,2})$/.test(o) && Number(o) <= 255);
}

export function ipToInt(ip) {
  if (!isIPv4(ip)) throw new Error('Invalid IPv4 address');
  return ip.trim().split('.').reduce((a, o) => ((a << 8) | Number(o)) >>> 0, 0) >>> 0;
}

export function intToIp(n) {
  return [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
}

/** Accepts 24 or "/24". Returns integer prefix or null. */
export function parsePrefix(p) {
  const m = String(p).trim().match(/^\/?(\d{1,2})$/);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 0 && n <= 32 ? n : null;
}

export function prefixToMaskInt(prefix) {
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
}

/** Dotted mask -> prefix, or null if the mask is non-contiguous/invalid. */
export function maskToPrefix(mask) {
  if (!isIPv4(mask)) return null;
  const n = ipToInt(mask);
  const bin = n.toString(2).padStart(32, '0');
  if (!/^1*0*$/.test(bin)) return null;
  return bin.indexOf('0') === -1 ? 32 : bin.indexOf('0');
}

/**
 * Subnet calculator. `input` may be "192.0.2.10/24" or "192.0.2.10 255.255.255.0".
 * /31 (RFC 3021 point-to-point) and /32 (host) are handled explicitly.
 */
export function subnetCalc(input) {
  const t = String(input).trim();
  let ip, prefix;
  const parts = t.split(/[\s/]+/).filter(Boolean);
  if (parts.length !== 2) throw new Error('Use "a.b.c.d/nn" or "a.b.c.d mask"');
  ip = parts[0];
  if (!isIPv4(ip)) throw new Error('Invalid IPv4 address');
  prefix = parts[1].includes('.') ? maskToPrefix(parts[1]) : parsePrefix(parts[1]);
  if (prefix === null) throw new Error('Invalid prefix length or non-contiguous mask');
  const maskInt = prefixToMaskInt(prefix);
  const ipInt = ipToInt(ip);
  const net = (ipInt & maskInt) >>> 0;
  const bcast = (net | (~maskInt >>> 0)) >>> 0;
  const total = 2 ** (32 - prefix);
  let usable, first, last;
  if (prefix === 32) { usable = 1; first = last = net; }
  else if (prefix === 31) { usable = 2; first = net; last = bcast; }
  else { usable = total - 2; first = net + 1; last = bcast - 1; }
  return {
    ip, prefix,
    mask: intToIp(maskInt),
    wildcard: intToIp(~maskInt >>> 0),
    network: intToIp(net),
    broadcast: prefix >= 31 ? 'n/a' : intToIp(bcast),
    firstHost: intToIp(first),
    lastHost: intToIp(last),
    totalAddresses: total,
    usableHosts: usable,
    ipClass: ipClass(ipInt),
    scope: ipScope(ipInt),
    binaryMask: prefixToMaskInt(prefix).toString(2).padStart(32, '0').replace(/(.{8})(?=.)/g, '$1.'),
  };
}

function ipClass(n) {
  const a = n >>> 24;
  if (a < 128) return 'A';
  if (a < 192) return 'B';
  if (a < 224) return 'C';
  if (a < 240) return 'D (multicast)';
  return 'E (reserved)';
}

export function ipScope(n) {
  const a = n >>> 24, b = (n >>> 16) & 255;
  if (a === 10) return 'Private (RFC 1918)';
  if (a === 172 && b >= 16 && b <= 31) return 'Private (RFC 1918)';
  if (a === 192 && b === 168) return 'Private (RFC 1918)';
  if (a === 127) return 'Loopback';
  if (a === 169 && b === 254) return 'Link-local (APIPA)';
  if (a === 100 && b >= 64 && b <= 127) return 'CGNAT (RFC 6598)';
  if ((n >>> 8) === 0xc00002 || (n >>> 8) === 0xc63364 || (n >>> 8) === 0xcb0071) return 'Documentation (RFC 5737)';
  if (a >= 224) return 'Multicast/Reserved';
  return 'Public';
}

/** Is `ip` inside `cidr` ("192.0.2.0/24")? */
export function ipInCidr(ip, cidr) {
  try {
    const [net, p] = cidr.split('/');
    const prefix = parsePrefix(p);
    if (!isIPv4(ip) || !isIPv4(net) || prefix === null) return false;
    const m = prefixToMaskInt(prefix);
    return (ipToInt(ip) & m) >>> 0 === (ipToInt(net) & m) >>> 0;
  } catch { return false; }
}

/** Split a CIDR into equal subnets of newPrefix (capped to keep the UI responsive). */
export function splitSubnet(cidr, newPrefix, cap = 256) {
  const c = subnetCalc(cidr);
  if (newPrefix < c.prefix || newPrefix > 32) throw new Error('New prefix must be longer than the original and <= 32');
  const count = 2 ** (newPrefix - c.prefix);
  const size = 2 ** (32 - newPrefix);
  const base = ipToInt(c.network);
  const out = [];
  for (let i = 0; i < Math.min(count, cap); i++) out.push(`${intToIp(base + i * size)}/${newPrefix}`);
  return { count, subnets: out, truncated: count > cap };
}

// ---------- MAC ----------
export function macDigits(s) {
  return String(s || '').replace(/[^0-9a-fA-F]/g, '').toLowerCase();
}
export function isMac(s) {
  const t = String(s || '').trim();
  if (!/^([0-9a-fA-F]{2}([:-])){5}[0-9a-fA-F]{2}$|^([0-9a-fA-F]{4}\.){2}[0-9a-fA-F]{4}$|^[0-9a-fA-F]{12}$/.test(t)) return false;
  return macDigits(t).length === 12;
}
export function formatMac(s) {
  const d = macDigits(s);
  if (d.length !== 12) throw new Error('A MAC address has exactly 12 hex digits');
  return {
    colon: d.match(/../g).join(':'),
    colonUpper: d.match(/../g).join(':').toUpperCase(),
    hyphen: d.match(/../g).join('-'),
    cisco: d.match(/..../g).join('.'),
    plain: d,
    oui: d.slice(0, 6).toUpperCase(),
    multicast: (parseInt(d.slice(0, 2), 16) & 1) === 1,
    localAdmin: (parseInt(d.slice(0, 2), 16) & 2) === 2,
  };
}
export function normalizeMac(s) {
  const d = macDigits(s);
  return d.length === 12 ? d.match(/../g).join(':') : String(s || '').trim();
}

export function isVlan(v) {
  const s = String(v ?? '').trim();
  return /^\d{1,4}$/.test(s) && Number(s) >= 1 && Number(s) <= 4094;
}

// ---------- RF / throughput ----------
export const dbmToMw = (dbm) => 10 ** (dbm / 10);
export const mwToDbm = (mw) => {
  if (!(mw > 0)) throw new Error('Power must be > 0 mW');
  return 10 * Math.log10(mw);
};

/** Free-space path loss in dB. d in km, f in MHz. */
export const fspl = (dKm, fMHz) => 20 * Math.log10(dKm) + 20 * Math.log10(fMHz) + 32.44;

/** Simple link budget: Pr = Ptx + Gtx + Grx - FSPL - misc losses. */
export function linkBudget({ txDbm, txGainDbi, rxGainDbi, lossDb, dKm, fMHz, rxSensDbm }) {
  const path = fspl(dKm, fMHz);
  const rx = txDbm + txGainDbi + rxGainDbi - path - lossDb;
  return { fsplDb: path, rxDbm: rx, marginDb: rxSensDbm === undefined || rxSensDbm === '' ? null : rx - rxSensDbm };
}

export const UNITS = { bps: 1, kbps: 1e3, Mbps: 1e6, Gbps: 1e9, Tbps: 1e12 };
export const BYTE_UNITS = { 'B/s': 8, 'KB/s': 8e3, 'MB/s': 8e6, 'GB/s': 8e9, 'KiB/s': 8192, 'MiB/s': 8388608 };
export function convertRate(value, from, to) {
  const all = { ...UNITS, ...BYTE_UNITS };
  if (!(from in all) || !(to in all)) throw new Error('Unknown unit');
  return (value * all[from]) / all[to];
}

/** Time to transfer `sizeMB` megabytes at `mbps` megabits per second. */
export const transferSeconds = (sizeMB, mbps) => (sizeMB * 8) / mbps;

export function rssiQuality(rssi) {
  if (rssi >= -50) return 'Excellent (very close to AP)';
  if (rssi >= -60) return 'Very good';
  if (rssi >= -67) return 'Good - meets typical voice/video design target (-67 dBm)';
  if (rssi >= -70) return 'Fair - usable for data, marginal for real-time apps';
  if (rssi >= -80) return 'Poor - expect retries and rate drops';
  return 'Unusable for reliable service';
}
export function snrQuality(snr) {
  if (snr >= 40) return 'Excellent';
  if (snr >= 25) return 'Good - supports high data rates';
  if (snr >= 15) return 'Fair - lower data rates';
  if (snr >= 10) return 'Poor';
  return 'Unusable';
}

/** Evaluate ping results against user-supplied thresholds. */
export function evalPing({ sent, received, avgMs, maxMs, lossLimitPct = 0, avgLimitMs = 100 }) {
  if (!(sent > 0) || received < 0 || received > sent) throw new Error('Sent must be > 0 and received between 0 and sent');
  const lossPct = ((sent - received) / sent) * 100;
  const findings = [];
  if (lossPct > lossLimitPct) findings.push(`Packet loss ${lossPct.toFixed(1)}% exceeds limit ${lossLimitPct}%`);
  if (avgMs > avgLimitMs) findings.push(`Average latency ${avgMs} ms exceeds limit ${avgLimitMs} ms`);
  if (maxMs !== undefined && !Number.isNaN(maxMs) && avgMs > 0 && maxMs > avgMs * 5) findings.push('Max latency is >5x average: possible jitter or congestion');
  return { lossPct, pass: findings.length === 0, findings };
}

// ---------- Duplicate detection ----------
/** Returns Map<value, items[]> for values appearing on more than one item. */
export function findDuplicates(items, key, normalize = (v) => String(v).trim().toLowerCase()) {
  const m = new Map();
  for (const it of items) {
    const raw = it[key];
    if (raw === undefined || raw === null || String(raw).trim() === '') continue;
    const k = normalize(raw);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(it);
  }
  return new Map([...m].filter(([, v]) => v.length > 1));
}
