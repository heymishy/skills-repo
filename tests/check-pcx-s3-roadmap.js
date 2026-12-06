'use strict';

// pcx-s3 — product/roadmap.md must carry dated status for each section, a status for each Phase 5 workstream,
// resolved or open marks on the commercialisation blockers and flagged items, and the tracks added since it was written.
// Story: artefacts/2026-12-06-product-context-refresh/stories/pcx-s3-roadmap-matches-the-direction.md

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const doc = fs.readFileSync(path.join(root, 'product', 'roadmap.md'), 'utf8').replace(/\r\n/g, '\n');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); } catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function assert(c, m) { if (!c) throw new Error(m); }

function section(startHeading) {
  const s = doc.indexOf('\n' + startHeading);
  if (s === -1) return '';
  const rest = doc.slice(s + 1);
  const n = rest.indexOf('\n## ', 3);
  return n === -1 ? rest : rest.slice(0, n);
}

// A sub-section: from a heading to the next heading of level 2 or 3.
function sub(startHeading) {
  const s = doc.indexOf('\n' + startHeading);
  if (s === -1) return '';
  const rest = doc.slice(s + 1);
  const n = rest.slice(3).search(/\n#{2,3} /);
  return n === -1 ? rest : rest.slice(0, n + 3);
}

console.log('pcx-s3 roadmap status');

test('AC6: every phase and track section has a "Status as of 2026-12" line', () => {
  const heads = doc.split('\n').filter((l) => /^## (Phase \d|Commercialisation|Tracks added)/.test(l));
  assert(heads.length >= 7, 'expected at least 7 phase/track sections, found ' + heads.length);
  heads.forEach((h) => {
    const sec = section(h);
    assert(/Status as of 2026-12-\d\d/.test(sec), 'no "Status as of 2026-12" line under: ' + h);
  });
});

test('AC2: each of WS0 to WS7 carries a Status', () => {
  for (let i = 0; i <= 7; i++) {
    const line = doc.split('\n').find((l) => l.indexOf('**WS' + i + ' ') !== -1 && l.trim().charAt(0) === '-');
    assert(line, 'no bullet for WS' + i);
    assert(/Status:\s*(Delivered|Partly delivered|Not started|Unknown)/i.test(line), 'WS' + i + ' has no "Status:" marker');
  }
});

test('AC1: each immediate blocker is marked Resolved, Open or Unchecked with evidence', () => {
  const sec = sub('### Immediate blockers');
  const items = sec.split('\n').filter((l) => /^\d+\.\s/.test(l));
  assert(items.length >= 4, 'expected the 4 blockers, found ' + items.length);
  items.forEach((l) => {
    assert(/\b(Resolved|Open|Unchecked)\b/.test(l), 'blocker without a mark: ' + l.slice(0, 60));
    assert(/Evidence:/.test(l), 'blocker without evidence: ' + l.slice(0, 60));
  });
});

test('AC1: no unqualified claim about paying customers', () => {
  assert(!/no live paying customers yet/i.test(doc) || /operator to confirm/i.test(doc), 'claims no paying customers without operator confirmation');
});

test('AC4: each "flagged for reconsideration" item carries Status: Done, Open or Unchecked', () => {
  const sec = sub('### Flagged for reconsideration');
  const items = sec.split('\n').filter((l) => /^- \*\*/.test(l));
  assert(items.length >= 8, 'expected the 8 flagged items, found ' + items.length);
  items.forEach((l) => {
    assert(/Status:\s*(Done|Open|Unchecked)/.test(l), 'flagged item without a status: ' + l.slice(0, 60));
  });
});

test('AC3: the tracks added since the phases were written are named with slugs', () => {
  const sec = section('## Tracks added');
  assert(sec.length > 0, 'no "## Tracks added since the phases were written" section');
  [
    '2026-12-06-design-mockup-generation',
    '2026-11-08-incident-triage-and-respond',
    '2026-11-08-unified-reactive-proactive-visibility',
    '2026-11-08-cicd-observability-hardening-automation',
    '2026-11-08-programme-entry-points',
    '2026-11-08-deferred-decision-follow-through',
    '2026-10-05-customer-journey-as-first-class',
    '2026-09-18-design-system-adoption',
    '2026-10-07-feature-playback-demo-with-video-and-or-screens-',
    '2026-11-11-web-ui-platform-fit',
    '2026-11-11-framework-scaling-and-architecture-evolution'
  ].forEach((slug) => assert(sec.indexOf(slug) !== -1, 'not named: ' + slug));
  ['Figma', 'multi-screen', 'story map redesign'].forEach((w) => assert(new RegExp(w, 'i').test(sec), 'mock-up deferred item missing: ' + w));
});

test('AC5: the cross-tenant pipeline-state fix is recorded with the operator decision or "decision pending"', () => {
  assert(/2026-10-29-cross-tenant-pipeline-state-leak-fix/.test(doc), 'the item is not named');
  assert(/decision pending|Decision:/i.test(doc), 'no decision or "decision pending" recorded');
});

test('"What is not on the roadmap" states the mock-up change', () => {
  const sec = section('## What is not on the roadmap');
  assert(/generates mock-ups only as a guide/.test(sec), 'mock-up line missing');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
