'use strict';

// gac-s10a2: the platform's own minimums and modes, held as data and read here (and only here) with a fail closed last
// resort. ADR-013: rules are interpreted only in the shared governance package, so this module imports nothing from the web.
//
// The files are read from the platform install directory (this module's own place in the install), never from the
// repository root being judged: a tenant's checkout can hold its own governance files and must not lower the platform. The
// result is read once per process and cached; every setter clears the cache.

const fs = require('fs');
const path = require('path');

// The only platform numbers left in code: what applies when the floors file cannot be read.
const LAST_RESORT = { acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3, mode: 'block' };

// The stages the web journey confirms. STAGE_GATES in the web module must list the same stages (a test compares them).
const STAGE_NAMES = ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready'];

const FLOORS_UNREADABLE = "the platform's own floors file could not be read; the last resort values 3, 3 and block are in force";
const MODES_UNREADABLE = "the platform's own modes file could not be read; every stage is block";

const MIN_FLOOR = 3;
const MAX_FLOOR = 20;

const INSTALL_DIR = path.resolve(__dirname, '..', '..');
let _platformDir = INSTALL_DIR;
let _modesPath = null;
let _cache = null;

function resetPlatformCache() { _cache = null; }
function setPlatformDir(dir) { _platformDir = dir || INSTALL_DIR; _cache = null; }
function setModesPath(file) { _modesPath = file || null; _cache = null; }
function getModesPath() { return _modesPath || path.join(_platformDir, 'governance', 'check-modes.json'); }

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));

// Reads each stage's mode ("warn" or "block"). A file that is missing, cannot be parsed or does not give a valid mode for
// every stage fails closed: every stage blocks, and `problem` says why.
function readModesFile(file, stageNames) {
  const closed = (why) => {
    const modes = {};
    stageNames.forEach((stage) => { modes[stage] = 'block'; });
    return { modes, failedClosed: true, problem: 'governance/check-modes.json ' + why + ', so every stage blocks' };
  };
  let data;
  try {
    data = readJson(file);
  } catch (_) {
    return closed('is missing or could not be read');
  }
  const stages = data && typeof data === 'object' && data.stages;
  if (!stages || typeof stages !== 'object') return closed('has no stages');
  const modes = {};
  for (const stage of stageNames) {
    if (stages[stage] !== 'warn' && stages[stage] !== 'block') return closed('has no valid mode for ' + stage);
    modes[stage] = stages[stage];
  }
  return { modes, failedClosed: false, problem: null };
}

const validFloor = (v) => Number.isInteger(v) && v >= MIN_FLOOR && v <= MAX_FLOOR;

// Both floors are valid or both fall back to the last resort, even if the sibling is valid.
function readFloorsFile(file) {
  try {
    const data = readJson(file);
    if (data && typeof data === 'object' && !Array.isArray(data) && validFloor(data.acceptanceCriteriaMinimum) && validFloor(data.givenWhenThenMinimum)) {
      return { floors: { acceptanceCriteriaMinimum: data.acceptanceCriteriaMinimum, givenWhenThenMinimum: data.givenWhenThenMinimum }, notice: null };
    }
  } catch (_) { /* fall through to the last resort */ }
  return {
    floors: { acceptanceCriteriaMinimum: LAST_RESORT.acceptanceCriteriaMinimum, givenWhenThenMinimum: LAST_RESORT.givenWhenThenMinimum },
    notice: { kind: 'floors-unreadable', text: FLOORS_UNREADABLE },
  };
}

// { floors, platformModes, notices } for interpretTenantRules. Never throws.
function loadPlatformFloors() {
  if (!_cache) _cache = build();
  return JSON.parse(JSON.stringify(_cache));
}

function build() {
  const f = readFloorsFile(path.join(_platformDir, 'governance', 'platform-floors.json'));
  const m = readModesFile(getModesPath(), STAGE_NAMES);
  const found = [];
  if (f.notice) found.push(f.notice);
  if (m.failedClosed) found.push({ kind: 'modes-unreadable', text: MODES_UNREADABLE });
  return { floors: f.floors, platformModes: m.modes, notices: found };
}

module.exports = { loadPlatformFloors, LAST_RESORT, STAGE_NAMES, MIN_FLOOR, MAX_FLOOR, readModesFile, setPlatformDir, setModesPath, getModesPath, resetPlatformCache };
