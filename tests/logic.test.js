import test from 'node:test';
import assert from 'node:assert/strict';
import { VALIDATION_ITEMS, evaluateAcceptance } from '../src/data/validation.js';
import { CUTOVER_PHASES, evaluateCutover, progress } from '../src/data/cutover.js';
import { TEMPLATES, extractVars, renderTemplate, unresolved } from '../src/data/templates.js';

const allPass = () => Object.fromEntries(VALIDATION_ITEMS.map((i) => [i.id, 'pass']));

test('acceptance: empty results are INCOMPLETE, never ACCEPTED', () => {
  const a = evaluateAcceptance({}, {}, {});
  assert.equal(a.ok, false);
  assert.equal(a.status, 'INCOMPLETE');
});

test('acceptance: all pass is ACCEPTED', () => {
  assert.equal(evaluateAcceptance(allPass(), {}, {}).status, 'ACCEPTED');
});

test('acceptance: a failed required item blocks acceptance', () => {
  const req = VALIDATION_ITEMS.find((i) => i.required);
  const r = { ...allPass(), [req.id]: 'fail' };
  const a = evaluateAcceptance(r, {}, {});
  assert.equal(a.ok, false);
  assert.match(a.status, /NOT ACCEPTED/);
});

test('acceptance: N/A on a required item needs justification', () => {
  const req = VALIDATION_ITEMS.find((i) => i.required);
  const r = { ...allPass(), [req.id]: 'na' };
  assert.equal(evaluateAcceptance(r, {}, {}).ok, false);
  assert.equal(evaluateAcceptance(r, {}, { [req.id]: true }).ok, true);
});

test('acceptance: criteria are configurable (optional item may fail)', () => {
  const r = { ...allPass() };
  const id = VALIDATION_ITEMS[0].id;
  r[id] = 'fail';
  assert.equal(evaluateAcceptance(r, { [id]: false }, {}).ok, true);
});

const critKeys = () => {
  const k = [];
  CUTOVER_PHASES.forEach((p) => p.items.forEach((it, i) => { if (it.critical) k.push(`${p.id}:${i}`); }));
  return k;
};

test('cutover: nothing entered is HOLD, not GO', () => {
  assert.equal(evaluateCutover({ checks: {}, fails: {} }).decision, 'HOLD');
});

test('cutover: GO requires all critical items AND validation accepted', () => {
  const checks = Object.fromEntries(critKeys().map((k) => [k, { done: true }]));
  assert.equal(evaluateCutover({ checks, fails: {}, validationAccepted: false }).decision, 'HOLD');
  assert.equal(evaluateCutover({ checks, fails: {}, validationAccepted: true }).decision, 'GO');
});

test('cutover: failed critical item or rollback flag escalates', () => {
  const checks = Object.fromEntries(critKeys().map((k) => [k, { done: true }]));
  const k = critKeys()[0];
  assert.equal(evaluateCutover({ checks, fails: { [k]: true }, validationAccepted: true }).decision, 'ESCALATE');
  assert.equal(evaluateCutover({ checks, fails: {}, validationAccepted: true, rollbackTriggered: true }).decision, 'ESCALATE');
});

test('cutover: has 13 phases and progress counts completed items', () => {
  assert.equal(CUTOVER_PHASES.length, 13);
  const p = progress({ checks: { [`${CUTOVER_PHASES[0].id}:0`]: { done: true } } });
  assert.equal(p.done, 1);
  assert.ok(p.total > 13);
});

test('templates: placeholders only, variables extracted and rendered', () => {
  for (const t of TEMPLATES) {
    assert.ok(extractVars(t.body).length >= 0);
    assert.doesNotMatch(t.body, /password\s+\S*[a-z0-9]{6,}/i, `${t.id} must not embed credentials`);
  }
  const t = TEMPLATES[0];
  const vars = extractVars(t.body);
  const out = renderTemplate(t.body, Object.fromEntries(vars.map((v) => [v, 'X'])));
  assert.equal(unresolved(out).length, 0);
});
