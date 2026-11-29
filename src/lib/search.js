// Global search across bundled technical content (works offline; no network).
import { FUNDAMENTALS } from '../data/fundamentals.js';
import { TROUBLESHOOTING } from '../data/troubleshooting.js';
import { COMMANDS } from '../data/commands.js';
import { SOPS } from '../data/sops.js';
import { TEMPLATES } from '../data/templates.js';
import { SCRIPTS, AUTOMATION_TOPICS } from '../data/automation.js';
import { VALIDATION_ITEMS } from '../data/validation.js';
import { CUTOVER_PHASES } from '../data/cutover.js';

const flat = (...a) => a.flat(Infinity).filter(Boolean).join(' ');

let INDEX;
function build() {
  const out = [];
  FUNDAMENTALS.forEach((f) => out.push({ type: 'Fundamentals', title: f.title, route: `/fundamentals?open=${f.id}`, text: flat(f.what, f.why, f.deploy, f.symptoms, f.steps, f.cmds, f.field) }));
  TROUBLESHOOTING.forEach((t) => out.push({ type: 'Troubleshooting', title: t.category, route: `/troubleshooting?open=${t.id}`, text: flat(t.symptoms, t.causes, t.sequence, t.commands, t.interpretation, t.fixes) }));
  COMMANDS.forEach((c, i) => out.push({ type: 'Command', title: `${c.cmd}  (${c.platform})`, route: `/commands?q=${encodeURIComponent(c.cmd)}`, text: flat(c.platform, c.purpose, c.example, c.interpret, c.relevance), i }));
  SOPS.forEach((s) => out.push({ type: 'SOP', title: s.title, route: `/sops?open=${s.id}`, text: flat(s.objective, s.scope, s.steps, s.risks) }));
  TEMPLATES.forEach((t) => out.push({ type: 'Template', title: `${t.name} (${t.vendor})`, route: `/templates?open=${t.id}`, text: flat(t.desc, t.body) }));
  SCRIPTS.forEach((s) => out.push({ type: 'Automation', title: s.title, route: `/automation?open=${s.id}`, text: flat(s.explain, s.code) }));
  AUTOMATION_TOPICS.forEach((s) => out.push({ type: 'Automation', title: s.title, route: '/automation', text: s.body }));
  VALIDATION_ITEMS.forEach((v) => out.push({ type: 'Validation', title: v.name, route: '/validation', text: flat(v.purpose, v.method, v.expected, v.failure, v.fix) }));
  CUTOVER_PHASES.forEach((p) => out.push({ type: 'Cutover', title: p.title, route: '/cutover', text: flat(p.expected, p.verify, p.risks, p.trouble, p.items.map((i) => i.text)) }));
  return out.map((e) => ({ ...e, hay: (e.title + ' ' + e.text).toLowerCase() }));
}

/** AND-match every whitespace-separated term; title hits rank above body hits. */
export function searchContent(q, limit = 60) {
  INDEX = INDEX || build();
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const res = [];
  for (const e of INDEX) {
    if (!terms.every((t) => e.hay.includes(t))) continue;
    const tl = e.title.toLowerCase();
    const score = terms.reduce((s, t) => s + (tl.includes(t) ? 10 : 1), 0);
    res.push({ ...e, score });
  }
  return res.sort((a, b) => b.score - a.score).slice(0, limit);
}
