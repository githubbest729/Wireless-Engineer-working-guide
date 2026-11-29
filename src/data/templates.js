// Configuration templates. EXAMPLES ONLY. Placeholders use <NAME> and are replaced by the template tool.
// No credentials, real addresses, or employer-specific values. Review before applying to production.

const T = (id, name, vendor, desc, body) => ({ id, name, vendor, desc, body: body.trim() });
const IOS = 'Cisco IOS / IOS-XE (example)';

export const TEMPLATES = [
  T('access-port', 'Access switch port', IOS, 'Single access port for an end device.',
`interface <ACCESS_INTERFACE>
 description <PORT_DESCRIPTION>
 switchport mode access
 switchport access vlan <VLAN_ID>
 spanning-tree portfast
 spanning-tree bpduguard enable
 no shutdown`),
  T('trunk-port', 'Trunk port', IOS, 'Dot1q trunk to a controller/switch/AP.',
`interface <UPLINK_INTERFACE>
 description <PORT_DESCRIPTION>
 switchport mode trunk
 switchport trunk native vlan <NATIVE_VLAN_ID>
 switchport trunk allowed vlan <ALLOWED_VLANS>
 no shutdown`),
  T('vlan', 'VLAN configuration', IOS, 'Create a VLAN.',
`vlan <VLAN_ID>
 name <VLAN_NAME>`),
  T('mgmt-svi', 'Management interface (SVI)', IOS, 'Management VLAN interface and default gateway.',
`interface Vlan<MGMT_VLAN_ID>
 description MANAGEMENT
 ip address <MANAGEMENT_IP> <SUBNET_MASK>
 no shutdown
!
ip default-gateway <GATEWAY_IP>`),
  T('ap-port', 'Wireless AP connectivity (PoE access port)', IOS, 'Port for a locally switched AP in one VLAN. Flexible/trunked APs differ by vendor.',
`interface <AP_INTERFACE>
 description AP-<AP_HOSTNAME>
 switchport mode access
 switchport access vlan <AP_VLAN_ID>
 power inline auto
 spanning-tree portfast
 no shutdown`),
  T('dhcp-relay', 'DHCP relay', IOS, 'Forward client DHCP broadcasts to a server.',
`interface Vlan<CLIENT_VLAN_ID>
 ip helper-address <DHCP_SERVER_IP>`),
  T('snmp', 'SNMP (v3)', IOS, 'SNMPv3 skeleton. Secrets are placeholders: set them from your secrets vault, never save them here.',
`snmp-server group <SNMP_GROUP> v3 priv
snmp-server user <SNMP_USER> <SNMP_GROUP> v3 auth sha <AUTH_SECRET> priv aes 128 <PRIV_SECRET>
snmp-server location <SITE_LOCATION>`),
  T('ntp', 'NTP', IOS, 'Time sync.',
`ntp server <NTP_SERVER_IP>
clock timezone <TIMEZONE_NAME> <UTC_OFFSET_HOURS>`),
  T('syslog', 'Syslog', IOS, 'Remote logging.',
`logging host <SYSLOG_SERVER_IP>
logging trap informational
service timestamps log datetime msec`),
  T('lldp', 'LLDP', IOS, 'Enable LLDP globally.',
`lldp run`),
  T('port-security', 'Port security', IOS, 'Limit MACs on an access port.',
`interface <ACCESS_INTERFACE>
 switchport port-security
 switchport port-security maximum <MAX_MACS>
 switchport port-security violation restrict`),
  T('if-desc', 'Interface description', IOS, 'Standard description format.',
`interface <INTERFACE>
 description <SITE_ID>|<DEVICE_HOSTNAME>|<REMOTE_INTERFACE>`),
  T('junos-access', 'Access port', 'Juniper Junos EX (example; ELS syntax)', 'Access port on Junos.',
`set interfaces <ACCESS_INTERFACE> description "<PORT_DESCRIPTION>"
set interfaces <ACCESS_INTERFACE> unit 0 family ethernet-switching interface-mode access
set interfaces <ACCESS_INTERFACE> unit 0 family ethernet-switching vlan members <VLAN_NAME>`),
  T('linux-static', 'Static IP (temporary test)', 'Linux iproute2', 'Temporary address for a laptop on a test VLAN. Not persistent.',
`sudo ip addr add <HOST_IP>/<PREFIX> dev <NIC>
sudo ip route add default via <GATEWAY_IP>`),
  T('std-deploy', 'Standard deployment configuration', IOS, 'Combined skeleton: hostname, VLAN, management, NTP, syslog, LLDP, uplink and AP port.',
`hostname <DEVICE_HOSTNAME>
!
vlan <MGMT_VLAN_ID>
 name MANAGEMENT
vlan <AP_VLAN_ID>
 name <AP_VLAN_NAME>
!
interface Vlan<MGMT_VLAN_ID>
 ip address <MANAGEMENT_IP> <SUBNET_MASK>
 no shutdown
ip default-gateway <GATEWAY_IP>
!
ntp server <NTP_SERVER_IP>
logging host <SYSLOG_SERVER_IP>
lldp run
!
interface <UPLINK_INTERFACE>
 description UPLINK-<UPSTREAM_DEVICE>
 switchport mode trunk
 switchport trunk allowed vlan <ALLOWED_VLANS>
!
interface <AP_INTERFACE>
 description AP-<AP_HOSTNAME>
 switchport mode access
 switchport access vlan <AP_VLAN_ID>
 power inline auto
 spanning-tree portfast`),
];

/** Extract unique <PLACEHOLDER> names in order of appearance. */
export function extractVars(body) {
  const seen = [];
  for (const m of body.matchAll(/<([A-Z][A-Z0-9_]*)>/g)) if (!seen.includes(m[1])) seen.push(m[1]);
  return seen;
}

/** Replace variables; unfilled ones remain as <NAME> so they are easy to spot. */
export function renderTemplate(body, values) {
  return body.replace(/<([A-Z][A-Z0-9_]*)>/g, (all, k) => (values[k] !== undefined && String(values[k]).trim() !== '' ? String(values[k]).trim() : all));
}
export const unresolved = (text) => extractVars(text);
