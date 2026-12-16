'use strict';
// dmg-s2: list what was not found, never draw a guess. Test plan:
// artefacts/2026-12-06-design-mockup-generation/test-plans/dmg-s2-list-what-was-not-found-never-guess-test-plan.md
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const FIX = path.join(ROOT, 'tests', 'fixtures', 'design-mockup');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (err) { failed++; console.log('  ✗ ' + name + '\n      ' + err.message); }
}
function assert(cond, message) { if (!cond) throw new Error(message); }
const read = (p) => {
  assert(fs.existsSync(p), 'missing ' + path.relative(ROOT, p));
  return fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
};

function mockupSection() {
  const text = read(path.join(ROOT, 'skills', 'design', 'SKILL.md'));
  const start = text.indexOf('\n## Mock-up step');
  assert(start !== -1, 'no "## Mock-up step" section');
  const rest = text.slice(start + 1);
  const next = rest.slice(3).search(/\n## /);
  return (next === -1 ? rest : rest.slice(0, next + 3)).toLowerCase();
}
function mentions(words) {
  const section = mockupSection();
  for (const w of words) assert(section.includes(w.toLowerCase()), 'mock-up section does not say "' + w + '"');
}

// The "not found" part of an approval record: a list, or the word none.
function notFoundList(record) {
  const m = /## Not found in the code or artefacts\n([\s\S]*?)(\n## |$)/.exec(record);
  if (!m) return null;
  const body = m[1].trim();
  if (/^none\.?$/i.test(body)) return [];
  const items = body.split('\n').filter((l) => /^- /.test(l));
  return items.length ? items : null;
}

console.log('[dmg-s2] skill text');
test('AC1 lists unfound items before approval can be recorded', () => mentions(['not found in the code or the feature', 'do not record approval until the list has been shown']));
test('AC2 flags new behaviour as needing its own story', () => mentions(['new behaviour', 'needs its own story']));
test('AC3 asks for what is missing and draws nothing', () => mentions(["purpose, main data fields and main action", 'say what is missing', 'draw nothing']));
test('AC4 sample data takes its shape from artefacts and is marked', () => mentions(['sample data', "shape from the user's own artefacts", 'mark all of it as invented']));
test('AC5 the list is saved with the approval, none when empty', () => mentions(['saved with the approval', 'write "none"']));
test('AC6 continues once the missing part is supplied', () => mentions(['once you have it, continue']));

console.log('[dmg-s2] recorded runs');
test('AC1, AC2, AC4 the planted export action is listed, flagged, before approval', () => {
  const items = notFoundList(read(path.join(FIX, 'recorded-run', 'approval.md')));
  assert(items && items.length, 'no not-found list');
  assert(items.some((i) => /export/i.test(i) && /needs its own story/i.test(i)), 'export is not listed and flagged');
  assert(items.some((i) => /sample/i.test(i)), 'invented sample data is not marked');
  const t = read(path.join(FIX, 'recorded-run', 'transcript.md'));
  const list = t.indexOf('Not found in the code or artefacts');
  const approval = t.indexOf('Approval recorded');
  assert(list !== -1 && approval !== -1 && list < approval, 'list not shown before the approval');
});
test('AC3 thin input draws nothing before the answer', () => {
  const t = read(path.join(FIX, 'recorded-run-thin', 'transcript.md'));
  const answer = t.indexOf('## Answer');
  assert(answer !== -1, 'transcript has no "## Answer" turn');
  const before = t.slice(0, answer);
  assert(/missing/i.test(before), 'first reply does not name what is missing');
  assert(!/Option A\b/.test(before) && !/\.html/.test(before), 'something was drawn before the answer');
});
test('AC6 options follow the answer', () => {
  const t = read(path.join(FIX, 'recorded-run-thin', 'transcript.md'));
  assert(/Option A\b/.test(t.slice(t.indexOf('## Answer'))), 'no options after the answer');
});
test('AC5 an empty list must say none; a missing or blank section is rejected', () => {
  assert(Array.isArray(notFoundList('## Not found in the code or artefacts\nnone\n')), 'none not accepted');
  assert(notFoundList('## Not found in the code or artefacts\n\n') === null, 'blank accepted');
  assert(notFoundList('# Approval\n') === null, 'missing section accepted');
});
test('security: no planted secret from the screen code reaches the list', () => {
  const code = read(path.join(FIX, 'sample-feature', 'screen', 'orders.html'));
  const secrets = code.match(/FIXTURE-SECRET-[A-Z0-9]+/g);
  assert(secrets, 'the sample screen plants no secret to look for');
  const record = read(path.join(FIX, 'recorded-run', 'approval.md'));
  for (const s of secrets) assert(!record.includes(s), 'a planted secret is in the approval record');
});

console.log('\n[dmg-s2] ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
