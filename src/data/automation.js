// Module K: all scripts default to OFFLINE or READ-ONLY. None of them pushes configuration.

export const AUTOMATION_TOPICS = [
  { title: 'Python fundamentals for network engineers', body: 'Learn: variables, lists/dicts, loops, functions, f-strings, files, modules, virtual environments (python -m venv .venv). Use the standard library first: csv, json, ipaddress, argparse, pathlib, subprocess.' },
  { title: 'SSH automation concepts', body: 'SSH libraries open a CLI session, send commands and read output. Start READ-ONLY: only "show" commands. Use key-based auth or a secrets manager. Never hard-code or commit credentials. Test on a lab device first and always keep a console path.' },
  { title: 'Netmiko', body: 'Netmiko wraps SSH for many network OS types. Typical safe use: send_command("show version"). send_config_set() changes configuration, so use it only after review and approval, never automatically.' },
  { title: 'NAPALM', body: 'NAPALM provides a vendor-neutral API with getters (get_facts, get_interfaces) and config compare/commit. Use getters and compare_config() first (read-only). commit_config() changes devices, so require explicit approval.' },
  { title: 'Ansible fundamentals', body: 'Agentless automation using YAML playbooks and inventories. Use --check (dry run) and --diff first. Collections such as cisco.ios provide network modules. Keep secrets in Ansible Vault.' },
  { title: 'Ansible inventory', body: 'Inventory lists hosts and groups (INI or YAML). Use group_vars for site/vendor variables. Example: groups sites -> hosts. Use ansible_network_os and ansible_connection=ansible.netcommon.network_cli.' },
  { title: 'Jinja2 templates', body: 'Render configuration from variables: {{ hostname }}, loops {% for v in vlans %}. Rendering is offline and safe. Review the output before use. Fail on undefined variables (StrictUndefined).' },
  { title: 'Configuration backups', body: 'Automated "show running-config" collection to timestamped files, stored in an access-controlled repository. Strip secrets before sharing copies.' },
  { title: 'Automated validation', body: 'Run read-only checks (ping, show interfaces status, parse and compare to expected state) and produce a pass/fail report that a human reviews.' },
  { title: 'Deployment workflow automation', body: 'Chain: validate inputs -> render config -> human review -> (manual or approved) apply -> read-only validate -> report. Keep a human approval gate before any change.' },
];

