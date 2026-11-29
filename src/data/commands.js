// Command reference. Each entry is platform-specific. Syntax and output vary by OS version and model.
// Fields: platform, cmd, purpose, example, expected, interpret, relevance

const C = (platform, cmd, purpose, example, expected, interpret, relevance) => ({ platform, cmd, purpose, example, expected, interpret, relevance });
const IOS = 'Cisco IOS / IOS-XE';
const JUN = 'Juniper Junos';
const ARU = 'Aruba (AOS-CX / ArubaOS-Switch; verify OS)';
const LIN = 'Linux';
const WIN = 'Windows';

export const PLATFORMS = [IOS, JUN, ARU, LIN, WIN, 'Cross-platform'];

export const COMMANDS = [
  C(IOS, 'show interfaces status', 'One-line status, VLAN, duplex, speed and type for every port.', 'show interfaces status', 'Gi1/0/12 connected 20 a-full a-1000 10/100/1000BaseTX', 'connected = link up. notconnect = no link. err-disabled = protection shutdown. "a-" prefix = auto-negotiated.', 'First check for any link or negotiation fault.'),
  C(IOS, 'show interfaces description', 'Shows admin/line status with the port description.', 'show interfaces description', 'Gi1/0/12 up up AP-SITE01-01', 'Status/Protocol both "up" is healthy. Check descriptions match the port map.', 'Confirms the technician is on the documented port.'),
  C(IOS, 'show interfaces <int>', 'Detailed counters and state for one interface.', 'show interfaces GigabitEthernet1/0/12', 'GigabitEthernet1/0/12 is up, line protocol is up ... 0 CRC', 'Rising CRC, input errors or collisions indicate a physical problem. Output drops indicate congestion.', 'Diagnose errors, duplex and speed.'),
  C(IOS, 'show interfaces trunk', 'Lists trunk ports, native VLAN and allowed/active VLANs.', 'show interfaces trunk', 'Gi1/0/48 on 802.1q trunking 1 ; allowed 1-4094 ; forwarding 10,20', 'A VLAN missing from "forwarding" will not pass traffic on that trunk.', 'VLAN mismatch and AP/controller uplinks.'),
  C(IOS, 'show vlan brief', 'VLAN list and access-port membership.', 'show vlan brief', '10 MGMT active Gi1/0/1, Gi1/0/2', 'Verify the device port appears in the intended VLAN. Trunk ports do not appear here.', 'Confirm VLAN exists and port assignment.'),
  C(IOS, 'show mac address-table', 'Learned MAC addresses per VLAN/port.', 'show mac address-table interface Gi1/0/12', '10 0000.5e00.5301 DYNAMIC Gi1/0/12', 'Seeing the device MAC on the expected port and VLAN confirms L2 connectivity.', 'Locate a device and verify it is on the correct port.'),
  C(IOS, 'show ip interface brief', 'Interface IP addresses and up/down state.', 'show ip interface brief', 'Vlan10 192.0.2.2 YES manual up up', 'Verify IP, Status and Protocol.', 'Management SVI and routed ports.'),
  C(IOS, 'show ip route', 'Routing table.', 'show ip route 198.51.100.0', 'S* 0.0.0.0/0 [1/0] via 192.0.2.1', 'Look for a route to the destination and the right next hop. "S*" is a static default route.', 'Routing problems.'),
  C(IOS, 'show arp', 'IP-to-MAC table on the device.', 'show ip arp', 'Internet 192.0.2.50 3 0000.5e00.5301 ARPA Vlan10', 'Missing entry = no L2 reply. Two MACs for one IP = duplicate.', 'Duplicate IP and L2 adjacency.'),
  C(IOS, 'show cdp neighbors', 'Cisco Discovery Protocol neighbours (Cisco-proprietary).', 'show cdp neighbors detail', 'Device ID, Local Intf, Port ID, platform', 'Confirms what is on the other end and which remote port. Not all vendors speak CDP.', 'Verify cabling against the port map.'),
  C(IOS, 'show lldp neighbors', 'IEEE 802.1AB neighbours (multi-vendor). LLDP must be enabled.', 'show lldp neighbors detail', 'Neighbour system name and port ID', 'Works across vendors if both ends run LLDP.', 'Verify cabling in mixed-vendor environments.'),
  C(IOS, 'show logging', 'Device log buffer.', 'show logging | include Gi1/0/12', '%LINK-3-UPDOWN: Interface Gi1/0/12, changed state to up', 'Look for link flaps, err-disable and PoE events with timestamps.', 'Correlate events with the field activity.'),
  C(IOS, 'show power inline', 'PoE budget and per-port status.', 'show power inline', 'Gi1/0/12 auto on 15.4 AIR-AP... 4 30.0', 'Check Admin/Oper and Power draw. Compare against the available budget.', 'AP will not power or reboots.'),
  C(IOS, 'show interfaces transceiver detail', 'Optic DOM data: Tx/Rx power, temperature.', 'show interfaces transceiver detail', 'Rx power -8.2 dBm', 'Compare to the optic datasheet; very low Rx suggests dirty/long/bent fibre. Support varies by optic and platform.', 'Fibre problems.'),
  C(IOS, 'show running-config interface <int>', 'Configuration of one interface.', 'show running-config interface Gi1/0/12', 'switchport access vlan 10 ...', 'Compare to the reviewed configuration.', 'Configuration verification.'),
  C(IOS, 'ping', 'ICMP reachability from the device.', 'ping 192.0.2.1 repeat 20', '!!!!! Success rate is 100 percent', '"." = timeout, "!" = reply. Use "source" to test from a specific interface.', 'Gateway and path tests.'),
  C(IOS, 'traceroute', 'Path to a destination.', 'traceroute 198.51.100.10', '1 192.0.2.1 1 msec ...', 'Shows hop-by-hop path. "* * *" can be filtered ICMP, not necessarily a failure.', 'Where does the path break.'),
  C(JUN, 'show interfaces terse', 'Interface status summary.', 'show interfaces terse', 'ge-0/0/12 up up', 'Admin/Link both up is healthy.', 'Equivalent of IOS "show ip interface brief" (Junos syntax).'),
  C(JUN, 'show vlans', 'VLAN list and members.', 'show vlans', 'MGMT 10 ge-0/0/12.0', 'Verify membership.', 'VLAN checks on Junos.'),
  C(JUN, 'show lldp neighbors', 'LLDP neighbours.', 'show lldp neighbors', 'Local Interface / Chassis ID / Port info', 'Confirm the remote device and port.', 'Cabling verification.'),
  C(JUN, 'show ethernet-switching table', 'MAC table on EX/QFX switches (ELS syntax).', 'show ethernet-switching table', 'VLAN MAC Interface', 'Confirm MAC learned on expected port.', 'L2 verification. Command depends on platform/Junos version.'),
  C(JUN, 'show poe interface', 'PoE state on EX switches.', 'show poe interface', 'ge-0/0/12 Enabled ON 15.4W', 'Check status and power.', 'AP power issues.'),
  C(ARU, 'show interface brief', 'Port summary (AOS-CX style; ArubaOS-Switch syntax differs).', 'show interface brief', 'Port Status Mode Speed ...', 'Confirm up state, speed, mode.', 'Verify exact syntax on your OS version.'),
  C(ARU, 'show lldp neighbor-info', 'LLDP neighbours (AOS-CX).', 'show lldp neighbor-info', 'Local port, chassis, port ID', 'Confirm cabling.', 'Vendor-specific syntax.'),
  C(ARU, 'show ap database', 'APs known to an ArubaOS controller (controller OS only).', 'show ap database', 'Name, Group, AP Type, Status', 'Status "Up" = AP joined the controller.', 'AP adoption checks on Aruba controllers. Applies only to ArubaOS controllers; other Aruba platforms differ.'),
  C(LIN, 'ip addr', 'Interface addresses.', 'ip addr show eth0', 'inet 192.0.2.50/24', 'Verify address and mask. "state UP" means link is up.', 'IP verification.'),
  C(LIN, 'ip route', 'Routing table.', 'ip route', 'default via 192.0.2.1 dev eth0', 'Check for a default route and correct metric.', 'Gateway issues.'),
  C(LIN, 'ip link', 'Link layer state.', 'ip link show', 'state UP', 'NO-CARRIER means no link.', 'Link checks.'),
  C(LIN, 'ethtool', 'NIC speed/duplex and link detected.', 'ethtool eth0', 'Speed: 1000Mb/s Duplex: Full Link detected: yes', 'Duplex/speed mismatches show here.', 'Negotiation faults.'),
  C(LIN, 'iw', 'Wireless interface tool.', 'iw dev wlan0 link', 'SSID, freq, signal: -58 dBm, tx bitrate', 'Signal and bitrate tell you RF quality.', 'RSSI testing.'),
  C(LIN, 'nmcli', 'NetworkManager CLI.', 'nmcli dev wifi list', 'SSID, CHAN, RATE, SIGNAL', 'Compare SSID/band/signal with design.', 'Wireless survey from a laptop.'),
  C(LIN, 'ping', 'ICMP test.', 'ping -c 20 192.0.2.1', '0% packet loss', 'Read loss and rtt min/avg/max.', 'Reachability.'),
  C(LIN, 'traceroute', 'Path discovery (may need package install).', 'traceroute 198.51.100.10', 'hop list', 'See where it stops.', 'Path issues.'),
  C(LIN, 'dig / resolvectl', 'DNS lookup.', 'dig @192.0.2.53 example.com', 'ANSWER SECTION with A record', 'Check status NOERROR and answer.', 'DNS validation.'),
  C(LIN, 'iperf3', 'Throughput test (requires iperf3 server you control).', 'iperf3 -c <server> -t 10', 'Bitrate summary', 'Compare to link rate. Use only on approved servers.', 'Throughput validation.'),
  C(WIN, 'ipconfig /all', 'Full IP configuration.', 'ipconfig /all', 'IPv4 Address, Subnet, Gateway, DHCP/DNS servers', '169.254.x.x = DHCP failed.', 'Client config verification.'),
  C(WIN, 'ipconfig /release and /renew', 'Release and renew DHCP lease.', 'ipconfig /release && ipconfig /renew', 'New lease', 'No lease after renew = DHCP/VLAN/relay issue.', 'DHCP validation.'),
  C(WIN, 'nslookup', 'DNS lookup.', 'nslookup example.com 192.0.2.53', 'Name, Address', 'Check server and answer.', 'DNS validation.'),
  C(WIN, 'arp -a', 'Local ARP cache.', 'arp -a', 'Internet Address / Physical Address', 'Check gateway MAC resolved.', 'L2 adjacency.'),
  C(WIN, 'ping', 'ICMP test.', 'ping -n 20 192.0.2.1', 'Lost = 0 (0% loss)', 'Read loss and times.', 'Reachability.'),
  C(WIN, 'tracert / pathping', 'Path discovery; pathping adds per-hop loss.', 'tracert 198.51.100.10', 'Hop list', 'Stops at last responding hop.', 'Path issues.'),
  C(WIN, 'netsh wlan show interfaces', 'Wi-Fi status of the Windows client.', 'netsh wlan show interfaces', 'SSID, BSSID, Signal %, Radio type, Channel', 'Signal is a percentage, not dBm. Check BSSID to confirm the AP.', 'Association and RF validation.'),
];
