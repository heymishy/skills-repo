'use strict';

// gac-s10a1: reads an organisation's rule file text against the platform floors and returns the effective settings, the
// rejections, the notices and the file's hash. One pure function: no file, network or clock access, nothing from the file
// is evaluated or logged. ADR-013: rules are interpreted only in the shared governance package.
// Format: artefacts/2026-12-14-gates-audit-configurable-checks/reference/tenant-rules-format.md (reading rules 1 to 4).

const crypto = require('crypto');

const STAGES = ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready'];

function toBytes(text) {
  if (typeof text === 'string') return Buffer.from(text, 'utf8');
  if (Buffer.isBuffer(text)) return text;
  if (text instanceof Uint8Array) return Buffer.from(text);
  throw new TypeError('Rule file text must be a string or a Buffer.');
}

// The one normaliser: a leading UTF-8 byte order mark is removed and every CRLF pair becomes LF. Lone CR is kept.
function normalise(bytes) {
  let start = 0;
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) start = 3;
  const out = Buffer.allocUnsafe(bytes.length - start);
  let n = 0;
  for (let i = start; i < bytes.length; i += 1) {
    if (bytes[i] === 0x0d && bytes[i + 1] === 0x0a) continue;
    out[n] = bytes[i];
    n += 1;
  }
  return out.subarray(0, n);
}

function sha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

// Lower-case hexadecimal SHA-256 of the normalised bytes, or 'none' when no text was given.
function hashRuleText(text) {
  if (text === null || text === undefined) return 'none';
  return sha256(normalise(toBytes(text)));
}

function checkFloors(floors) {
  const bad = (v) => !Number.isInteger(v) || v < 0;
  if (!floors || bad(floors.acceptanceCriteriaMinimum) || bad(floors.givenWhenThenMinimum)) {
    throw new TypeError('Platform floors must hold whole numbers for acceptanceCriteriaMinimum and givenWhenThenMinimum.');
  }
}

// The platform modes are the stage map, or the whole governance/check-modes.json object (the map is then its stages).
function stageMap(platformModes) {
  const map = platformModes && typeof platformModes === 'object' && platformModes.stages && typeof platformModes.stages === 'object' ? platformModes.stages : platformModes;
  STAGES.forEach((s) => {
    if (!map || (map[s] !== 'warn' && map[s] !== 'block')) throw new TypeError('Platform modes must give warn or block for every stage.');
  });
  return map;
}

function platformSettings(floors, modes) {
  const settings = { acceptanceCriteriaMinimum: floors.acceptanceCriteriaMinimum, givenWhenThenMinimum: floors.givenWhenThenMinimum, modes: {} };
  STAGES.forEach((s) => {
    settings.modes[s] = modes[s];
  });
  return settings;
}

const MAX_BYTES = 10240;

