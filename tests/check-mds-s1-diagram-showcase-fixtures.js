#!/usr/bin/env node
// check-mds-s1-diagram-showcase-fixtures.js — unit/integration tests for mds-s1
// (a new "diagram-showcase" mock-gateway scenario for ideate/design/definition,
// covering every diagram type each skill can legitimately emit, so the
// resume-history rendering path -- drh-s1 -- has real multi-type content to
// exercise instead of each existing success/failure fixture's single type).
//
// Story:      artefacts/2026-08-10-mock-diagram-showcase-fixtures/stories/mds-s1-diagram-showcase-mock-scenario.md
// Test plan:  artefacts/2026-08-10-mock-diagram-showcase-fixtures/test-plans/mds-s1-test-plan.md
//
// Coverage:
//   AC1 (unit)        — ideate diagram-showcase has 3 valid markers (cluster-tree/table/text)
//   AC2 (unit)        — design diagram-showcase has 3 valid markers (system-architecture/data-model/sequence [mgss-s1])
//   AC3 (unit)        — definition diagram-showcase has 3 valid markers (program-design/data-model/sequence [mgss-s1])
//   AC4 (unit)        — existing success/failure fixtures byte-identical, unchanged
//   AC5 (unit)        — inventoryFixtures reports the new files correctly
//   AC6 (integration) — new fixture data renders correctly via the resume-history view

'use strict';
process.env.PLATFORM_TENANT_ID = 'test-tenant'; // oiso-s1: journeys here have no owner or tenant, so the user is the operator

process.env.NODE_ENV = 'test';

var assert = require('assert');
var crypto = require('crypto');
var fs = require('fs');
var os = require('os');
var path = require('path');

var passed = 0;
var failed = 0;

function check(name, fn) {
  try {
    fn();
    console.log('PASS:', name);
    passed++;
  } catch (e) {
    console.error('FAIL:', name, '—', e.message);
    failed++;
    process.exitCode = 1;
  }
}

async function checkAsync(name, fn) {
  try {
    await fn();
    console.log('PASS:', name);
    passed++;
  } catch (e) {
    console.error('FAIL:', name, '—', e.message);
    failed++;
    process.exitCode = 1;
  }
}

var mockGateway = require('../src/web-ui/modules/mock-llm-gateway');
var skillsRoutes = require('../src/web-ui/routes/skills');
var journeyStore = require('../src/web-ui/modules/journey-store');
var journeyRoutes = require('../src/web-ui/routes/journey');

var _scratchRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mds-s1-'));
journeyRoutes.setRepoRoot(_scratchRoot);

