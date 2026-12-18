#!/usr/bin/env node
'use strict';

// gac-s10a2: one-off generator for tests/fixtures/gac-s10a-old-verdicts.json. It is run ONCE, against the validators as they
// were before the story's edits, and its output is committed before any source edit. The test never regenerates it. The
// platform owner re-runs it in a reviewed pull request only when the matching count falls to within 10 of a floor.
//
// Every hash is hashRuleText (byte order mark removed, CRLF turned into LF), so the same committed file hashes the same on a
// Windows working copy (core.autocrlf) and on the Linux runner.
//
// Usage: node tests/fixtures/gac-s10a-generate-old-verdicts.js [outputPath]

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const { validate } = require(path.join(ROOT, 'src', 'enforcement', 'cli-outer-loop.js'));
const { hashRuleText } = require(path.join(ROOT, 'src', 'enforcement', 'tenant-rules.js'));
const { ruleVersionOf } = require(path.join(ROOT, 'src', 'web-ui', 'modules', 'gate-check-results.js'));

const STORY_REF = /\*\*Story reference:\*\*\s+(\S+\.md)/;
const TESTPLAN_REF = /\*\*Test plan reference:\*\*\s+(\S+\.md)/;
const REVIEW_REF = /\*\*Review artefact:\*\*\s+(\S+\.md)/;

const rel = (abs) => path.relative(ROOT, abs).split(path.sep).join('/');
const hashFile = (abs) => hashRuleText(fs.readFileSync(abs));
const verdict = (r) => ({ exitCode: r.exitCode, stderr: r.stderr, checks: r.checks });

// The two files the same validator run reads after the story: the test plan (H3) and the review artefact (H7). They are
// recorded so a later edit to either is not mistaken for a rule change.
function dependencies(dorText) {
  const deps = {};
  [TESTPLAN_REF, REVIEW_REF].forEach((re) => {
    const m = re.exec(dorText);
    if (!m) return;
    const abs = path.resolve(ROOT, m[1]);
    if (!abs.startsWith(ROOT + path.sep)) return;
    deps[m[1]] = fs.existsSync(abs) ? hashFile(abs) : 'absent';
  });
  return deps;
}

function generate() {
  const entries = [];
  const artefactsDir = path.join(ROOT, 'artefacts');
  for (const slug of fs.readdirSync(artefactsDir).sort()) {
    const dorDir = path.join(artefactsDir, slug, 'dor');
    if (!fs.existsSync(dorDir) || !fs.statSync(dorDir).isDirectory()) continue;
    for (const name of fs.readdirSync(dorDir).sort()) {
      if (!name.endsWith('-dor.md')) continue;
      const dorAbs = path.join(dorDir, name);
      const dorText = fs.readFileSync(dorAbs, 'utf8');
      const header = STORY_REF.exec(dorText);
      if (!header) continue;
      const storyAbs = path.resolve(ROOT, header[1]);
      if (!storyAbs.startsWith(ROOT + path.sep) || !fs.existsSync(storyAbs)) continue;
      entries.push({
        dorPath: rel(dorAbs),
        dorSha256: hashFile(dorAbs),
        storyPath: rel(storyAbs),
        storySha256: hashFile(storyAbs),
        dependencies: dependencies(dorText),
        dorVerdict: verdict(validate(rel(dorAbs), 'definition-of-ready', ROOT)),
        definitionCompleteVerdict: verdict(validate(rel(storyAbs), 'definition-complete', ROOT)),
      });
    }
  }
  return {
    generatedFrom: 'unchanged cli-outer-loop.js',
    oldRuleVersion: ruleVersionOf(path.join(ROOT, 'src', 'enforcement', 'cli-outer-loop.js')),
    entries,
  };
}

if (require.main === module) {
  const out = process.argv[2] || path.join(__dirname, 'gac-s10a-old-verdicts.json');
  const fixture = generate();
  // One entry per line keeps the file small and its diffs readable.
  const text = '{\n"generatedFrom": ' + JSON.stringify(fixture.generatedFrom) + ',\n"oldRuleVersion": ' + JSON.stringify(fixture.oldRuleVersion) +
    ',\n"entries": [\n' + fixture.entries.map((e) => JSON.stringify(e)).join(',\n') + '\n]\n}\n';
  fs.writeFileSync(out, text);
  const failingH2 = fixture.entries.filter((e) => e.dorVerdict.exitCode === 2).length;
  console.log('entries ' + fixture.entries.length + ', failing H2 ' + failingH2 + ', oldRuleVersion ' + fixture.oldRuleVersion);
}

module.exports = { generate };