// A malformed file never yields settings and the platform values are not substituted: every caller refuses. The reason is
// fixed text; nothing from the file (key or value) is ever put in it.
function malformed(reason, hash) {
  return { settings: null, rejections: [], notRecognised: [], notices: [{ kind: 'malformed', text: reason }], state: 'malformed', hash, schemaVersion: null, note: null, addedChecks: [], ciChecks: [] };
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// JSON.parse keeps the last duplicate key silently and turns __proto__ into an own property, so this small scanner walks
// text that JSON.parse has already accepted (so it never validates) and reports the first forbidden or duplicate key at any
// depth, comparing keys on their decoded names. It keeps a stack of open containers; an object holds the set of keys seen.
// A string is read by skipping every backslash and the character after it, so an escaped quote never ends it. A string is a
// key only inside an object and straight after the opening brace or a comma; every other string is a value.
function findKeyFault(text) {
  const stack = [];
  const n = text.length;
  let i = 0;
  while (i < n) {
    const c = text[i];
    if (c === '{') {
      stack.push({ keys: new Set(), wantKey: true });
      i += 1;
    } else if (c === '[') {
      stack.push(null);
      i += 1;
    } else if (c === '}' || c === ']') {
      stack.pop();
      i += 1;
    } else if (c === ',') {
      const top = stack[stack.length - 1];
      if (top) top.wantKey = true;
      i += 1;
    } else if (c === '"') {
      let j = i + 1;
      while (text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      const top = stack[stack.length - 1];
      if (top && top.wantKey) {
        const key = JSON.parse(text.slice(i, j + 1));
        if (FORBIDDEN_KEYS.has(key)) return 'the file holds a forbidden key';
        if (top.keys.has(key)) return 'the file holds a duplicate key';
        top.keys.add(key);
        top.wantKey = false;
      }
      i = j + 1;
    } else {
      i += 1;
    }
  }
  return null;
}

// The first fault that makes the whole file unreadable, or null. Size is measured once, on the normalised bytes.
function readableFault(bytes) {
  if (bytes.length === 0) return 'the file is empty';
  let decoded;
  try {
    decoded = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch (_) {
    return 'the file is not valid UTF-8';
  }
  if (decoded.includes('\uFFFD')) return 'the file is not valid UTF-8';
  if (bytes.length > MAX_BYTES) return 'the file is over 10240 bytes';
  let parsed;
  try {
    parsed = JSON.parse(decoded);
  } catch (_) {
    return 'not valid JSON';
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return 'the file is not a JSON object';
  return findKeyFault(decoded);
}

const MAX_THRESHOLD = 20;
const MAX_ADDED_CHECKS = 10;
const MAX_CI_CHECKS = 20;
const NAME_RE = /^[a-z][a-z0-9-]{1,39}$/;
const ADDED_KEYS = ['name', 'stage', 'type', 'text', 'mode', 'message'];
const CI_KEYS = ['name', 'workflowFile', 'job', 'guards', 'description'];
const CHECK_TYPES = ['heading-present', 'text-present', 'text-absent', 'field-filled'];
const WORKFLOW_DIR = '.github/workflows/';
const MAX_NOTE_POINTS = 500;
const GIVEN_POINTS = 100;
const CONTROL_RE = /[\u0000-\u001f\u007f]/;
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

const cut = (str) => Array.from(str).slice(0, GIVEN_POINTS).join('');

// What a rejection records for the value given: small, whatever the file held. Strings are cut, arrays and objects become
// their JSON text, cut; numbers, booleans and null are carried as they are.
function givenOf(value) {
  if (typeof value === 'string') return cut(value);
  if (value !== null && typeof value === 'object') {
    // A deeply nested value can overflow the stack when serialised; the function must never throw on file text, so fall
    // back to a fixed type tag.
    try {
      return cut(JSON.stringify(value));
    } catch (_) {
      return Array.isArray(value) ? '[array]' : '[object]';
    }
  }
  return value;
}

function reject(setting, value, floor, reason) {
  return { setting, given: givenOf(value), floor, reason };
}

// A threshold: whole number (written 4, 4.0 or 1e1), at most 20, at least the platform floor. Returns { value } or { rejection }.
function resolveThreshold(setting, value, floor, ceiling) {
  if (typeof value !== 'number' || !Number.isInteger(value)) return { rejection: reject(setting, value, null, 'must be a whole number') };
  if (value > MAX_THRESHOLD) return { rejection: reject(setting, value, null, 'must not be above ' + MAX_THRESHOLD) };
  if (value < floor) return { rejection: reject(setting, value, floor, 'is below the platform floor of ' + floor) };
  if (ceiling !== undefined && value > ceiling) {
    return { rejection: reject(setting, value, ceiling, 'is above the acceptance criteria minimum of ' + ceiling + ', so no story could meet it') };
  }
  return { value };
}

const length = (str) => Array.from(str).length;

// A name for an added or declared check: text matching the pattern, not repeating an earlier accepted entry's name.
// Returns a fixed reason, or null when the name is fine.
function nameFault(value, seen) {
  if (typeof value !== 'string') return 'must be text';
  if (!NAME_RE.test(value)) return 'must be 2 to 40 lower case letters, digits or hyphens, starting with a letter';
  if (seen.names.has(value)) return 'repeats the name of an earlier ' + seen.kind + ' check';
  return null;
}

// Text of a stated length range with no control character. Returns a fixed reason, or null.
function textFault(value, min, max) {
  if (typeof value !== 'string') return 'must be text';
  const n = length(value);
  if (n < min || n > max) return min === 0 ? 'must be at most ' + max + ' characters' : 'must be ' + min + ' to ' + max + ' characters';
  if (CONTROL_RE.test(value)) return 'must not contain a control character';
  return null;
}

// Reads one list of entries. fields is an ordered list of [key, optional, check(value, entry, seen) -> reason or null]. The
// first fault of an entry rejects that entry alone; nothing from the file is evaluated, and each accepted entry is a fresh
// plain object built field by field.
function readEntries(setting, list, max, keys, fields, label, build) {
  const entries = [];
  const rejections = [];
  const seen = { kind: label, names: new Set() };
  const pairs = new Set();
  list.forEach((entry, i) => {
    const at = setting + '[' + i + ']';
    if (i >= max) {
      rejections.push(reject(at, entry, null, 'more than ' + max + ' entries'));
      return;
    }
    if (!isPlainObject(entry)) {
      rejections.push(reject(at, entry, null, 'must be an object'));
      return;
    }
    const unknown = Object.keys(entry).find((k) => !keys.includes(k));
    if (unknown !== undefined) {
      rejections.push(reject(at + '.' + cut(unknown), entry[unknown], null, 'is not a key of ' + (label === 'added' ? 'an added' : 'a declared') + ' check'));
      return;
    }
    for (let f = 0; f < fields.length; f += 1) {
      const [key, optional, check] = fields[f];
      if (optional && !has(entry, key)) continue;
      const fault = check(entry[key], entry, seen);
      if (fault) {
        rejections.push(reject(at + '.' + key, entry[key], null, fault));
        return;
      }
    }
    const made = build(entry);
    if (label === 'declared') {
      const pair = JSON.stringify([made.workflowFile, made.job]);
      if (pairs.has(pair)) {
        rejections.push(reject(at + '.job', entry.job, null, 'repeats the workflow file and job of an earlier declared check'));
        return;
      }
      pairs.add(pair);
    }
    seen.names.add(made.name);
    entries.push(made);
  });
  return { entries, rejections };
}

const stageFault = (v) => (STAGES.includes(v) ? null : 'must be one of the five stages');

function resolveAddedChecks(list) {
  return readEntries('addedChecks', list, MAX_ADDED_CHECKS, ADDED_KEYS, [
    ['name', false, (v, e, seen) => nameFault(v, seen)],
    ['stage', false, stageFault],
    ['type', false, (v) => (CHECK_TYPES.includes(v) ? null : 'must be one of the four check types')],
    ['text', false, (v) => (typeof v === 'string' && v !== '' && length(v) <= 120 && v.trim() === '' ? 'must not be only spaces or line breaks' : textFault(v, 1, 120))],
    ['mode', true, (v) => (v === 'warn' || v === 'block' ? null : 'must be warn or block')],
    ['message', true, (v) => textFault(v, 0, 200)],
  ], 'added', (e) => ({
    name: e.name,
    stage: e.stage,
    type: e.type,
    text: e.text,
    mode: has(e, 'mode') ? e.mode : 'warn',
    message: has(e, 'message') ? e.message : null,
  }));
}

function workflowFileFault(v) {
  if (typeof v !== 'string') return 'must be text';
  if (length(v) > 100 || !v.startsWith(WORKFLOW_DIR) || !(v.endsWith('.yml') || v.endsWith('.yaml')) || v.includes('..') || v.includes('\\') || CONTROL_RE.test(v)) {
    return 'must be a .yml or .yaml file under ' + WORKFLOW_DIR + ', at most 100 characters';
  }
  return null;
}

function resolveCiChecks(list) {
  return readEntries('ciChecks', list, MAX_CI_CHECKS, CI_KEYS, [
    ['name', false, (v, e, seen) => nameFault(v, seen)],
    ['workflowFile', false, workflowFileFault],
    ['job', false, (v) => textFault(v, 1, 100)],
    ['guards', true, stageFault],
    ['description', true, (v) => textFault(v, 0, 200)],
  ], 'declared', (e) => ({
    name: e.name,
    workflowFile: e.workflowFile,
    job: e.job,
    guards: has(e, 'guards') ? e.guards : null,
    description: has(e, 'description') ? e.description : null,
  }));
}

// Applies a parsed, structurally sound file to the platform values. Order: acceptance criteria minimum, Given/When/Then
// minimum (against the effective criteria minimum), modes in stage order, then the note.
function applyFile(file, floors, platformModes, hash, version) {
  const settings = platformSettings(floors, platformModes);
  const rejections = [];
  const notRecognised = [];
  let note = null;
  Object.keys(file).forEach((k) => {
    const v2Key = version === 2 && (k === 'addedChecks' || k === 'ciChecks');
    if (k !== 'schemaVersion' && k !== 'thresholds' && k !== 'modes' && k !== 'note' && !v2Key) notRecognised.push(k);
  });

  if (has(file, 'thresholds')) {
    const section = file.thresholds;
    if (!isPlainObject(section)) {
      rejections.push(reject('thresholds', section, null, 'must be an object'));
    } else {
      Object.keys(section).forEach((k) => {
        if (k !== 'acceptanceCriteriaMinimum' && k !== 'givenWhenThenMinimum') notRecognised.push('thresholds.' + k);
      });
      if (has(section, 'acceptanceCriteriaMinimum')) {
        const r = resolveThreshold('thresholds.acceptanceCriteriaMinimum', section.acceptanceCriteriaMinimum, floors.acceptanceCriteriaMinimum);
        if (r.rejection) rejections.push(r.rejection);
        else settings.acceptanceCriteriaMinimum = r.value;
      }
      if (has(section, 'givenWhenThenMinimum')) {
        const r = resolveThreshold('thresholds.givenWhenThenMinimum', section.givenWhenThenMinimum, floors.givenWhenThenMinimum, settings.acceptanceCriteriaMinimum);
        if (r.rejection) rejections.push(r.rejection);
        else settings.givenWhenThenMinimum = r.value;
      }
    }
  }

  if (has(file, 'modes')) {
    const section = file.modes;
    if (!isPlainObject(section)) {
      rejections.push(reject('modes', section, null, 'must be an object'));
    } else {
      Object.keys(section).forEach((k) => {
        if (!STAGES.includes(k)) notRecognised.push('modes.' + k);
      });
      STAGES.forEach((stage) => {
        if (!has(section, stage)) return;
        const setting = 'modes.' + stage;
        const given = section[stage];
        if (given !== 'warn' && given !== 'block') rejections.push(reject(setting, given, null, 'must be warn or block'));
        else if (given === 'warn' && platformModes[stage] === 'block') {
          rejections.push(reject(setting, given, 'block', 'is weaker than the platform mode block'));
        } else settings.modes[stage] = given;
      });
    }
  }

  if (has(file, 'note')) {
    const given = file.note;
    if (typeof given !== 'string') rejections.push(reject('note', given, null, 'the note must be text'));
    else if (Array.from(given).length > MAX_NOTE_POINTS) rejections.push(reject('note', given, null, 'the note is over 500 characters'));
    else if (CONTROL_RE.test(given)) rejections.push(reject('note', given, null, 'the note contains a control character'));
    else note = given;
  }

  let addedChecks = [];
  let ciChecks = [];
  if (version === 2) {
    if (has(file, 'addedChecks')) {
      if (!Array.isArray(file.addedChecks)) rejections.push(reject('addedChecks', file.addedChecks, null, 'addedChecks must be an array'));
      else {
        const r = resolveAddedChecks(file.addedChecks);
        addedChecks = r.entries;
        r.rejections.forEach((x) => rejections.push(x));
      }
    }
    if (has(file, 'ciChecks')) {
      if (!Array.isArray(file.ciChecks)) rejections.push(reject('ciChecks', file.ciChecks, null, 'ciChecks must be an array'));
      else {
        const r = resolveCiChecks(file.ciChecks);
        ciChecks = r.entries;
        r.rejections.forEach((x) => rejections.push(x));
      }
    }
  }

  return { settings, rejections, notRecognised, notices: [], state: 'file', hash, schemaVersion: version, note, addedChecks, ciChecks };
}

function interpretTenantRules(text, floors, platformModes) {
  checkFloors(floors);
  const modes = stageMap(platformModes);
  if (text === null || text === undefined) {
    return {
      settings: platformSettings(floors, modes),
      rejections: [],
      notRecognised: [],
      notices: [{ kind: 'no-file', text: 'there is no rule file, so the platform values apply' }],
      state: 'no-file',
      hash: 'none',
      schemaVersion: null,
      note: null,
      addedChecks: [],
      ciChecks: [],
    };
  }
  const bytes = normalise(toBytes(text));
  const hash = sha256(bytes);
  const reason = readableFault(bytes);
  if (reason) return malformed(reason, hash);
  const parsed = JSON.parse(bytes.toString('utf8'));
  if (parsed.schemaVersion !== 1 && parsed.schemaVersion !== 2) return malformed('schemaVersion is missing or not 1 or 2', hash);
  return applyFile(parsed, floors, modes, hash, parsed.schemaVersion);
}

// gac-s19: the text the hash was taken of, for display. The same normaliser (byte order mark removed, CRLF turned into LF), then decoded
// as UTF-8 without throwing (an invalid byte becomes the replacement character). `bytes` is the normalised byte length, so a caller can
// apply the size limit the format sets. No rule is interpreted here.
function normaliseRuleText(text) {
  const bytes = normalise(toBytes(text));
  return { text: new TextDecoder('utf-8', { fatal: false, ignoreBOM: true }).decode(bytes), bytes: bytes.length };
}

module.exports = { interpretTenantRules, hashRuleText, normaliseRuleText, MAX_RULE_TEXT_BYTES: MAX_BYTES };
