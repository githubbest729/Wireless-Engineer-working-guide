# Wireless Engineer Working Guide

An offline-first Progressive Web App for wireless / network deployment support engineers: field-technician support, cutover control, validation and acceptance, asset and IP tracking, config templates, troubleshooting and automation reference.

Live URL (after deployment): https://githubbest729.github.io/Wireless-Engineer-working-guide/

> **Local-first and not live data.** There is no backend, no telemetry, no network scanning and no device configuration. Nothing in the app monitors a network. Every status shown is something *you* entered, or clearly labelled sample data. Browser storage is **not** a centralized enterprise IPAM or CMDB.

## Features

| Module | What it does |
|---|---|
| Dashboard | Workspace overview: saved sites, cutover and validation progress, recent cases, quick links. All figures come from your local records. |
| Fundamentals | 28 topics (incl. Wi-Fi 7, 6 GHz/AFC, WPA3, PoE 802.3bt) with category chips, search highlighting, pinning, a sticky "On this page" list, rule-of-thumb and pitfall callouts, an RF threshold cheat sheet, a channel/width visualizer (US plan) and an RF converter. |
| Site Documentation | Create, edit and delete site records (all spec'd fields), editable report template, printable/HTML/Markdown reports, CSV and JSON export, CSV import. |
| Topology & Port Maps | Structured device and link builder, port-mapping table, exportable Mermaid diagram. |
| Cutover Operations | 13 phases with expected results, verification, risks, troubleshooting and required docs; per-site checklists with timestamps, save/resume, GO / HOLD / ESCALATE decision, rollback plan, exportable report. |
| Field Support | Technician support form, 12-step remote checklist, copyable summary for chat, email or tickets. |
| Validation & Acceptance | 22 items with purpose, method, expected result, failure symptoms, fix and Pass/Fail/N/A. Configurable acceptance criteria. |
| Troubleshooting | 19 searchable categories with symptoms, causes, diagnostic sequence, commands, interpretation, fixes and escalation rules. |
| Command Reference | Cisco IOS/IOS-XE, Aruba, Junos, Linux, Windows and wireless tools; every entry is labelled with its platform. |
| IPAM & Assets | Validation (IPv4, MAC, VLAN, required fields), duplicate IP/MAC/serial detection, subnet inventory, CSV import/export, JSON backup. |
| Configuration Templates | 15 vendor-labelled templates with `<PLACEHOLDER>` variables, live rendering, copy, edit, custom templates, import/export. |
| Network Automation | Python, Netmiko, NAPALM, Ansible and Jinja2 guides plus 11 example scripts. All default to read-only or offline. |
| SOP Library | 12 SOPs: objective, scope, prerequisites, tools, procedure, verification, risks, rollback, documentation. |
| Engineering Notes | Categorised notes, site association, search, export. |
| Engineering Tools | Subnet/CIDR calculator, VLAN planner, IP validator, MAC formatter, throughput converter, dBm/mW, RSSI/SNR reference, link budget (free-space), latency/loss evaluator, port-map generator, cutover readiness calculator. |
| Settings | Theme, backup export/import (validated, merge or replace), sample-data removal/reset, clear data, version, install and offline status. |

### Navigation and ergonomics
- Collapsible grouped sidebar, mobile bottom bar, breadcrumbs, uniform SVG icons.
- `Ctrl/Cmd+K` or `/` command palette; `g` then `d`/`s`/`c`/`f`/`v`/`i`/`m`/`t`/`n`/`r` to jump; `?` lists shortcuts.
- Global **active site** (header selector) drives the dashboard, Cutover, Validation, Field Support, IPAM (filter) and Notes (filter).
- Field mode (`Aa`) for bright light, dark/light themes.

### Safety rules built in
- **Acceptance is never assumed.** A site is `ACCEPTED` only when every required validation item is recorded as Pass (an N/A on a required item needs a justification). Empty results read `INCOMPLETE`.
- **GO requires evidence.** Cutover is `GO` only when all critical checklist items are done, none failed, no rollback is flagged, and validation is accepted. Otherwise `HOLD` or `ESCALATE`.
- Templates use placeholders only. No credentials are stored, and the app warns against entering them.
- Destructive actions require confirmation. Imports are validated before anything is written.

## Requirements
Node.js 18+ (20 recommended) and npm.

## Development
```bash
npm install
npm run dev        # http://localhost:5173/Wireless-Engineer-working-guide/
npm test           # unit tests for networking maths, CSV, acceptance and cutover logic
```

## Build
```bash
npm run build      # outputs ./dist, including the service worker and manifest
npm run preview    # serve the production build locally
```
The base path `/Wireless-Engineer-working-guide/` is set in `vite.config.js` (`BASE`). If you rename the repository, change it there. The manifest `start_url` and `scope`, the service worker and all assets derive from it. Routing uses `HashRouter` (`#/route`), so deep links and refreshes work on GitHub Pages without a 404 fallback.

## Deploy to GitHub Pages
1. Push this project to the `main` branch of the repository.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. The workflow at `.github/workflows/deploy.yml` runs `npm ci`, `npm test` and `npm run build`, then publishes `dist/`.
4. Open https://githubbest729.github.io/Wireless-Engineer-working-guide/

## Installing the PWA
- **Android / Chrome, Windows / Edge / Chrome:** use the install icon in the address bar or **Settings → Install app**.
- **iOS / Safari:** Share → **Add to Home Screen**. iOS may evict site storage after a period of non-use, so export backups regularly.

## Offline behaviour
After the first successful load the service worker precaches the whole app shell. All guides, checklists, templates and tools work with no connection, and the header shows an **Online / Offline** indicator. Updates are detected automatically but use a **prompt** workflow: a banner offers *Update now*, and the page never reloads under you while you are working.

## Data storage and backup
- Structured records live in **IndexedDB** (versioned schema with a migration path in `src/lib/db.js`); small preferences use `localStorage`.
- **Settings → Export backup** writes one JSON file with a schema version. **Import** validates the file first and lets you merge or replace.
- A reminder appears if no backup was exported in the last 14 days.
- Sample records are tagged `sample` and can be removed or reset without touching your own data.
- Clearing browser site data deletes everything stored locally. Back up first.

## Project structure
```
src/
  App.jsx            shell, navigation, search, update banner
  components/ui.jsx  shared UI (confirm dialogs, toasts, tabs, badges)
  data/              bundled content: fundamentals, commands, SOPs, templates, ...
  lib/               db (IndexedDB), net (IP/MAC/subnet maths), csv, search, pwa
  pages/             one file per module
tests/               node:test unit tests
```

## Assumptions and limits
Vendor command syntax and procedures vary by platform, software version and employer. Entries are labelled with their platform, and the app does not describe any specific employer's network or internal procedure. Review every generated configuration before applying it to production equipment.
