'use strict';

// gac-s1: the list of every gate and check (governance/check-list.json), and the rules that keep it honest.
// ADR-013: the list is read and checked here only; scripts and surfaces call this module.

const fs = require('fs');
const path = require('path');

const LIST_PATH = 'governance/check-list.json';
const SCHEMA_PATH = path.join(__dirname, '..', '..', 'governance', 'check-list.schema.json');
const GATES_PATH = '.github/governance-gates.yml';
const GATE_MAP_PATH = 'src/enforcement/gate-map.js';
const VALIDATOR_PATH = 'src/enforcement/cli-outer-loop.js';
const SURFACE_FOLDERS = { cli: ['bin/', 'src/enforcement/'], web: ['src/web-ui/'] };
const WORKFLOW_FOLDER = '.github/workflows/';

// Lines of a file under root, or null when it is absent.
function readLines(root, file) {
  try {
    return fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
  } catch (_) {
    return null;
  }
}

function skillNames(root) {
  try {
    return fs.readdirSync(path.join(root, 'skills'), { withFileTypes: true })
      .filter((d) => d.isDirectory()).map((d) => d.name).sort();
  } catch (_) {
    return [];
  }
}

// Calls visit(line, lineNumber) for every line outside a fenced code block.
function eachProseLine(lines, visit) {
  let fenced = false;
  (lines || []).forEach((line, i) => {
    if (/^\s*```/.test(line)) fenced = !fenced;
    else if (!fenced) visit(line, i + 1);
  });
}

// Every gate, gated stage, rubric dimension, review category and hard block the source files define.
function scanSources(root) {
  const found = [];
  const add = (type, key, skill, file, line, text) => found.push({ type, key, skill, file, line, text: text.trim() });

  let inGates = false;
  (readLines(root, GATES_PATH) || []).forEach((line, i) => {
    if (/^\S/.test(line) && !line.startsWith('#')) inGates = /^gates:/.test(line);
    const m = inGates && /^  - id:\s*(\S+)/.exec(line);
    if (m) add('gate', m[1], undefined, GATES_PATH, i + 1, line);
  });

  (readLines(root, GATE_MAP_PATH) || []).forEach((line, i) => {
    const m = /^\s*'([\w-]+)'\s*:\s*\{\s*gate:/.exec(line);
    if (m) add('gated-stage', m[1], undefined, GATE_MAP_PATH, i + 1, line);
  });

  skillNames(root).forEach((skill) => {
    const evalFile = 'skills/' + skill + '/EVAL.md';
    let grading = false;
    eachProseLine(readLines(root, evalFile), (line, n) => {
      if (/^## /.test(line)) grading = /^## Grading dimensions/i.test(line);
      // Under "Grading dimensions" every ### heading counts; elsewhere only headings with a dimension id.
      const id = /^### ([A-Z]{1,3}\d+)\b/.exec(line);
      const any = grading && /^### +(\S+)/.exec(line);
      if (id || any) add('rubric-dimension', (id || any)[1], skill, evalFile, n, line);
    });

    const skillFile = 'skills/' + skill + '/SKILL.md';
    eachProseLine(readLines(root, skillFile), (line, n) => {
      const category = /^#{2,4} Category ([A-Z0-9]+)\b/.exec(line);
      if (category) add('review-category', category[1], skill, skillFile, n, line);
      const block = /^\|\s*(H\d+(?:-ext)?|H-[A-Za-z0-9-]+)\s*\|/.exec(line);
      if (block) add('hard-block', block[1], skill, skillFile, n, line);
    });
  });

  return found;
}

const at = (ref) => ref.file + ':' + ref.line;

const isComment = (line) => /^\s*(\/\/|\*|\/\*)/.test(line);

// Code covers a hard block when the validator has a "<key> FAIL" message for it.
function validatorCovers(root, key) {
  const message = new RegExp('(^|[^A-Za-z0-9-])' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' FAIL');
  return (readLines(root, VALIDATOR_PATH) || []).some((line) => !isComment(line) && message.test(line));
}

function checkCover(root, entry, fail) {
  const claim = entry.codeCheck;
  if (!claim) return fail('a hard block must say whether code covers it (codeCheck.covered)');
  const actual = validatorCovers(root, entry.key);
  if (claim.covered !== actual) {
    return fail('codeCheck.covered is ' + claim.covered + ' but ' + VALIDATOR_PATH + (actual ? ' has' : ' has no') + ' "' + entry.key + ' FAIL" message');
  }
  if (!claim.covered) return;
  if (claim.file !== VALIDATOR_PATH || !claim.extent) return fail('a covered hard block names ' + VALIDATOR_PATH + ', the line and the extent');
  const broken = badReference(root, { file: claim.file, line: claim.line, text: claim.text || '' });
  if (broken) fail(broken);
  else if (!claim.text.includes(entry.key + ' FAIL')) fail('codeCheck.text must quote the "' + entry.key + ' FAIL" message');
}

// Says why a reference does not hold, or null when the named line still contains the quoted text.
function badReference(root, ref) {
  const resolved = path.resolve(root, ref.file);
  if (!resolved.startsWith(path.resolve(root) + path.sep)) return ref.file + ' is outside the repository';
  const lines = readLines(root, ref.file);
  if (!lines) return ref.file + ' does not exist';
  if (ref.text.trim() && (lines[ref.line - 1] || '').includes(ref.text)) return null;
  const now = lines.findIndex((l) => ref.text.trim() && l.includes(ref.text));
  return at(ref) + ' no longer contains the quoted text' + (now === -1 ? '' : ' (now at line ' + (now + 1) + ')');
}

// A stage position is allowed only with proof: the gate has the stage's own name, or a quoted line names both.
function checkPosition(root, entry, stages, fail) {
  if (!entry.position) return fail('a gate or gated stage needs a position ("none-proven" when nothing proves one)');
  if (entry.position === 'none-proven') return;
  if (!stages.has(entry.position)) return fail('position "' + entry.position + '" is not a stage in ' + GATE_MAP_PATH);
  if (entry.position === entry.key) return;
  const proof = entry.positionProof;
  const names = (name) => proof.text.includes("'" + name + "'");
  if (!proof || badReference(root, proof) || !names(entry.key) || !names(entry.position)) {
    fail('no quoted line proves that gate "' + entry.key + '" is at stage "' + entry.position + '"');
  }
}

// "Enforced" needs a verified line of code for each surface named, and for CI a workflow that runs it.
function checkClaims(root, entry, fail) {
  const wanted = { cli: ['cli'], web: ['web'], both: ['cli', 'web'], none: [] }[entry.enforcement];
  const named = new Set(entry.enforcedBy.map((ref) => ref.surface));
  if (named.size !== wanted.length || !wanted.every((surface) => named.has(surface))) {
    fail('enforcement "' + entry.enforcement + '" needs a code line for exactly: ' + (wanted.join(', ') || 'no surface'));
  }
  entry.enforcedBy.forEach((ref) => {
    const broken = badReference(root, ref);
    if (broken) fail(broken);
    else if (!SURFACE_FOLDERS[ref.surface].some((folder) => ref.file.startsWith(folder)) || isComment(ref.text)) {
      fail(at(ref) + ' is not ' + ref.surface + ' code');
    }
  });

  const ci = entry.ci;
  const evidence = ci.evidence || [];
  evidence.forEach((ref) => {
    const broken = badReference(root, ref);
    if (broken) fail(broken);
  });
  if (!ci.enforced) return;
  if (!ci.workflow || !ci.workflow.startsWith(WORKFLOW_FOLDER) || !readLines(root, ci.workflow)) {
    fail('CI enforced needs an existing workflow file, got ' + (ci.workflow || 'none'));
  } else if (!evidence.some((ref) => ref.file === ci.workflow && !/^\s*#/.test(ref.text))) {
    fail('CI enforced needs the line of ' + ci.workflow + ' that runs the check');
  }
}

function checkEntry(root, entry, scanned, stages, errors) {
  const fail = (why) => errors.push(entry.id + ': ' + why);
  const broken = badReference(root, entry.source);
  if (broken) fail(broken);
  const found = scanned.has(entry.type + ' ' + at(entry.source));
  if (!broken && found !== (entry.origin === 'found by script')) {
    fail('origin must be "' + (found ? 'found by script' : 'entered by hand') + '"');
  }
  if (entry.type === 'gate' || entry.type === 'gated-stage') checkPosition(root, entry, stages, fail);
  if (entry.type === 'hard-block') checkCover(root, entry, fail);
  checkClaims(root, entry, fail);
}

// Which skills have not yet had their prose read through for checks. The list is complete only when none remain.
function coverage(root, list) {
  const skills = skillNames(root).filter((skill) => readLines(root, 'skills/' + skill + '/SKILL.md'));
  const unaudited = skills.filter((skill) => !list.auditedSkills.includes(skill));
  return { skills: skills.length, unaudited, complete: unaudited.length === 0 };
}

function checkList(root, list) {
  const errors = validateList(list, JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf8')));
  if (errors.length) return { errors };

  const listed = new Set(list.entries.map((e) => e.type + ' ' + at(e.source)));
  const excluded = new Set(list.exclusions.map((x) => at(x.source)));
  const items = scanSources(root);
  items.forEach((item) => {
    if (excluded.has(at(item)) || listed.has(item.type + ' ' + at(item))) return;
    errors.push('not in the list: ' + item.type + ' ' + item.key + ' (' + at(item) + ')');
  });

  const scanned = new Set(items.map((item) => item.type + ' ' + at(item)));
  const stages = new Set(items.filter((item) => item.type === 'gated-stage').map((item) => item.key));
  const ids = new Set();
  list.entries.forEach((entry) => {
    if (ids.has(entry.id)) errors.push(entry.id + ': id is used twice');
    ids.add(entry.id);
    checkEntry(root, entry, scanned, stages, errors);
  });
  list.exclusions.forEach((x) => {
    const broken = badReference(root, x.source);
    if (broken) errors.push('exclusion: ' + broken);
  });

  list.auditedSkills.forEach((skill) => {
    if (!readLines(root, 'skills/' + skill + '/SKILL.md')) errors.push('auditedSkills: there is no skill "' + skill + '"');
  });

  return { errors, coverage: coverage(root, list) };
}

// Reads the list under root and checks it against the sources under root.
function runCheck(root) {
  let list;
  try {
    list = JSON.parse(fs.readFileSync(path.join(root, LIST_PATH), 'utf8'));
  } catch (err) {
    return { errors: ['cannot read ' + LIST_PATH + ': ' + err.message], entries: [] };
  }
  return Object.assign({ entries: list.entries || [] }, checkList(root, list));
}

// Validates the subset of JSON Schema that check-list.schema.json uses.
function validateNode(value, node, root, at, errors) {
  if (node.$ref) return validateNode(value, root.definitions[node.$ref.split('/').pop()], root, at, errors);
  const actual = Array.isArray(value) ? 'array' : Number.isInteger(value) ? 'integer' : value === null ? 'null' : typeof value;
  if (node.type && node.type !== actual) return errors.push(at + ': expected ' + node.type + ', got ' + actual);
  if (node.enum && !node.enum.includes(value)) errors.push(at + ': must be one of ' + node.enum.join(', '));
  if (actual === 'array' && node.items) value.forEach((item, i) => validateNode(item, node.items, root, at + '[' + i + ']', errors));
  if (actual === 'object') {
    (node.required || []).forEach((field) => {
      if (value[field] === undefined) errors.push(at + ': missing field "' + field + '"');
    });
    Object.keys(value).forEach((field) => {
      const child = node.properties && node.properties[field];
      if (child) validateNode(value[field], child, root, at + '.' + field, errors);
      else if (node.additionalProperties === false) errors.push(at + ': unknown field "' + field + '"');
    });
  }
}

function validateList(list, schema) {
  const errors = [];
  validateNode(list, schema, schema, 'list', errors);
  return errors;
}

module.exports = { validateList, scanSources, validatorCovers, coverage, checkList, runCheck };
