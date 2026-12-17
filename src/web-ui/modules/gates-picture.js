'use strict';

// gac-s2: a description of the process picture (stages, gates, links), built from governance/check-list.json.
// It knows nothing about how the picture is drawn. The list wins: a gate or a required order appears only when
// an entry in the list says so.

// The shape of the pipeline. The list does not record the order of stages, so the order lives here.
const STAGES = [
  { key: 'discovery', name: 'Discovery', number: 1, loop: 'outer', listStages: ['discovery'], gatedStage: 'discovery-approved' },
  { key: 'benefit-metric', name: 'Benefit metric', number: 2, loop: 'outer', listStages: ['benefit-metric'], gatedStage: 'benefit-metric-active' },
  { key: 'definition', name: 'Definition', number: 3, loop: 'outer', listStages: ['definition'], gatedStage: 'definition-complete' },
  { key: 'review', name: 'Review', number: 4, loop: 'outer', listStages: ['review'] },
  { key: 'test-plan', name: 'Test plan', number: 5, loop: 'outer', listStages: ['test-plan'], gatedStage: 'test-plan-complete' },
  { key: 'definition-of-ready', name: 'Definition of ready', number: 6, loop: 'outer', listStages: ['definition-of-ready'], gatedStage: 'dor-signed-off' },
  { key: 'branch-plan', name: 'Branch and plan', loop: 'inner', listStages: ['branch-plan', 'branch-setup', 'implementation-plan'], noGateMark: 'no code gate' },
  { key: 'build', name: 'Build, test first', loop: 'inner', listStages: ['build', 'tdd', 'subagent-execution'], noGateMark: 'no code gate' },
  { key: 'verify', name: 'Verify', loop: 'inner', listStages: ['verify', 'verify-completion'], noGateMark: 'no code gate' },
  { key: 'branch-complete', name: 'Branch complete', number: 7, loop: 'inner', listStages: ['branch-complete'], gatedStage: 'branch-complete' },
  { key: 'definition-of-done', name: 'Definition of done', number: 8, loop: 'outer', listStages: ['definition-of-done'], gatedStage: 'definition-of-done' },
  { key: 'release', name: 'Release', loop: 'outer', listStages: ['release'], noGateMark: 'no enforced gate' },
  { key: 'measure-learn', name: 'Measure and learn', loop: 'outer', listStages: ['measure', 'metric-review'], noGateMark: 'no code gate' },
];

// Orders the command line or web code refuses to break. Each is solid only if the named list entry is enforced; where
// that entry is the command line order check, its note must also name the gate it guards. Verify to branch complete is
// not here: the branch complete record states its own verify status, and nothing checks that verification was run.
const REQUIREMENTS = [
  { from: 'review', to: 'test-plan', proof: 'check:cli:gate-order', guards: 'test-plan-complete', label: 'review passed',
    conditions: ['not short track'], detail: 'The story must record review as passed; short-track work is exempt' },
  { from: 'review', to: 'definition-of-ready', proof: 'check:cli:gate-order', guards: 'dor-signed-off', label: 'review passed',
    conditions: ['not short track'], detail: 'The story must record review as passed; short-track work is exempt' },
  { from: 'test-plan', to: 'definition-of-ready', proof: 'other-check:definition-of-ready:entry-test-plan', label: 'test plan exists',
    conditions: ['only if readiness', 'file names story'],
    detail: 'The test plan file is looked for only when the readiness file names the story with a Story reference line; ' +
      'gate-advance also refuses when no test plan status is recorded, but any recorded value passes' },
  { from: 'definition-of-ready', to: 'branch-complete', proof: 'check:cli:gate-order', guards: 'branch-complete', label: 'sign-off recorded',
    conditions: [], detail: 'The story must record the definition of ready sign-off; confirming in the web records it with no order check' },
];

const WHERE = { cli: 'command line only', web: 'web only', both: 'command line and web' };

// An entry with no recorded kind is neither a rule nor an AI verdict.
const kindOf = (entry) => ({ 'code-rule': 'rule', 'model-judged': 'ai' }[entry.kind] || null);
const surfacesOf = (entry) => entry.enforcement || 'none';
const ciOf = (entry) => !!(entry.ci && entry.ci.enforced);
const ciNoteOf = (entry) => (entry.ci && entry.ci.note) || '';
// A CI note can say when a job runs as well as what it leaves out; only the second makes the check partial.
const LEAVES_OUT = /does not (check|run|reject)|checks only|covering part/i;
const ciPartialOf = (entry) => ciOf(entry) && LEAVES_OUT.test(ciNoteOf(entry));
const unique = (values) => values.filter((v, i) => v && values.indexOf(v) === i);

function view(entry) {
  return {
    id: entry.id, name: entry.name || entry.id, type: entry.type, kind: kindOf(entry),
    surfaces: surfacesOf(entry), ci: ciOf(entry), ciNote: ciNoteOf(entry), ciPartial: ciPartialOf(entry), note: entry.note || '',
  };
}

function joinSurfaces(entries) {
  const has = (s) => entries.some((e) => surfacesOf(e) === s || surfacesOf(e) === 'both');
  if (has('cli') && has('web')) return 'both';
  if (has('cli')) return 'cli';
  return has('web') ? 'web' : 'none';
}

