'use strict';

// gate-check-results.js -- gac-s4: the web confirm step runs the rule checks for a stage and saves every result.
//
// The checks themselves are in the shared governance package (src/enforcement/cli-outer-loop.js, ADR-013); this
// module only runs the validator it is given, reads the stage's mode from governance/check-modes.json, and saves
// the results to the append-only gate_check_results table. Rows are only ever added: this file issues INSERT and
// SELECT, never UPDATE or DELETE.
//
// The store is an injectable adapter (CLAUDE.md D37). The unwired default throws. server.js wires the real
// database-backed store through wireGateCheckResults(pool) in the DATABASE_URL block, and the in-memory fake
// database in test mode.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const { escHtml } = require('../utils/html-shell');

const VALIDATOR_FILE = path.join(__dirname, '..', '..', 'enforcement', 'cli-outer-loop.js');
const DEFAULT_MODES_FILE = path.join(__dirname, '..', '..', '..', 'governance', 'check-modes.json');

// The stages the web journey confirms that have a code check, and the gate each is checked against.
const STAGE_GATES = {
  discovery: 'discovery-approved',
  'benefit-metric': 'benefit-metric-active',
  definition: 'definition-complete',
  'test-plan': 'test-plan-complete',
  'definition-of-ready': 'definition-of-ready',
};

// ── Modes ────────────────────────────────────────────────────────────────────

let _modesFile = DEFAULT_MODES_FILE;
function setModesPath(file) { _modesFile = file || DEFAULT_MODES_FILE; }

// Reads each stage's mode ("warn" or "block"). A file that is missing, cannot be parsed or does not give a valid
// mode for every stage fails closed: every stage blocks, and `problem` says why.
function readCheckModes(file) {
  const target = file || _modesFile;
  const closed = (why) => {
    const modes = {};
    Object.keys(STAGE_GATES).forEach((stage) => { modes[stage] = 'block'; });
    return { modes, failedClosed: true, problem: 'governance/check-modes.json ' + why + ', so every stage blocks' };
  };
  let data;
  try {
    data = JSON.parse(fs.readFileSync(target, 'utf8').replace(/^﻿/, ''));
  } catch (_) {
    return closed('is missing or could not be read');
  }
  const stages = data && typeof data === 'object' && data.stages;
  if (!stages || typeof stages !== 'object') return closed('has no stages');
  const modes = {};
  for (const stage of Object.keys(STAGE_GATES)) {
    if (stages[stage] !== 'warn' && stages[stage] !== 'block') return closed('has no valid mode for ' + stage);
    modes[stage] = stages[stage];
  }
  return { modes, failedClosed: false, problem: null };
}

// ── Rule version ─────────────────────────────────────────────────────────────

// A short hash of the validator's source, so it changes whenever the validator does. Line endings are ignored so
// that the same source gives the same version on every machine.
function ruleVersionOf(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 12);
}
let _ruleVersion = null;
function ruleVersion() {
  if (!_ruleVersion) _ruleVersion = ruleVersionOf(VALIDATOR_FILE);
  return _ruleVersion;
}

// ── The results store (injectable adapter) ───────────────────────────────────

function _unwired() {
  throw new Error('Adapter not wired: gateCheckResultsStore. Call setStore() with a real implementation before use.');
}
let _store = { insert: _unwired, select: _unwired };
function setStore(store) { _store = store; }
function isWired() { return _store.insert !== _unwired; }

const COLUMNS = ['id', 'tenant_id', 'feature_slug', 'story_id', 'stage', 'check_id', 'result', 'mode', 'rule_version', 'actor', 'recorded_at'];

async function migrateGateCheckResultsSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS gate_check_results (
      id           UUID        PRIMARY KEY,
      tenant_id    TEXT        NOT NULL,
      feature_slug TEXT        NOT NULL,
      story_id     TEXT,
      stage        TEXT        NOT NULL,
      check_id     TEXT        NOT NULL,
      result       TEXT        NOT NULL,
      mode         TEXT        NOT NULL,
      rule_version TEXT        NOT NULL,
      actor        TEXT        NOT NULL,
      recorded_at  TIMESTAMPTZ NOT NULL
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS gate_check_results_tenant_feature ON gate_check_results (tenant_id, feature_slug, recorded_at)');
}

// The database-backed store: one multi-row INSERT, so a run is saved whole or not at all, and a SELECT by tenant.
function pgStore(pool) {
  return {
    insert: async (rows) => {
      const values = [];
      const params = [];
      rows.forEach((row, i) => {
        values.push('(' + COLUMNS.map((_, c) => '$' + (i * COLUMNS.length + c + 1)).join(', ') + ')');
        COLUMNS.forEach((c) => params.push(row[c]));
      });
      await pool.query('INSERT INTO gate_check_results (' + COLUMNS.join(', ') + ') VALUES ' + values.join(', '), params);
    },
    select: async (tenantId, featureSlug) => {
      const res = await pool.query(
        'SELECT ' + COLUMNS.join(', ') + ' FROM gate_check_results WHERE tenant_id = $1 AND feature_slug = $2 ORDER BY recorded_at, check_id',
        [tenantId, featureSlug]);
      return res.rows;
    },
  };
}

// Production wiring: the store is set at once (so it is never silently unwired) and the table is created
// when the server starts. Returns the migration's promise; a failed migration makes later saves fail, which the
// person is told about.
function wireGateCheckResults(pool) {
  setStore(pgStore(pool));
  return migrateGateCheckResultsSchema(pool);
}

