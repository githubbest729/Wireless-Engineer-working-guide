// Validation items. `required` is the default acceptance criteria; the user can change it per site.
// Commands are examples: syntax is platform specific (see Command Reference).

const V = (id, name, purpose, method, expected, failure, fix, required = true, wireless = false) =>
  ({ id, name, purpose, method, expected, failure, fix, required, wireless });

export const VALIDATION_ITEMS = [
  V('power', 'Device power and boot status', 'Confirms the device is powered and completed boot.', 'Check LEDs per vendor guide; console/CLI "show version" (Cisco) / uptime.', 'Steady/normal LED pattern; device reachable; uptime matches the install time.', 'Boot loop, amber/red status LED, no response.', 'Check power source/PoE budget, reseat, review console boot log, swap unit if hardware fault.'),
  V('link', 'Physical link status', 'Confirms Layer 1 connectivity.', 'Cisco IOS: show interfaces status | Linux: ip link / ethtool <if>', 'Port "connected"; link LED lit.', 'notconnect / err-disabled / link LED off.', 'Re-seat or replace cable, check optic/fibre, check port is not shut down or err-disabled.'),
  V('updown', 'Interface up/up', 'Layer 1 and Layer 2 line protocol are both up.', 'Cisco IOS: show ip interface brief | Junos: show interfaces terse', 'Status "up", Protocol "up" for the uplink and management interface.', 'up/down or down/down.', 'up/down: check keepalives, encapsulation, remote end. down/down: physical fault or admin shutdown.'),
  V('speed', 'Link speed and duplex', 'Detects negotiation mismatches that cause errors and slowness.', 'Cisco IOS: show interfaces status ; Linux: ethtool <if>', 'Speed/duplex as designed (e.g. a-full / a-1000 for auto-negotiated gigabit).', 'half duplex, 100 Mb on a gigabit design, rising CRC/late-collision counters.', 'Set both ends to auto (or both fixed), replace cable (Cat5e/6 required for gigabit), check optic type.'),
  V('vlan', 'VLAN verification', 'Confirms the port/trunk carries the right VLANs.', 'Cisco IOS: show vlan brief ; show interfaces trunk', 'Access port in the correct VLAN; trunk allows the required VLANs and native VLAN matches both ends.', 'Client on the wrong VLAN; VLAN missing from the trunk allowed list; native VLAN mismatch.', 'Correct access VLAN, add VLAN to trunk allowed list on both ends, align the native VLAN.'),
  V('ip', 'IP address verification', 'Management/client addressing is correct and unique.', 'Cisco IOS: show ip interface brief ; Windows: ipconfig /all ; Linux: ip addr', 'Address, mask and gateway match the site record; no duplicate address reported.', 'APIPA 169.254.x.x, wrong subnet, duplicate IP warnings.', 'Fix address/mask, check IPAM for conflicts, verify DHCP scope or static assignment.'),
  V('dhcp', 'DHCP validation', 'Clients obtain valid leases.', 'Windows: ipconfig /renew ; Linux: nmcli/dhclient -v ; Cisco: show ip dhcp binding', 'Lease received with correct subnet, gateway, DNS.', 'No offer, APIPA address, wrong scope.', 'Verify VLAN, helper-address / DHCP relay, DHCP server scope and reachability.', true, false),
  V('gateway', 'Gateway reachability', 'Confirms the first-hop router responds.', 'ping <gateway> ; Windows: ping -n 10 <gateway>', '0% loss with low latency (LAN typically a few ms).', 'Request timed out; high latency.', 'Check VLAN, mask, gateway address, ARP (show arp / arp -a), upstream link.'),
  V('dns', 'DNS resolution', 'Names resolve through the intended resolvers.', 'nslookup <name> ; Linux: resolvectl query / dig <name>', 'Correct address returned from the expected server.', 'Timeout, NXDOMAIN for known names, wrong server.', 'Check DNS server option from DHCP, reachability to DNS, firewall rules on UDP/TCP 53.'),
  V('ping', 'Ping tests', 'Basic end-to-end reachability to defined targets.', 'ping -n 20 <target> (Windows) / ping -c 20 <target> (Linux, Cisco: ping <target> repeat 20)', 'Replies from all defined targets within site thresholds.', 'Timeouts or intermittent replies.', 'Work up the stack: link, VLAN, IP, gateway, routing, firewall/ACL.'),
  V('trace', 'Traceroute', 'Identifies path and where it breaks.', 'Windows: tracert <target> ; Linux: traceroute <target>', 'Path follows the expected hops; completes to destination.', 'Stops at a hop, loops, unexpected path.', 'Investigate the last responding hop; check routing/ACLs. Note some hops block ICMP by design.', false),
  V('loss', 'Packet loss', 'Quantifies loss against the acceptance threshold.', 'Extended ping (100+ packets) and read the summary', 'Loss at or below the site threshold (often 0%).', 'Loss > threshold, bursty drops.', 'Check duplex/CRC errors, cable, RF interference (wireless), congestion.'),
  V('latency', 'Latency', 'Confirms delay is within expectations.', 'Ping min/avg/max; compare with baseline for that link type', 'Average within threshold; max not far above average.', 'High or spiky RTT.', 'Look for congestion, a long path, bufferbloat, wireless retries.', false),
  V('throughput', 'Throughput testing', 'Confirms usable capacity.', 'iperf3 between two test endpoints (requires an agreed test server) or approved speed-test method', 'Throughput within agreed % of the link or service rate.', 'Far below contracted/negotiated rate.', 'Check negotiated speed, duplex, errors, QoS/shapers, test-host limits (CPU, Wi-Fi client).', false),
  V('assoc', 'Wireless association', 'A client can associate and authenticate to the SSID.', 'Controller/AP client table; client OS Wi-Fi status', 'Client associated with the expected SSID, band and AP.', 'Association/authentication failures, wrong SSID/VLAN mapping.', 'Check SSID-to-VLAN mapping, security settings, RADIUS reachability, country code.', true, true),
  V('rssi', 'RSSI and SNR', 'Confirms signal quality at the intended coverage area.', 'Client Wi-Fi tools or controller client stats', 'RSSI about -67 dBm or better and SNR 25 dB or better is a common design target (confirm against the site design).', 'Weak signal, low SNR, high retries.', 'Check AP placement, power/antenna, obstructions, noise sources.', true, true),
  V('channel', 'Channel and interference checks', 'Detects co-channel/adjacent interference and DFS issues.', 'Controller RRM/radio statistics; Wi-Fi analyser', 'Channel plan matches design; utilisation and interference are acceptable.', 'High channel utilisation, radar (DFS) events, overlapping channels.', 'Adjust channel plan/width and power per design; identify non-Wi-Fi interferers.', false, true),
  V('client', 'Client connectivity', 'A real client reaches required services.', 'From a client: ping gateway, resolve DNS, load a service page or test app', 'Client has IP, DNS, and reaches defined services.', 'Associated but no connectivity.', 'Check DHCP, VLAN mapping, ACL/firewall, captive portal/authentication.'),
  V('nms', 'NMS visibility', 'Device is monitored and managed.', 'Confirm device appears in NMS with correct name/IP and status', 'Device listed, status up, polling/traps working.', 'Not discovered, unreachable, wrong IP/community/credentials.', 'Check SNMP/management config, ACLs, reachability from NMS, discovery job.'),
  V('alarm', 'Alarm verification', 'No unexpected active alarms.', 'Review NMS/controller alarms and device logs (show logging)', 'No unexpected critical/major alarms; expected alarms are acknowledged.', 'Active critical alarms, flapping interfaces.', 'Investigate each alarm; clear root cause before acceptance.'),
  V('backup', 'Configuration backup', 'Final configuration is stored.', 'Copy running config to the approved repository; record file name and time', 'Backup file exists and matches the running config.', 'No backup or stale backup.', 'Perform and verify backup before closing the change.'),
  V('asset', 'Asset record update', 'Records match the installed hardware.', 'Compare serial/MAC/IP in the asset record against device output and photos', 'Record complete and accurate.', 'Missing or mismatched serial/MAC/IP.', 'Correct the record; re-check duplicates in IPAM.'),
];

/**
 * Acceptance engine.
 * results: { [itemId]: 'pass'|'fail'|'na'|undefined }
 * required: { [itemId]: boolean }  (configurable acceptance criteria)
 * An item left unset counts as NOT completed. N/A is allowed only for non-required items,
 * or for required items flagged with a justification by the user (naJustified).
 */
export function evaluateAcceptance(results, required, naJustified = {}) {
  const failed = [], pending = [], blockedNA = [];
  let passed = 0, na = 0;
  for (const it of VALIDATION_ITEMS) {
    const r = results[it.id];
    const req = required[it.id] ?? it.required;
    if (r === 'pass') passed++;
    else if (r === 'na') {
      na++;
      if (req && !naJustified[it.id]) blockedNA.push(it);
    } else if (r === 'fail') { if (req) failed.push(it); }
    else if (req) pending.push(it);
  }
  const reqFailedAny = failed.length > 0;
  const ok = !reqFailedAny && pending.length === 0 && blockedNA.length === 0;
  return {
    status: ok ? 'ACCEPTED' : reqFailedAny ? 'NOT ACCEPTED - FAILURES' : 'INCOMPLETE',
    ok, failed, pending, blockedNA, passed, na, total: VALIDATION_ITEMS.length,
  };
}
