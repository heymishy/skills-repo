'use strict';

// gac-s18b: judge the checks an organisation has added, using four fixed check types.
// ADR-013: added checks are judged only here, in the shared governance package.
// Pure: no module is loaded, no file, network, clock or environment is used, and text from an
// organisation's file is only ever compared as literal text, never read as a pattern or as code.
// A result can only add a pass, a failure or a not-run; nothing here can change a platform result.

const ORG_CHECK_PREFIX = 'org-check:';
const ADDED_CHECK_TYPES = Object.freeze(['heading-present', 'text-present', 'text-absent', 'field-filled']);
const MAX_ARTEFACT_BYTES = 1048576;
const PLACEHOLDERS = ['n/a', 'na', 'none', 'tbd'];
const NAME_SHAPE = /^[a-z][a-z0-9-]{1,39}$/;
const HEADING_LINE = /^#{1,6} (.*)$/;

function buildOrgCheckId(name) {
  if (typeof name !== 'string' || !NAME_SHAPE.test(name)) {
    throw new TypeError('An added check name must be 2 to 40 lowercase letters, digits or hyphens, starting with a letter.');
  }
  return ORG_CHECK_PREFIX + name;
}

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

function headingPresent(lines, text) {
  return lines.some((line) => {
    const m = HEADING_LINE.exec(line);
    return m !== null && same(m[1], text);
  });
}

// The first line of the form **label:** value whose label matches is the one judged.
function fieldFilled(lines, text) {
  for (const line of lines) {
    if (!line.startsWith('**')) continue;
    const end = line.indexOf(':**', 2);
    if (end < 0 || !same(line.slice(2, end), text)) continue;
    const value = line.slice(end + 3).trim();
    return value !== '' && !PLACEHOLDERS.includes(value.toLowerCase());
  }
  return false;
}

function judge(entry, artefactText, lines) {
  switch (entry.type) {
    case 'heading-present': return headingPresent(lines, entry.text);
    case 'text-present': return artefactText.includes(entry.text);
    case 'text-absent': return !artefactText.includes(entry.text);
    case 'field-filled': return fieldFilled(lines, entry.text);
    default: return null;
  }
}

function failureDetail(entry) {
  if (typeof entry.message === 'string' && entry.message !== '') return entry.message;
  const sentence = {
    'heading-present': 'Missing heading: ',
    'text-present': 'Text not found: ',
    'text-absent': 'Text must not appear: ',
    'field-filled': 'Field not filled in: ',
  }[entry.type];
  return sentence + entry.text;
}

function evaluateAddedChecks(artefactText, stage, addedChecks) {
  if (typeof artefactText !== 'string') throw new TypeError('The artefact text must be a string.');
  if (!Array.isArray(addedChecks)) throw new TypeError('The added checks must be a list.');
  const entries = addedChecks.filter((entry) => entry && entry.stage === stage);
  if (entries.length === 0) return [];

  // The limit counts UTF-8 bytes. A text of up to a third of the limit in characters cannot be over it.
  const oversized = artefactText.length > MAX_ARTEFACT_BYTES / 3 && Buffer.byteLength(artefactText, 'utf8') > MAX_ARTEFACT_BYTES;
  const lines = oversized ? [] : artefactText.split(/\r?\n/);

  return entries.map((entry) => {
    const id = buildOrgCheckId(entry.name);
    if (oversized) return { id, name: id, result: 'not-run', mode: entry.mode, detail: 'Not judged: the artefact is over 1 MB.' };
    const passed = judge(entry, artefactText, lines);
    if (passed === null) return { id, name: id, result: 'not-run', mode: entry.mode, detail: 'Not judged: unknown check type.' };
    return { id, name: id, result: passed ? 'pass' : 'fail', mode: entry.mode, detail: passed ? null : failureDetail(entry) };
  });
}

module.exports = { evaluateAddedChecks, buildOrgCheckId, ORG_CHECK_PREFIX, ADDED_CHECK_TYPES };