// One row for each check of one run. Times rise by a millisecond for each check so the order of the checks is kept.
function buildRows(run) {
  const base = Date.now();
  return (run.checks || []).map((check, i) => ({
    id: crypto.randomUUID(),
    tenant_id: run.tenantId,
    feature_slug: run.featureSlug,
    story_id: run.storyId || null,
    stage: run.stage,
    check_id: check.name,
    result: check.result,
    mode: run.mode,
    rule_version: ruleVersion(),
    actor: run.actor,
    recorded_at: new Date(base + i).toISOString(),
  }));
}

async function saveResults(rows) {
  if (!isWired()) _unwired();
  rows.forEach((row) => {
    if (!row.tenant_id) throw new Error('A result needs a tenant.');
    if (!row.actor) throw new Error('A result needs the person who confirmed.');
  });
  if (rows.length) await _store.insert(rows);
}

// Results for one piece of work, for one tenant only.
async function readResults(query) {
  if (!isWired()) _unwired();
  if (!query || !query.tenantId) throw new Error('A tenant is required to read results.');
  const rows = await _store.select(query.tenantId, query.featureSlug);
  return rows
    .filter((r) => r.tenant_id === query.tenantId)
    .filter((r) => !query.storyId || r.story_id === query.storyId)
    .filter((r) => !query.stage || r.stage === query.stage);
}

// ── Running a stage's checks and recording them ──────────────────────────────

// Runs the stage's checks with the given validator, reads the stage's mode, and saves each result. Returns
// { ran: false } when there is nothing to run or record: not a checked stage, no store wired, or a validator that
// reports no per-check results. Never throws for a failed save: that is reported in the result.
async function runAndRecord(args) {
  const gate = STAGE_GATES[args.stage];
  if (!gate || !isWired()) return { ran: false };
  let validation;
  try {
    validation = args.validate(args.absPath, gate, args.repoRoot);
  } catch (err) {
    // The definition of ready refusal path reports a validator that throws itself; nothing more is added here.
    if (args.stage === 'definition-of-ready') return { ran: false };
    return { ran: true, validatorError: true, recorded: false, failed: [], mode: null };
  }
  if (!validation || !Array.isArray(validation.checks)) return { ran: false };
  const modes = readCheckModes();
  const mode = modes.modes[args.stage];
  const failed = validation.checks.filter((c) => c.result === 'fail');
  const outcome = { ran: true, validation, mode, modeProblem: modes.problem, failed, recorded: false };
  try {
    await saveResults(buildRows({
      checks: validation.checks, mode, tenantId: args.tenantId, featureSlug: args.featureSlug, storyId: args.storyId,
      stage: args.stage, actor: args.actor,
    }));
    outcome.recorded = true;
  } catch (err) {
    outcome.saveError = err && err.message;
    console.error('[gac-s4] saving check results failed:', outcome.saveError);
  }
  return outcome;
}

// ── What the person is told ──────────────────────────────────────────────────

// True when the person must be told something before they continue.
function needsNotice(outcome) {
  return !!(outcome && outcome.ran && (outcome.failed.length > 0 || !outcome.recorded));
}

// The page body: a warning or a recording problem, announced by role and by its words, then a way to continue.
// Nothing here says a check passed. `next` is the address the confirm would have redirected to.
function renderGateNotice(outcome, next) {
  const parts = ['<div class="sw-page-content">', '<h1>Stage confirmed</h1>'];
  if (outcome.validatorError) {
    parts.push('<div role="alert"><p><strong>Not recorded:</strong> the rule checks for this stage could not be run, so no result was recorded.</p></div>');
  } else {
    if (outcome.failed.length) {
      const items = outcome.failed.map((c) => '<li>' + escHtml(c.name) + (c.detail ? ': ' + escHtml(c.detail) : '') + '</li>').join('');
      parts.push('<div role="alert"><p><strong>Warning:</strong> ' + outcome.failed.length + (outcome.failed.length === 1 ? ' rule check' : ' rule checks') +
        ' did not succeed. This stage only warns, so you can continue.</p><ul>' + items + '</ul></div>');
    }
    if (!outcome.recorded) {
      parts.push('<div role="alert"><p><strong>Not recorded:</strong> the results of the rule checks for this stage could not be saved. Tell your platform team if this keeps happening.</p></div>');
    } else {
      parts.push('<p>The result of each rule check was recorded.</p>');
    }
  }
  parts.push('<p><a class="sw-btn sw-btn--primary" href="' + escHtml(next) + '">Continue</a></p>', '</div>');
  return parts.join('');
}

// Holds the redirect the confirm step would send and sends `html` (with the redirect address filled in where the
// page has the placeholder) in its place. Any other response goes through untouched.
const CONTINUE_PLACEHOLDER = '__GATE_CONTINUE__';
function holdRedirectWithPage(res, html) {
  const writeHead = res.writeHead.bind(res);
  const end = res.end.bind(res);
  let held = null;
  res.writeHead = function (status, headers) {
    if (status === 303 && headers && headers.Location) { held = headers.Location; return res; }
    return writeHead(status, headers);
  };
  res.end = function (body) {
    if (held === null) return end(body);
    writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return end(html.split(escHtml(CONTINUE_PLACEHOLDER)).join(escHtml(held)));
  };
}

module.exports = {
  STAGE_GATES, readCheckModes, setModesPath, ruleVersion, ruleVersionOf,
  setStore, isWired, migrateGateCheckResultsSchema, wireGateCheckResults,
  buildRows, saveResults, readResults, runAndRecord,
  needsNotice, renderGateNotice, holdRedirectWithPage, CONTINUE_PLACEHOLDER,
};