function writeArtefact(relPath, content) {
  var abs = path.join(_scratchRoot, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
}

function mockReq(overrides) {
  return Object.assign({
    session: { tenantId: 'test-tenant', accessToken: 'tok-alice', userId: '1', login: 'alice' },
    params: {},
    body: {},
    url: '/'
  }, overrides || {});
}

function mockRes() {
  var _statusCode = null;
  var _headers = {};
  var _body = '';
  return {
    writeHead: function (code, headers) { _statusCode = code; Object.assign(_headers, headers || {}); return this; },
    end: function (body) { if (body != null) _body = body; },
    _get: function () { return { statusCode: _statusCode, headers: _headers, body: _body }; }
  };
}

function makeCompletedJourneyFixture(slug, stageName, artefactRelPath, artefactContent) {
  var journey = journeyStore.createJourney(slug, 'default');
  writeArtefact(artefactRelPath, artefactContent);
  journeyStore.completeStage(journey.journeyId, stageName, artefactRelPath, null, 'seed-sid-1');
  journeyStore.setJourneyFields(journey.journeyId, { activeSkill: 'benefit-metric', activeSessionId: 'seed-sid-2' });
  return journey;
}

mockGateway.resetMockGatewayClient();
mockGateway.wireDefaultMockGatewayClient();

// ── AC1: ideate diagram-showcase has 3 valid markers ──
check('AC1: getMockResponse_ideateDiagramShowcase_hasThreeValidMarkers', () => {
  var result = mockGateway.getMockResponse('ideate', 'mock', 'diagram-showcase');
  var blocks = skillsRoutes.extractCanvasBlocksFromTurns([{ role: 'assistant', content: result.text }]);
  assert.strictEqual(blocks.length, 3, 'expected exactly 3 blocks, got ' + blocks.length);
  assert.deepStrictEqual(blocks.map(function(b) { return b.type; }), ['cluster-tree', 'table', 'text']);
  blocks.forEach(function(b) {
    assert.ok(b.title && b.title.length > 0, 'expected a non-empty title for ' + b.type);
    assert.ok(b.content, 'expected non-empty content for ' + b.type);
  });
});

// ── AC2: design diagram-showcase has 2 valid markers ──
// mgss-s1 (2026-08-30): extended to 3 markers -- a `sequence` marker was
// added alongside the pre-existing 2, closing S5's diagram-showcase gap.
// The AC2 name/count below is updated to match; the pre-existing 2 markers'
// own assertions are unchanged.
check('AC2: getMockResponse_designDiagramShowcase_hasThreeValidMarkers', () => {
  var result = mockGateway.getMockResponse('design', 'mock', 'diagram-showcase');
  var blocks = skillsRoutes.extractCanvasBlocksFromTurns([{ role: 'assistant', content: result.text }]);
  assert.strictEqual(blocks.length, 3, 'expected exactly 3 blocks, got ' + blocks.length);
  assert.deepStrictEqual(blocks.map(function(b) { return b.type; }), ['system-architecture', 'data-model', 'sequence']);
  blocks.forEach(function(b) {
    assert.ok(b.content && typeof b.content.mermaid === 'string' && b.content.mermaid.length > 0, 'expected real mermaid content for ' + b.type);
  });
  assert.ok(blocks[0].content.mermaid.indexOf('-->') !== -1, 'expected flowchart-shaped mermaid for system-architecture');
  assert.ok(blocks[1].content.mermaid.indexOf('erDiagram') !== -1, 'expected erDiagram-shaped mermaid for data-model');
  assert.ok(blocks[2].content.mermaid.indexOf('sequenceDiagram') !== -1, 'expected sequenceDiagram-shaped mermaid for sequence');
});

// ── AC3: definition diagram-showcase has 2 valid markers ──
// mgss-s1 (2026-08-30): extended to 3 markers, same rationale as AC2 above.
check('AC3: getMockResponse_definitionDiagramShowcase_hasThreeValidMarkers', () => {
  var result = mockGateway.getMockResponse('definition', 'mock', 'diagram-showcase');
  var blocks = skillsRoutes.extractCanvasBlocksFromTurns([{ role: 'assistant', content: result.text }]);
  assert.strictEqual(blocks.length, 3, 'expected exactly 3 blocks, got ' + blocks.length);
  assert.deepStrictEqual(blocks.map(function(b) { return b.type; }), ['program-design', 'data-model', 'sequence']);
  blocks.forEach(function(b) {
    assert.ok(b.content && typeof b.content.mermaid === 'string' && b.content.mermaid.length > 0, 'expected real mermaid content for ' + b.type);
  });
  assert.ok(blocks[2].content.mermaid.indexOf('sequenceDiagram') !== -1, 'expected sequenceDiagram-shaped mermaid for sequence');
});

// ── AC4: existing success/failure fixtures byte-identical, unchanged ──
// Checksums of the actually-existing pre-story fixture files for these three
// stages, taken over LINE-ENDING-NORMALIZED content (CRLF -> LF) so the
// checksum is stable regardless of the local checkout's core.autocrlf
// setting -- git stores these files with LF line endings, but a Windows
// checkout with autocrlf=true normalizes them to CRLF on disk, which would
// otherwise make this assertion platform-dependent (passes on the platform
// the checksum was captured on, fails on any other). Note: ideate.failure.json
// and design.failure.json do not exist in this repo (only success + this
// story's new diagram-showcase) -- the DoR's scope contract listed
// ideate.failure.json, but that file was never real; the checksum set below
// reflects the genuinely-existing files.
//
// isc-s1 (2026-08-10): ideate.success.json intentionally removed from this
// set. mds-s1's own AC4 guaranteed IT never touched that file -- true at the
// time. isc-s1 is a separate, later, deliberate story that migrates
// ideate.success.json to mgtc-s1's `responses` array format so a mock
// /ideate session can actually cycle through lenses instead of repeating
// turn 0 forever; see check-isc-s1-ideate-success-lens-cycling.js for that
// file's own non-regression coverage.
var EXISTING_FIXTURE_CHECKSUMS = {
  'design.success.json':     'e494b44565094f2c83d8ceaf60abd59fb2e586b4500ddd98cf26005d88e7d240',
  'definition.success.json': '91bbb3bc524a7426ddb69cca6d0cc80839624e7a447cbca113dd1532395c7a54',
  'definition.failure.json': '4172254ac147cf45a3cf280546ca35a13f692abe303415b40192a9e1e6d475c9'
};

function normalizeLineEndings(buffer) {
  return Buffer.from(buffer.toString('utf8').replace(/\r\n/g, '\n'));
}

check('AC4: existingFixtures_byteIdentical_afterNewFixturesAdded', () => {
  Object.keys(EXISTING_FIXTURE_CHECKSUMS).forEach(function(fileName) {
    var filePath = path.join(mockGateway.FIXTURE_DIR, fileName);
    var content = normalizeLineEndings(fs.readFileSync(filePath));
    var hash = crypto.createHash('sha256').update(content).digest('hex');
    assert.strictEqual(hash, EXISTING_FIXTURE_CHECKSUMS[fileName], fileName + ' checksum mismatch -- pre-existing fixture was modified');
  });
});

// ── AC5: inventoryFixtures reports the new diagram-showcase files ──
check('AC5: inventoryFixtures_reportsNewDiagramShowcaseFiles', () => {
  var inventory = mockGateway.inventoryFixtures();
  ['ideate', 'design', 'definition'].forEach(function(stage) {
    var stageEntry = inventory.byStage[stage];
    assert.ok(stageEntry, 'expected an inventory entry for stage ' + stage);
    var hasShowcase = stageEntry.files.some(function(f) { return f.indexOf('diagram-showcase') !== -1; });
    assert.ok(hasShowcase, 'expected ' + stage + '.diagram-showcase.json to appear in inventoryFixtures() output');
  });
});

(async () => {

// ── AC6: new fixture data renders correctly via the resume-history view ──
await checkAsync('AC6 (ideate): resumeHistoryView_ideateDiagramShowcase_rendersAllThreeTypes', async () => {
  var fixture = mockGateway.getMockResponse('ideate', 'mock', 'diagram-showcase');
  var journey = makeCompletedJourneyFixture(
    'mds-s1-ac6-ideate-feature', 'ideate', 'artefacts/mds-s1-ac6-ideate-feature/ideate.md',
    '# Ideate\n\nAC6 ideate fixture content.'
  );
  journeyRoutes.setGetTurnsForStage(async function () { return [{ role: 'assistant', content: fixture.text }]; });

  var req = mockReq({ params: { journeyId: journey.journeyId, stageName: 'ideate' } });
  var res = mockRes();
  await journeyRoutes.handleGetJourneyStageView(req, res);
  var result = res._get();

  assert.strictEqual(result.statusCode, 200, 'expected 200, got: ' + result.statusCode);
  // The client-side script embeds a `var BLOCKS = [...]` JSON array; actual
  // <div class="canvas-block"> DOM nodes are only created when that script
  // executes in a real browser (see buildReadOnlyCanvasScript), so a
  // server-rendered-HTML test counts embedded block entries via their
  // serialized "type":"..." keys, not literal DOM class attributes --
  // matching drh-s1's own established pattern of asserting on embedded
  // title/marker text rather than assuming client-side JS has run.
  var typeMatches = result.body.match(/"type":"/g) || [];
  assert.strictEqual(typeMatches.length, 3, 'expected 3 embedded blocks in BLOCKS, got ' + typeMatches.length);
  ['Opportunity map', 'Competitor feature comparison', 'Market scan summary'].forEach(function(title) {
    assert.ok(result.body.indexOf(title) !== -1, 'expected embedded title "' + title + '" in the response body');
  });
});

await checkAsync('AC6 (design): resumeHistoryView_designDiagramShowcase_rendersAllThreeTypes', async () => {
  var fixture = mockGateway.getMockResponse('design', 'mock', 'diagram-showcase');
  var journey = makeCompletedJourneyFixture(
    'mds-s1-ac6-design-feature', 'design', 'artefacts/mds-s1-ac6-design-feature/design.md',
    '# Design\n\nAC6 design fixture content.'
  );
  journeyRoutes.setGetTurnsForStage(async function () { return [{ role: 'assistant', content: fixture.text }]; });

  var req = mockReq({ params: { journeyId: journey.journeyId, stageName: 'design' } });
  var res = mockRes();
  await journeyRoutes.handleGetJourneyStageView(req, res);
  var result = res._get();

  assert.strictEqual(result.statusCode, 200, 'expected 200, got: ' + result.statusCode);
  var typeMatches = result.body.match(/"type":"/g) || [];
  // mgss-s1 (2026-08-30): design.diagram-showcase.json now carries a 3rd
  // (sequence) marker -- see this file's AC2 update above.
  assert.strictEqual(typeMatches.length, 3, 'expected 3 embedded blocks in BLOCKS, got ' + typeMatches.length);
  ['System Architecture', 'Data model', 'Release gate evaluation sequence'].forEach(function(title) {
    assert.ok(result.body.indexOf(title) !== -1, 'expected embedded title "' + title + '" in the response body');
  });
});

await checkAsync('AC6 (definition): resumeHistoryView_definitionDiagramShowcase_rendersAllThreeTypes', async () => {
  var fixture = mockGateway.getMockResponse('definition', 'mock', 'diagram-showcase');
  var journey = makeCompletedJourneyFixture(
    'mds-s1-ac6-definition-feature', 'definition', 'artefacts/mds-s1-ac6-definition-feature/definition.md',
    '# Definition\n\nAC6 definition fixture content.'
  );
  journeyRoutes.setGetTurnsForStage(async function () { return [{ role: 'assistant', content: fixture.text }]; });

  var req = mockReq({ params: { journeyId: journey.journeyId, stageName: 'definition' } });
  var res = mockRes();
  await journeyRoutes.handleGetJourneyStageView(req, res);
  var result = res._get();

  assert.strictEqual(result.statusCode, 200, 'expected 200, got: ' + result.statusCode);
  var typeMatches = result.body.match(/"type":"/g) || [];
  // mgss-s1 (2026-08-30): definition.diagram-showcase.json now carries a 3rd
  // (sequence) marker -- see this file's AC3 update above.
  assert.strictEqual(typeMatches.length, 3, 'expected 3 embedded blocks in BLOCKS, got ' + typeMatches.length);
  ['Program Design', 'Data model', 'Release gate evaluation sequence'].forEach(function(title) {
    assert.ok(result.body.indexOf(title) !== -1, 'expected embedded title "' + title + '" in the response body');
  });
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);

})();
