'use strict';

// pcx-s1 — product/tech-stack.md must describe the platform as it is.
// Drift guard: fails if a runtime dependency is missing from the file, if the skill count is
// wrong, or if a claim the repository contradicts reappears.
// Story: artefacts/2026-12-06-product-context-refresh/stories/pcx-s1-tech-stack-matches-the-repo.md

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const doc = fs.readFileSync(path.join(root, 'product', 'tech-stack.md'), 'utf8').replace(/\r\n/g, '\n');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ✓ ' + name);
  } catch (e) {
    failed++;
    console.log('  ✗ ' + name + '\n      ' + e.message);
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }

// The "Runtime dependencies" section: from its heading to the next heading of the same or higher level.
function section(heading) {
  const start = doc.indexOf('\n## ' + heading);
  if (start === -1) return '';
  const rest = doc.slice(start + 1);
  const next = rest.indexOf('\n## ', 3);
  return next === -1 ? rest : rest.slice(0, next);
}

console.log('pcx-s1 tech-stack accuracy');

test('AC1: no "no hosted service" claim', () => {
  assert(!/no hosted service/i.test(doc), 'file still says "no hosted service"');
});
test('AC1: no "zero new npm dependencies" claim', () => {
  assert(!/zero new npm dependencies|zero-dependency/i.test(doc), 'file still claims zero npm dependencies');
});
test('AC1: no "no persistence" / in-memory-only claim', () => {
  assert(!/\*\*no persistence\*\*|no persistence —/i.test(doc), 'file still says there is no persistence');
});
test('AC1: any remaining "persistent agent runtime" wording says what it limits', () => {
  const mentions = doc.match(/persistent agent runtime/gi) || [];
  if (mentions.length === 0) return;
  assert(/constraint 11|constraints\.md/i.test(doc), 'mentions "persistent agent runtime" without pointing at constraint 11');
});

const deps = Object.keys(pkg.dependencies || {});
const depSection = section('Runtime dependencies');
test('AC2: a "Runtime dependencies" section exists', () => {
  assert(depSection.length > 0, 'no "## Runtime dependencies" section');
});
deps.forEach((d) => {
  test('AC2: runtime dependency ' + d + ' is listed with a reason', () => {
    const line = depSection.split('\n').find((l) => l.indexOf('`' + d + '`') !== -1 && l.trim().charAt(0) === '|');
    assert(line, d + ' is in package.json dependencies but not in the table');
    const cells = line.split('|').map((c) => c.trim()).filter(Boolean);
    assert(cells.length >= 2 && cells[1].length > 8, d + ' has no reason in the table');
  });
});
test('AC2: no dependency is listed that package.json does not have', () => {
  const listed = (depSection.match(/^\| `([^`]+)` \|/gm) || []).map((l) => l.replace(/^\| `|` \|$/g, ''));
  const known = new Set(deps.concat(Object.keys(pkg.devDependencies || {})));
  const stray = listed.filter((d) => !known.has(d));
  assert(stray.length === 0, 'listed but not in package.json: ' + stray.join(', '));
});

const skillDirs = fs.readdirSync(path.join(root, 'skills'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(root, 'skills', d.name, 'SKILL.md')));
test('AC3: stated skill count equals folders containing a SKILL.md (' + skillDirs.length + ')', () => {
  const m = doc.match(/Skill count \(folders containing a SKILL\.md\):\s*(\d+)/);
  assert(m, 'no "Skill count (folders containing a SKILL.md): N" line');
  assert(Number(m[1]) === skillDirs.length, 'file says ' + m[1] + ', repository has ' + skillDirs.length);
});
test('AC3: layout uses skills/<name>/SKILL.md and templates/, not skills/core or .github/templates', () => {
  assert(!/skills\/core\//.test(doc), 'file still shows skills/core/');
  assert(!/\.github\/templates/.test(doc), 'file still shows .github/templates');
  assert(/skills\/<name>\/SKILL\.md/.test(doc), 'file does not show skills/<name>/SKILL.md');
  assert(/templates\//.test(doc), 'file does not show templates/');
});
test('AC3: no "41 skills" claim', () => {
  assert(!/41 skills/.test(doc), 'file still says 41 skills');
});

test('AC4: Web UI section names the authoritative route list and the layers', () => {
  const s = section('Web UI layer');
  assert(s.length > 0, 'no "## Web UI layer" section');
  assert(/src\/web-ui\/routes\//.test(s), 'does not name src/web-ui/routes/ as the authoritative list');
  ['authentication', 'billing', 'tenants', 'products', 'journeys', 'playback', 'admin'].forEach((w) => {
    assert(new RegExp(w, 'i').test(s), 'Web UI section does not cover ' + w);
  });
});

test('AC5: "Last updated" carries a 2026-12 date and the deployment shape is described', () => {
  assert(/\*\*Last updated:\*\*\s*2026-12-\d\d/.test(doc), '"Last updated" is not a 2026-12 date');
  ['Fly', 'Postgres', 'Redis', 'Stripe', 'PostHog'].forEach((w) => {
    assert(doc.indexOf(w) !== -1, 'deployment shape does not mention ' + w);
  });
});
test('AC5: changelog has a 2026-12 row', () => {
  assert(/\|\s*2026-12-\d\d\s*\|/.test(doc), 'no changelog row dated 2026-12');
});

test('AC6: E2E section matches the repository (Playwright config, spec folder, blocking scenario job)', () => {
  const s = section('E2E test infrastructure');
  assert(/playwright\.config\.js/.test(s) && /tests\/e2e\//.test(s), 'E2E section does not name the config and folder');
  assert(!/stubs → filled by E3\/E4 subagents/.test(s), 'E2E section still shows the old stub file list');
  assert(/staging_e2e_scenario_a|scenario-a-staging-e2e/.test(s), 'E2E section does not mention the blocking staging scenario job');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
