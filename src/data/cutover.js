// Cutover phases. Content is a generic industry-style workflow, NOT any employer's procedure.
// Items marked critical:true must be checked before the decision engine can return GO.

const P = (id, title, expected, verify, risks, trouble, docs, items) => ({ id, title, expected, verify, risks, trouble, docs, items });
const I = (text, critical = false) => ({ text, critical });

export const CUTOVER_PHASES = [
  P('p1', '1. Pre-cutover preparation',
    'Scope, window, contacts and approvals are confirmed; everyone knows the plan.',
    'Change ticket approved; technician has acknowledged the plan; bridge/chat channel open.',
    ['Change window too short', 'Missing approval', 'Wrong site or device in work order'],
    ['Re-confirm scope with the change owner', 'Reduce scope or reschedule rather than rush'],
    ['Change ticket ID', 'Maintenance window', 'Contact list'],
    [I('Change ticket / work order approved and ID recorded', true), I('Maintenance window and site-local time confirmed', true), I('Technician, remote engineer and escalation contacts exchanged', true), I('Communication channel (call/chat) tested'), I('Scope and success criteria agreed')]),
  P('p2', '2. Site readiness verification',
    'Site is accessible and has power, space, uplink and approved access.',
    'Technician confirms photos/readings of rack space, power, cabling and uplink.',
    ['No site access', 'Insufficient PoE budget', 'Uplink not patched', 'Cable plant damaged'],
    ['Request photos of rack and patch panel', 'Check PoE budget on the switch before the visit', 'Hold if access or power is not confirmed'],
    ['Site survey notes', 'Photos of existing install'],
    [I('Site access and escorts confirmed', true), I('Power available (PoE budget / PDU / UPS) confirmed', true), I('Uplink port and cable path identified'), I('Existing equipment photographed before changes'), I('Existing configuration backed up and stored', true)]),
  P('p3', '3. Equipment staging',
    'All hardware, optics, cables and licences are on hand and pre-checked.',
    'Packing list matches BOM; serial/MAC recorded in asset record.',
    ['Wrong model or optic type', 'DOA hardware', 'Firmware mismatch'],
    ['Check SFP/optic compatibility with switch model', 'Verify firmware against the approved baseline'],
    ['Asset record with serial and MAC', 'Firmware version'],
    [I('Equipment received and matched to bill of materials', true), I('Serial numbers and MAC addresses recorded', true), I('Firmware at approved baseline'), I('Optics / patch cables / PoE injectors on hand'), I('Spare unit availability known')]),
  P('p4', '4. Configuration review',
    'Configuration is peer-reviewed and variables match the site record.',
    'Diff against template shows only expected variable differences.',
    ['Wrong VLAN or IP', 'Template placeholders left in config', 'Typo in uplink interface'],
    ['Search the config for unresolved <PLACEHOLDER> text', 'Compare against the last known-good config'],
    ['Reviewed config file', 'Reviewer name'],
    [I('Hostname, management IP, gateway and VLANs match the site record', true), I('No unresolved placeholders remain', true), I('Uplink/trunk allowed-VLAN list reviewed'), I('Configuration peer-reviewed'), I('Config stored where the field can retrieve it')]),
  P('p5', '5. Field technician coordination',
    'Technician understands each step, safety points and when to stop.',
    'Technician reads back the sequence and the rollback trigger.',
    ['Misunderstood instructions', 'Unlabelled cables'],
    ['Walk through the plan step by step', 'Ask for read-back of port numbers'],
    ['Technician name', 'Start time'],
    [I('Step-by-step plan read back by technician', true), I('Rollback trigger and time-box agreed', true), I('Cables to be moved are labelled'), I('Safety and ESD precautions confirmed')]),
  P('p6', '6. Legacy equipment replacement',
    'Old device is cleanly removed; port and cable mapping is recorded.',
    'Technician confirms old port-to-cable map before disconnecting.',
    ['Cables re-plugged in the wrong port', 'Legacy gear needed for rollback is discarded'],
    ['Photograph before unplugging', 'Label every cable first', 'Keep legacy gear until closure'],
    ['Legacy device serial', 'Port map photo'],
    [I('Cable/port map photographed and labelled', true), I('Legacy device powered down and removed'), I('Legacy device kept available for rollback', true), I('Legacy serial recorded for decommission')]),
  P('p7', '7. New equipment installation',
    'New device is mounted, powered and cabled as designed.',
    'Device boots and shows expected LED state.',
    ['Incorrect mounting', 'Wrong uplink port', 'Insufficient power'],
    ['Check LEDs against vendor documentation', 'Verify the PoE class and wattage'],
    ['Install photos', 'Rack location'],
    [I('Device mounted and grounded per standard'), I('Power connected and device booted', true), I('Uplink cabled to the designed port'), I('Install photographed with labels visible')]),
  P('p8', '8. Physical connectivity verification',
    'Link is up at the expected speed and duplex with a clean physical layer.',
    'Switch shows connected, speed/duplex as designed, no error counters rising.',
    ['Bad cable', 'Speed/duplex mismatch', 'Dirty fibre or wrong optic', 'PoE denied'],
    ['Swap the patch cable', 'Check optic DOM readings and fibre cleanliness', 'Check PoE status on the port'],
    ['Interface status output'],
    [I('Link up on the switch port', true), I('Speed and duplex as designed', true), I('Interface counters clean (CRC/errors not incrementing)'), I('PoE power delivered (if applicable)'), I('LLDP/CDP neighbour matches expected device')]),
  P('p9', '9. Configuration activation',
    'Approved configuration is applied and saved; device is manageable.',
    'Running config matches reviewed config; management reachable.',
    ['Lockout from remote management', 'Unsaved config lost on reload'],
    ['Use a timed rollback (e.g. reload-in or commit-confirmed where supported)', 'Keep a console path available'],
    ['Applied config', 'Time of activation'],
    [I('Reviewed config applied by an authorised engineer', true), I('Configuration saved to startup / committed', true), I('Management IP reachable from NMS / jump host'), I('Timestamp of activation recorded')]),
  P('p10', '10. Network validation',
    'All required validation items pass (see Validation & Acceptance module).',
    'Validation checklist complete with Pass results recorded.',
    ['Skipping tests under time pressure', 'Testing only from the device itself'],
    ['Test from a client, not only the device', 'Re-run failed tests after each fix'],
    ['Validation results'],
    [I('Validation checklist completed for this site', true), I('All critical validation items passed', true), I('Failed items have documented corrective action')]),
  P('p11', '11. Acceptance confirmation',
    'Stakeholder/field acknowledges service is working.',
    'Verbal or written acceptance recorded with name and time.',
    ['Acceptance without evidence'],
    ['Do not accept until validation evidence exists'],
    ['Acceptor name and time'],
    [I('Technician confirms physical work complete', true), I('Service owner / NOC confirms service restored', true), I('Acceptance name and time recorded')]),
  P('p12', '12. Documentation update',
    'Site, asset and IPAM records reflect the as-built state.',
    'Records reviewed against actual installed state.',
    ['Stale records', 'Serial/MAC typos'],
    ['Cross-check serial and MAC against photos'],
    ['Updated site record', 'Updated asset record', 'Final config backup'],
    [I('Site record updated with as-built details', true), I('Asset/IPAM records updated'), I('Final configuration backup stored', true), I('Port map and topology updated')]),
  P('p13', '13. Cutover closure',
    'Change is closed; legacy equipment disposition and lessons are recorded.',
    'Closure notes written and ticket updated.',
    ['Closing before the monitoring period ends'],
    ['Allow an agreed observation period before closure'],
    ['Closure notes', 'Lessons learned'],
    [I('Observation period completed without issue'), I('Legacy equipment return/decommission arranged'), I('Ticket updated and closed'), I('Lessons learned captured in notes')]),
];