function gate(kind, entries) {
  return {
    kind,
    surfaces: joinSurfaces(entries),
    ci: entries.some(ciOf),
    // What a CI job leaves unchecked, where one runs at all; ciNotes also says why none does.
    ciLimits: unique(entries.filter(ciPartialOf).map(ciNoteOf)),
    ciNotes: unique(entries.map(ciNoteOf)),
    statusOnly: entries.some((e) => surfacesOf(e) !== 'none' && /recorded status only/i.test(e.note || '')),
    entries: entries.map((e) => e.id),
    notes: unique(entries.filter((e) => e.type === 'gate' || e.type === 'gated-stage').map((e) => e.note)),
  };
}

function buildStage(def, entries) {
  const inStage = (e) => def.listStages.indexOf(e.stage) !== -1;
  const ruleEntries = entries.filter((e) => e.kind === 'code-rule' &&
    ((e.type === 'gate' && inStage(e)) || (e.type === 'gated-stage' && e.stage === def.gatedStage)));
  // A step with no gate never gets an AI verdict shape; any gate the list defines there is named in words instead.
  const aiEntries = entries.filter((e) => e.kind === 'model-judged' && inStage(e) &&
    ['gate', 'hard-block', 'review-category'].indexOf(e.type) !== -1);
  const gates = [];
  if (aiEntries.length && !def.noGateMark) gates.push(gate('ai', aiEntries));
  // A rule gate needs code that enforces it somewhere.
  if (ruleEntries.some((e) => surfacesOf(e) !== 'none' || ciOf(e))) gates.push(gate('rule', ruleEntries));
  const rest = entries.filter((e) => inStage(e) && e.type !== 'gate' && e.type !== 'gated-stage');
  return {
    key: def.key, name: def.name, number: def.number || null, loop: def.loop,
    noGateMark: gates.length ? null : (def.noGateMark || 'no code gate'),
    gates,
    undrawnGates: def.noGateMark ? entries.filter((e) => e.type === 'gate' && inStage(e)).map(view) : [],
    checks: rest.filter((e) => e.type !== 'rubric-dimension').map(view),
    evaluations: rest.filter((e) => e.type === 'rubric-dimension').map(view),
    conditions: [],
    notes: [],
  };
}

function proven(requirement, byId) {
  const entry = byId.get(requirement.proof);
  if (!entry || surfacesOf(entry) === 'none') return null;
  if (requirement.guards && String(entry.note || '').indexOf(requirement.guards) === -1) return null;
  return entry;
}

function buildLinks(byId) {
  const links = STAGES.map((def, i) => ({ from: def.key, to: STAGES[(i + 1) % STAGES.length].key, type: 'usual' }));
  REQUIREMENTS.forEach((requirement) => {
    const entry = proven(requirement, byId);
    if (!entry) return;
    let link = links.find((l) => l.from === requirement.from && l.to === requirement.to);
    if (!link) {
      link = { from: requirement.from, to: requirement.to };
      links.push(link);
    }
    const surfaces = surfacesOf(entry);
    Object.assign(link, {
      type: 'required', surfaces, proof: entry.id, detail: requirement.detail,
      lines: [requirement.label, WHERE[surfaces]].concat(requirement.conditions),
    });
  });
  return links;
}

// artefactNames: what the branch complete gate asks for a file of, from governance/inner-loop-artefacts.json.
function buildPicture(list, artefactNames) {
  const entries = (list && list.entries) || [];
  const byId = new Map(entries.map((e) => [e.id, e]));
  const stages = STAGES.map((def) => buildStage(def, entries));
  const order = byId.get('check:cli:gate-order');
  if (order && surfacesOf(order) !== 'none' && String(order.note || '').indexOf('definition-of-done') !== -1) {
    stages.find((s) => s.key === 'definition-of-done').conditions.push('Needs the pull request recorded as merged');
  }
  const verify = byId.get('gate:verify-completion');
  const branchComplete = stages.find((s) => s.key === 'branch-complete');
  if (verify && surfacesOf(verify) !== 'none') {
    branchComplete.notes.push('No solid line from Verify: the record states its own verify status, and nothing checks that verification was run.');
  }
  if (artefactNames && artefactNames.length && byId.has('stage:branch-complete')) {
    branchComplete.notes.push('The gate asks for a file for each of: ' + artefactNames.join(', ') +
      ', or a recorded skip. It does not judge what a file says.');
  }
  const placed = new Set([].concat.apply([], STAGES.map((s) => s.listStages)));
  const gatedStages = new Set(STAGES.map((s) => s.gatedStage).filter(Boolean));
  const elsewhere = entries.filter((e) => (e.type === 'gated-stage' ? !gatedStages.has(e.stage) : !placed.has(e.stage)));
  const isGate = (e) => e.type === 'gate' || e.type === 'gated-stage';
  return {
    stages,
    links: buildLinks(byId),
    acrossChecks: elsewhere.filter((e) => !isGate(e)).map(view),
    offLoopGates: elsewhere.filter(isGate).map(view),
    scopeNote: (list && list.scopeNote) || '',
    auditedSkills: (list && list.auditedSkills) || [],
  };
}

module.exports = { buildPicture, STAGES };
