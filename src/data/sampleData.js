// SAMPLE DATA ONLY. Uses RFC 5737 documentation IPs and RFC 7042 documentation MACs.
// Every record carries sample:true so it can be removed in Settings.
import { bulkPut, kvGet, kvSet } from '../lib/db.js';

export async function seedSampleData() {
  if (await kvGet('seeded', false)) return;
  await bulkPut('sites', [
    { id: 'sample-site-1', sample: true, siteId: 'SAMPLE-001', siteName: 'Sample Branch Office', location: 'Example City (sample)', siteType: 'Branch', deployDate: '2026-12-01', technician: 'Sample Technician', remoteEngineer: 'You', equipModel: 'Sample-AP-100', serial: 'SN-SAMPLE-0001', mac: '00:00:5e:00:53:01', mgmtIp: '192.0.2.21', vlan: '20', switchHost: 'SW-SAMPLE-001', switchPort: 'Gi1/0/12', apHost: 'AP-SAMPLE-001', apLocation: 'Ceiling, open office (sample)', ssid: 'SAMPLE-CORP / SAMPLE-GUEST', uplink: 'Gi1/0/48 trunk to distribution', media: 'Copper', rack: 'Cabinet A, U12', power: 'PoE from SW-SAMPLE-001', notes: 'This is sample data. Delete it from Settings.', status: 'Planned' },
  ]);
  await bulkPut('assets', [
    { id: 'sample-asset-1', sample: true, site: 'SAMPLE-001', hostname: 'AP-SAMPLE-001', type: 'Access Point', manufacturer: 'SampleVendor', model: 'Sample-AP-100', serial: 'SN-SAMPLE-0001', mac: '00:00:5e:00:53:01', ip: '192.0.2.21', subnet: '192.0.2.0/24', gateway: '192.0.2.1', vlan: '20', rack: 'Ceiling', port: 'Gi1/0/12', firmware: '1.0.0', installDate: '', status: 'Planned', warranty: '', notes: 'sample' },
    { id: 'sample-asset-2', sample: true, site: 'SAMPLE-001', hostname: 'SW-SAMPLE-001', type: 'Switch', manufacturer: 'SampleVendor', model: 'Sample-SW-24P', serial: 'SN-SAMPLE-0002', mac: '00:00:5e:00:53:02', ip: '192.0.2.2', subnet: '192.0.2.0/24', gateway: '192.0.2.1', vlan: '10', rack: 'Cabinet A, U10', port: '', firmware: '1.0.0', installDate: '', status: 'Planned', warranty: '', notes: 'sample' },
  ]);
  await bulkPut('links', [
    { id: 'sample-link-1', sample: true, hostname: 'SW-SAMPLE-001', model: 'Sample-SW-24P', role: 'Access switch', iface: 'Gi1/0/48', remoteDevice: 'DS-SAMPLE-01', remoteIface: 'Gi1/0/1', vlan: 'trunk', speed: '1G', duplex: 'full', cable: 'Fiber', status: 'Planned', notes: 'sample uplink' },
    { id: 'sample-link-2', sample: true, hostname: 'SW-SAMPLE-001', model: 'Sample-SW-24P', role: 'Access switch', iface: 'Gi1/0/12', remoteDevice: 'AP-SAMPLE-001', remoteIface: 'eth0', vlan: '20', speed: '1G', duplex: 'full', cable: 'Copper', status: 'Planned', notes: 'sample AP port' },
    { id: 'sample-dev-1', sample: true, hostname: 'DS-SAMPLE-01', model: 'Sample-DS', role: 'Distribution switch', iface: '', remoteDevice: '', remoteIface: '', vlan: '', speed: '', duplex: '', cable: '', status: '', notes: 'device only' },
  ]);
  await bulkPut('notes', [
    { id: 'sample-note-1', sample: true, title: 'Welcome (sample note)', category: 'Lessons learned', site: '', body: 'Always ask the technician to read back the port label before moving any cable.' },
  ]);
  await kvSet('seeded', true);
}
