import test from 'node:test';
import assert from 'node:assert/strict';
import { isIPv4, subnetCalc, maskToPrefix, formatMac, isMac, isVlan, dbmToMw, mwToDbm, ipInCidr, splitSubnet, convertRate, evalPing, findDuplicates, fspl } from '../src/lib/net.js';
import { parseCSV, csvToObjects, objectsToCSV } from '../src/lib/csv.js';

test('isIPv4', () => {
  assert.ok(isIPv4('192.0.2.1'));
  assert.ok(!isIPv4('256.1.1.1'));
  assert.ok(!isIPv4('1.2.3'));
  assert.ok(!isIPv4('01.2.3.4'));
  assert.ok(!isIPv4('a.b.c.d'));
});

test('subnetCalc /24, /26, /31, /32 and mask input', () => {
  const a = subnetCalc('192.0.2.77/24');
  assert.equal(a.network, '192.0.2.0'); assert.equal(a.broadcast, '192.0.2.255');
  assert.equal(a.usableHosts, 254); assert.equal(a.firstHost, '192.0.2.1'); assert.equal(a.lastHost, '192.0.2.254');
  const b = subnetCalc('198.51.100.70/26');
  assert.equal(b.network, '198.51.100.64'); assert.equal(b.broadcast, '198.51.100.127'); assert.equal(b.usableHosts, 62);
  const c = subnetCalc('203.0.113.4/31'); assert.equal(c.usableHosts, 2);
  const d = subnetCalc('203.0.113.4/32'); assert.equal(d.usableHosts, 1);
  const e = subnetCalc('10.1.2.3 255.255.252.0'); assert.equal(e.prefix, 22); assert.equal(e.network, '10.1.0.0');
  assert.throws(() => subnetCalc('10.1.2.3/33'));
  assert.throws(() => subnetCalc('10.1.2.3 255.0.255.0'));
});

test('maskToPrefix', () => {
  assert.equal(maskToPrefix('255.255.255.0'), 24);
  assert.equal(maskToPrefix('0.0.0.0'), 0);
  assert.equal(maskToPrefix('255.255.255.255'), 32);
  assert.equal(maskToPrefix('255.0.255.0'), null);
});

test('ipInCidr and splitSubnet', () => {
  assert.ok(ipInCidr('192.0.2.5', '192.0.2.0/24'));
  assert.ok(!ipInCidr('192.0.3.5', '192.0.2.0/24'));
  const s = splitSubnet('192.0.2.0/24', 26);
  assert.equal(s.count, 4); assert.deepEqual(s.subnets, ['192.0.2.0/26', '192.0.2.64/26', '192.0.2.128/26', '192.0.2.192/26']);
});

test('MAC handling', () => {
  assert.ok(isMac('00:00:5E:00:53:01')); assert.ok(isMac('0000.5e00.5301')); assert.ok(isMac('00-00-5e-00-53-01')); assert.ok(isMac('00005e005301'));
  assert.ok(!isMac('00:00:5E:00:53')); assert.ok(!isMac('ZZ:00:5E:00:53:01'));
  const f = formatMac('00005E005301');
  assert.equal(f.colon, '00:00:5e:00:53:01'); assert.equal(f.cisco, '0000.5e00.5301'); assert.equal(f.oui, '00005E');
});

test('VLAN range', () => {
  assert.ok(isVlan('1')); assert.ok(isVlan(4094)); assert.ok(!isVlan(0)); assert.ok(!isVlan(4095)); assert.ok(!isVlan('abc'));
});

test('RF math', () => {
  assert.ok(Math.abs(dbmToMw(0) - 1) < 1e-9); assert.ok(Math.abs(dbmToMw(20) - 100) < 1e-9);
  assert.ok(Math.abs(mwToDbm(1000) - 30) < 1e-9);
  assert.ok(Math.abs(fspl(1, 2400) - 100.04) < 0.1);
});

test('convertRate', () => {
  assert.equal(convertRate(1, 'Gbps', 'Mbps'), 1000);
  assert.equal(convertRate(100, 'MB/s', 'Mbps'), 800);
});

test('evalPing', () => {
  assert.equal(evalPing({ sent: 100, received: 100, avgMs: 10 }).pass, true);
  const r = evalPing({ sent: 100, received: 90, avgMs: 10 });
  assert.equal(r.pass, false); assert.equal(r.lossPct, 10);
  assert.throws(() => evalPing({ sent: 0, received: 0, avgMs: 1 }));
});

test('findDuplicates', () => {
  const d = findDuplicates([{ ip: '192.0.2.1' }, { ip: '192.0.2.1 ' }, { ip: '192.0.2.2' }, { ip: '' }], 'ip');
  assert.equal(d.size, 1);
});

test('CSV round trip with quotes, commas, newlines and formula neutralising', () => {
  const rows = parseCSV('a,b\r\n"x,1","he said ""hi"""\r\n"multi\nline",z\r\n');
  assert.deepEqual(rows, [['a', 'b'], ['x,1', 'he said "hi"'], ['multi\nline', 'z']]);
  const objs = csvToObjects('h,i\n1,2\n3,4');
  assert.deepEqual(objs, [{ h: '1', i: '2' }, { h: '3', i: '4' }]);
  const out = objectsToCSV([{ a: '=1+1', b: 'ok,ok' }], ['a', 'b']);
  assert.equal(out, "a,b\r\n'=1+1,\"ok,ok\"");
});