export const DECISIONS = {
  GO: { label: 'GO', desc: 'Criteria met. Proceed to the next phase / close the cutover.' },
  HOLD: { label: 'HOLD', desc: 'Pause. Open items remain; resolve or time-box before proceeding.' },
  ESCALATE: { label: 'ESCALATE', desc: 'A failure or rollback trigger has occurred. Engage the escalation contact now.' },
};

/**
 * Decision engine. Operates ONLY on what the engineer has entered.
 *  ESCALATE: a rollback trigger has been flagged, or a critical item was explicitly marked Failed.
 *  GO      : every critical item checked, validation accepted, and no failures.
 *  HOLD    : anything else (open critical items).
 * `state`: { checks: {itemKey:{done,at}}, fails: {itemKey:true}, rollbackTriggered: bool, validationAccepted: bool }
 */
export function evaluateCutover(state) {
  const crit = [];
  CUTOVER_PHASES.forEach((p) => p.items.forEach((it, i) => { if (it.critical) crit.push({ key: `${p.id}:${i}`, text: it.text, phase: p.title }); }));
  const openCrit = crit.filter((c) => !state.checks?.[c.key]?.done);
  const failedCrit = crit.filter((c) => state.fails?.[c.key]);
  const reasons = [];
  if (state.rollbackTriggered) reasons.push('Rollback trigger has been flagged.');
  failedCrit.forEach((f) => reasons.push(`Critical item failed: ${f.text}`));
  if (reasons.length) return { decision: 'ESCALATE', reasons, openCrit, total: crit.length };
  if (openCrit.length) {
    return { decision: 'HOLD', reasons: [`${openCrit.length} of ${crit.length} critical item(s) still open.`, ...openCrit.slice(0, 5).map((c) => `Open: ${c.text}`)], openCrit, total: crit.length };
  }
  if (!state.validationAccepted) return { decision: 'HOLD', reasons: ['All critical items checked, but the Validation & Acceptance result has not been confirmed for this site.'], openCrit, total: crit.length };
  return { decision: 'GO', reasons: ['All critical items are complete and validation is accepted.'], openCrit, total: crit.length };
}

export function progress(state) {
  let done = 0, total = 0;
  CUTOVER_PHASES.forEach((p) => p.items.forEach((_, i) => { total++; if (state.checks?.[`${p.id}:${i}`]?.done) done++; }));
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}