export const SCRIPTS = [
  {
    id: 'csv-inventory', title: '1. Parse a CSV inventory', mode: 'Offline',
    explain: 'Reads inventory.csv (hostname,ip,site,model) into a list of dictionaries. No network access.',
    code: `import csv
from pathlib import Path

def load_inventory(path):
    with Path(path).open(newline="", encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))

if __name__ == "__main__":
    for row in load_inventory("inventory.csv"):
        print(row["hostname"], row["ip"], row["site"])`,
  },
  {
    id: 'validate-ip', title: '2. Validate IP addresses', mode: 'Offline',
    explain: 'Uses the standard ipaddress module, which rejects invalid addresses and leading-zero forms.',
    code: `import ipaddress

def check_ip(value):
    try:
        ip = ipaddress.ip_address(value.strip())
        return ip.version == 4
    except ValueError:
        return False

for v in ["192.0.2.10", "192.0.2.300", "abc"]:
    print(v, "valid" if check_ip(v) else "INVALID")`,
  },
  {
    id: 'dup-ip', title: '3. Detect duplicate IP addresses', mode: 'Offline',
    explain: 'Counts addresses in the inventory and reports any used more than once.',
    code: `from collections import defaultdict
import csv

seen = defaultdict(list)
with open("inventory.csv", newline="", encoding="utf-8-sig") as f:
    for row in csv.DictReader(f):
        seen[row["ip"].strip()].append(row["hostname"])

dups = {ip: hosts for ip, hosts in seen.items() if len(hosts) > 1}
print("Duplicates:", dups or "none")`,
  },
  {
    id: 'gen-config', title: '4. Generate switch configuration (Jinja2)', mode: 'Offline (renders text only)',
    explain: 'Renders a configuration from variables. Writes a file only. It never connects to a device. Review before applying.',
    code: `# pip install jinja2
from jinja2 import Environment, StrictUndefined

TEMPLATE = """hostname {{ hostname }}
vlan {{ mgmt_vlan }}
 name MANAGEMENT
interface Vlan{{ mgmt_vlan }}
 ip address {{ mgmt_ip }} {{ mask }}
{% for p in ap_ports %}interface {{ p }}
 description AP-{{ hostname }}
 switchport mode access
 switchport access vlan {{ ap_vlan }}
{% endfor %}"""

env = Environment(undefined=StrictUndefined, trim_blocks=True)
cfg = env.from_string(TEMPLATE).render(
    hostname="SW-SITE001", mgmt_vlan=10, mgmt_ip="192.0.2.2", mask="255.255.255.0",
    ap_vlan=20, ap_ports=["Gi1/0/1", "Gi1/0/2"])
open("SW-SITE001.cfg", "w").write(cfg)
print(cfg)`,
  },
  {
    id: 'if-desc', title: '5. Create interface descriptions', mode: 'Offline',
    explain: 'Builds consistent descriptions from a port map CSV (site,device,interface,remote_device,remote_interface).',
    code: `import csv
with open("portmap.csv", newline="", encoding="utf-8-sig") as f:
    for r in csv.DictReader(f):
        print(f"interface {r['interface']}")
        print(f" description {r['site']}|{r['remote_device']}|{r['remote_interface']}")`,
  },
  {
    id: 'report', title: '6. Generate a site deployment report', mode: 'Offline',
    explain: 'Reads a site JSON export from this app and writes a Markdown report.',
    code: `import json, sys

site = json.load(open(sys.argv[1]))
lines = [f"# Site {site.get('siteId')} - {site.get('siteName')}"]
for k in ("deploymentDate", "technician", "equipmentModel", "serial", "mac", "mgmtIp", "vlan", "status"):
    lines.append(f"- **{k}**: {site.get(k, '')}")
open(f"report_{site.get('siteId')}.md", "w").write("\\n".join(lines))
print("report written")`,
  },
  {
    id: 'reach', title: '7. Basic reachability checks', mode: 'READ-ONLY (sends ICMP)',
    explain: 'Pings only the hosts you list. Only run against devices you are authorised to test. No scanning of ranges.',
    code: `import platform, subprocess

def ping(host, count=3):
    flag = "-n" if platform.system() == "Windows" else "-c"
    r = subprocess.run(["ping", flag, str(count), host], capture_output=True, text=True, timeout=30)
    return r.returncode == 0

targets = ["192.0.2.1"]  # explicit, authorised list only
for t in targets:
    print(t, "reachable" if ping(t) else "NO REPLY")`,
  },
  {
    id: 'diff', title: '8. Compare configuration files', mode: 'Offline',
    explain: 'Shows a unified diff between the approved and the collected config.',
    code: `import difflib, sys

a = open(sys.argv[1]).read().splitlines()
b = open(sys.argv[2]).read().splitlines()
for line in difflib.unified_diff(a, b, "approved", "running", lineterm=""):
    print(line)`,
  },
  {
    id: 'checklist', title: '9. Create a structured deployment checklist', mode: 'Offline',
    explain: 'Generates a Markdown checklist per site from a list of steps.',
    code: `steps = ["Confirm access", "Back up config", "Install device", "Verify link", "Run validation", "Update records"]
site = "SITE001"
print(f"# Checklist {site}")
for s in steps:
    print(f"- [ ] {s}")`,
  },
  {
    id: 'netmiko-ro', title: 'Bonus: Netmiko read-only show command', mode: 'READ-ONLY (SSH, show command only)',
    explain: 'Connects with credentials taken from the environment (never hard-coded) and runs ONE show command. No configuration is sent.',
    code: `# pip install netmiko
import os
from netmiko import ConnectHandler

dev = {
    "device_type": "cisco_ios",
    "host": os.environ["DEVICE_HOST"],
    "username": os.environ["DEVICE_USER"],
    "password": os.environ["DEVICE_PASS"],
}
with ConnectHandler(**dev) as c:
    print(c.send_command("show interfaces status"))`,
  },
  {
    id: 'ansible', title: 'Bonus: Ansible read-only playbook', mode: 'READ-ONLY (use with --check)',
    explain: 'Gathers "show version" only. Store credentials in Ansible Vault or the environment.',
    code: `# inventory.yml
all:
  children:
    switches:
      hosts:
        sw-site001: { ansible_host: 192.0.2.2 }
      vars:
        ansible_network_os: cisco.ios.ios
        ansible_connection: ansible.netcommon.network_cli

# playbook.yml
- hosts: switches
  gather_facts: false
  tasks:
    - cisco.ios.ios_command:
        commands: [show version]
      register: out
    - ansible.builtin.debug: { var: out.stdout_lines }`,
  },
];
