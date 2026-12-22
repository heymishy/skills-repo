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
const { readModesFile, setModesPath, getModesPath } = require('../../enforcement/platform-floors');
const { evaluateAddedChecks, buildOrgCheckId, ORG_CHECK_PREFIX } = require('../../enforcement/added-checks');

const VALIDATOR_FILE = path.join(__dirname, '..', '..', 'enforcement', 'cli-outer-loop.js');

// The stages the web journey confirms that have a code check, and the gate each is checked against.
const STAGE_GATES = {
  discovery: 'discovery-approved',
  'benefit-metric': 'benefit-metric-active',
  definition: 'definition-complete',
  'test-plan': 'test-plan-complete',
  'definition-of-ready': 'definition-of-ready',
};

// gac-s10c1a: the gates whose checks read an organisation's thresholds. Only these receive `rules.settings`; every other
// stage's validator ignores the fifth parameter, so none is handed it.
const THRESHOLD_GATES = ['definition-complete', 'definition-of-ready', 'dor-signed-off'];

// The settings to hand to a validator for this gate (the one `rules.settings` object, never a copy), or undefined. Handing them
// over sets `rules.appliedToVerdict`: it means "the settings were handed to a validator" and does not depend on the check passing.
function settingsForGate(gate, rules) {
  if (!rules || typeof rules !== 'object' || !rules.settings || THRESHOLD_GATES.indexOf(gate) === -1) return undefined;
  rules.appliedToVerdict = true;
  return rules.settings;
}

// The sentence added to a failure that a raised value caused: the count found is at or above the platform floor and below the
// organisation's minimum. The count and the minimum are read only from the validator's own fixed failure texts (anchored, so
// words in a file cannot make one), and the floor comes from `rules.floors`, never a constant. Returns '' for every other failure.
const COUNT_FAIL_RE = /^(?:DEFINITION_COMPLETE|H2) FAIL: minimum (\d+) ACs required, found (\d+)$/;
const GWT_FAIL_RE = /^H2 FAIL: fewer than (\d+) ACs in Given\/When\/Then format \(found (\d+)\)$/;
function thresholdSentence(text, rules) {
  if (typeof text !== 'string' || !rules || !rules.floors) return '';
  const line = text.trim();
  let m = COUNT_FAIL_RE.exec(line);
  let floor = m ? rules.floors.acceptanceCriteriaMinimum : undefined;
  if (!m) { m = GWT_FAIL_RE.exec(line); floor = m ? rules.floors.givenWhenThenMinimum : undefined; }
  if (!m || !Number.isInteger(floor)) return '';
  const minimum = Number(m[1]);
  const found = Number(m[2]);
  if (!(found >= floor && found < minimum)) return '';
  return "Set by your organisation's rule file; the platform minimum is " + floor + '.';
}

// ── Modes ──────────────────────────────────────────────────────────────────────────────

// The platform's modes are read by the shared governance package (gac-s10a2), which owns the one stored path:
// setModesPath is re-exported from there, so the web and the loader read the same modes file.

// Reads each stage's mode ("warn" or "block"). A file that is missing, cannot be parsed or does not give a valid
// mode for every stage fails closed: every stage blocks, and `problem` says why.
function readCheckModes(file) {
  return readModesFile(file || getModesPath(), Object.keys(STAGE_GATES));
}

// The mode for a stage and the sentence explaining an unreadable modes file (or null). Settings present: the mode is
// settings.modes[stage] and the sentence is the text of the modes-unreadable notice. No settings: the one modes reader.
function effectiveModeFor(stage, rules) {
  const settings = rules && typeof rules === 'object' ? rules.settings : null;
  const given = settings && settings.modes ? settings.modes[stage] : undefined;
  if (given === 'warn' || given === 'block') {
    const notice = Array.isArray(rules.notices) ? rules.notices.find((n) => n && n.kind === 'modes-unreadable') : null;
    return { mode: given, problem: notice && typeof notice.text === 'string' ? notice.text : null };
  }
  const modes = readCheckModes();
  return { mode: modes.modes[stage], problem: modes.problem };
}

// ── Rule version ─────────────────────────────────────────────────────────────

// A short hash of the validator's source, so it changes whenever the validator does. It hashes the whole validator
// file, so any edit to it (a comment, or a check this stage does not run) changes the version of every later result. Line endings are ignored so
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
let _store = { insert: _unwired, select: _unwired, latestRuleFileHash: _unwired };
function setStore(store) { _store = store; }
function isWired() { return _store.insert !== _unwired; }

// gac-s10b2a: fifteen columns. The last four are nullable and say which rule file was in force (product, hash, state, settings read).
const COLUMNS = ['id', 'tenant_id', 'feature_slug', 'story_id', 'stage', 'check_id', 'result', 'mode', 'rule_version', 'actor', 'recorded_at',
  'product_id', 'rule_file_hash', 'rule_file_state', 'applied_settings'];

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
  // gac-s10b2a: four nullable columns, added only when missing, so the migration repeats safely and old rows are left as they are.
  await pool.query('ALTER TABLE gate_check_results ADD COLUMN IF NOT EXISTS product_id TEXT');
  await pool.query('ALTER TABLE gate_check_results ADD COLUMN IF NOT EXISTS rule_file_hash TEXT');
  await pool.query('ALTER TABLE gate_check_results ADD COLUMN IF NOT EXISTS rule_file_state TEXT');
  await pool.query('ALTER TABLE gate_check_results ADD COLUMN IF NOT EXISTS applied_settings TEXT');
  await pool.query('CREATE INDEX IF NOT EXISTS gate_check_results_tenant_feature ON gate_check_results (tenant_id, feature_slug, recorded_at)');
  await pool.query('CREATE INDEX IF NOT EXISTS gate_check_results_tenant_product ON gate_check_results (tenant_id, product_id, recorded_at)');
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
    // gac-s10b2a: the hash of the rule file on the product's most recent row, for this tenant only. The driver returns a date value;
    // it is converted here, so the exported function hands back an ISO 8601 string unchanged.
    latestRuleFileHash: async (tenantId, productId) => {
      const res = await pool.query(
        'SELECT rule_file_hash, recorded_at FROM gate_check_results WHERE tenant_id = $1 AND product_id = $2 ORDER BY recorded_at DESC LIMIT 1',
        [tenantId, productId]);
      const row = res && res.rows && res.rows[0];
      if (!row) return null;
      return { hash: row.rule_file_hash, recordedAt: row.recorded_at instanceof Date ? row.recorded_at.toISOString() : new Date(row.recorded_at).toISOString() };
    },
    // gac-s20: one page of the organisation's features (one SELECT, tenant first, bound LIMIT and OFFSET), and one page of one feature's rows.
    // The driver returns recorded times as date values and COUNT(*) as text; the page that shows them handles both.
    featureSummaries: async (tenantId, limit, offset) => {
      const res = await pool.query(
        'SELECT tenant_id, feature_slug, COUNT(*) AS result_count, MAX(recorded_at) AS last_recorded_at FROM gate_check_results WHERE tenant_id = $1 ' +
        'GROUP BY tenant_id, feature_slug ORDER BY last_recorded_at DESC, feature_slug LIMIT $2 OFFSET $3',
        [tenantId, limit, offset]);
      return res.rows;
    },
    selectPage: async (tenantId, featureSlug, limit, offset) => {
      const res = await pool.query(
        'SELECT ' + COLUMNS.join(', ') + ' FROM gate_check_results WHERE tenant_id = $1 AND feature_slug = $2 ORDER BY recorded_at DESC, check_id, id LIMIT $3 OFFSET $4',
        [tenantId, featureSlug, limit, offset]);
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

// gac-s10b2a: what is recorded about the rule file in force. `rules` is the resolved rules object (gac-s10b1a) or undefined. The
// product id is never read from it. The hash is the one the resolver already computed for a file, and the text `none` for every
// state with no file. Only the first 20 unknown keys are kept, each cut to 100 code points, and the note and notice text are
// never stored. `appliedToVerdict` is read here, after the validator has run, because handing the settings over sets it.
const NOT_RECOGNISED_MAX = 20;
const NOT_RECOGNISED_POINTS = 100;
const cutPoints = (v) => Array.from(String(v)).slice(0, NOT_RECOGNISED_POINTS).join('');
function appliedSettingsText(rules) {
  const rejections = (Array.isArray(rules.rejections) ? rules.rejections : []).map((r) => ({
    setting: r.setting,
    // A rejected note would carry the note's own text; the note is never stored. The same holds for the text of an added or declared check's
    // message or description (gac-s18c): the rejection's setting, reason and a cut given value are kept for everything else.
    given: (r.setting === 'note' || (typeof r.setting === 'string' && /\.(message|description)$/.test(r.setting))) ? null : (typeof r.given === 'string' ? cutPoints(r.given) : (r.given === undefined ? null : r.given)),
    floor: r.floor === undefined ? null : r.floor, reason: r.reason }));
  return JSON.stringify({
    settings: rules.settings === undefined ? null : rules.settings,
    rejections,
    notRecognised: (Array.isArray(rules.notRecognised) ? rules.notRecognised : []).slice(0, NOT_RECOGNISED_MAX).map(cutPoints),
    schemaVersion: rules.schemaVersion === undefined ? null : rules.schemaVersion,
    noticeKinds: (Array.isArray(rules.notices) ? rules.notices : []).map((n) => n && n.kind).filter((k) => typeof k === 'string'),
    appliedToVerdict: rules.appliedToVerdict === true,
  });
}
function ruleColumns(run) {
  const productId = run.productId ? String(run.productId) : null;
  const rules = run.rules && typeof run.rules === 'object' ? run.rules : null;
  if (!rules) return { product_id: productId, rule_file_hash: null, rule_file_state: null, applied_settings: null };
  return {
    product_id: productId,
    rule_file_hash: rules.state === 'file' && typeof rules.hash === 'string' ? rules.hash : 'none',
    rule_file_state: typeof rules.state === 'string' ? rules.state : null,
    applied_settings: appliedSettingsText(rules),
  };
}

// One row for each check of one run. Times rise by a millisecond for each check so the order of the checks is kept.
function buildRows(run) {
  const base = Date.now();
  const ruleCols = ruleColumns(run);
  return (run.checks || []).map((check, i) => Object.assign({
    id: crypto.randomUUID(),
    tenant_id: run.tenantId,
    feature_slug: run.featureSlug,
    story_id: run.storyId || null,
    stage: run.stage,
    check_id: check.name,
    result: check.result,
    mode: check.ownMode || run.mode,
    rule_version: ruleVersion(),
    actor: run.actor,
    recorded_at: new Date(base + i).toISOString(),
  }, ruleCols));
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

// gac-s10b2a: the hash of the rule file on a product's most recent row, for this tenant only: { hash, recordedAt } or null when the
// product has no row. A store without the method (an older double) is a wiring fault and throws, never a silent null.
async function latestRuleFileHash(tenantId, productId) {
  if (!_store || typeof _store.latestRuleFileHash !== 'function') _unwired();
  return _store.latestRuleFileHash(tenantId, productId);
}

// gac-s20: one page of the tenant's features, most recent result first: [{ tenant_id, feature_slug, result_count, last_recorded_at }].
// `limit` and `offset` are the caller's (the page reads one more row than it shows). A row of another tenant is dropped. A store without
// the method is a wiring fault and throws, never a silent empty list.
async function listFeatureSummaries(tenantId, page) {
  if (!_store || typeof _store.featureSummaries !== 'function') _unwired();
  if (!tenantId) throw new Error('A tenant is required to read results.');
  const rows = await _store.featureSummaries(tenantId, page.limit, page.offset);
  return rows.filter((r) => r.tenant_id === tenantId);
}

// gac-s20: one page of one feature's rows, newest first, for this tenant only.
async function readResultsPage(tenantId, featureSlug, page) {
  if (!_store || typeof _store.selectPage !== 'function') _unwired();
  if (!tenantId) throw new Error('A tenant is required to read results.');
  const rows = await _store.selectPage(tenantId, featureSlug, page.limit, page.offset);
  return rows.filter((r) => r.tenant_id === tenantId);
}

// ── An organisation's added checks (gac-s18c) ────────────────────────────────

const MAX_ARTEFACT_BYTES = 1048576;
const NOT_JUDGED_OVER = 'Not judged: the artefact is over 1 MB.';
const NOT_JUDGED_READ = 'Not judged: the artefact could not be read.';
const NOT_JUDGED_FAULT = 'Not judged: the check could not be run.';
const REFUSAL_SENTENCE = 'The stage is already recorded as complete; this refusal stops the move on to the next stage.';

// The added checks of this stage, judged once with all their entries against the confirmed artefact read once from disk. An entry whose name
// cannot make an identifier is left out and counted (the reader of gac-s18a never lets one through); a file that cannot be read, or is over
// 1 MB, or a judge that throws, gives every entry the result `not-run`. Never throws.
function judgeAddedChecks(stage, absPath, rules) {
  if (!rules || rules.state !== 'file' || !Array.isArray(rules.addedChecks)) return { checks: [], skipped: 0 };
  const entries = [];
  let skipped = 0;
  rules.addedChecks.forEach((e) => {
    if (!e || e.stage !== stage) return;
    try { buildOrgCheckId(e.name); entries.push(e); } catch (_) { skipped += 1; }
  });
  if (!entries.length) return { checks: [], skipped };
  const notRun = (detail) => entries.map((e) => { const id = buildOrgCheckId(e.name); return { id, name: id, result: 'not-run', mode: e.mode, detail }; });
  let text = null;
  let why = null;
  try {
    if (fs.statSync(absPath).size > MAX_ARTEFACT_BYTES) why = NOT_JUDGED_OVER;
    else text = fs.readFileSync(absPath, 'utf8');
  } catch (_) { why = NOT_JUDGED_READ; }
  if (text === null) return { checks: notRun(why), skipped };
  try { return { checks: evaluateAddedChecks(text, stage, entries), skipped }; } catch (_) { return { checks: notRun(NOT_JUDGED_FAULT), skipped }; }
}
const orgName = (check) => String(check.id).slice(ORG_CHECK_PREFIX.length);
const orgMode = (check) => (check.mode === 'block' ? 'block' : 'warn');
const orgMessage = (check) => (typeof check.detail === 'string' && check.detail !== '' ? check.detail : '');
const orgFailLine = (name, message) => "Your organisation's check " + String(name).slice(0, 80) + ' did not pass: ' + String(message || '').slice(0, 500);

// ── Running a stage's checks and recording them ──────────────────────────────

const RULES_REQUIRED_MESSAGE = 'runAndRecord needs rules for a checked stage: pass the resolved rules object from resolveTenantRules.';

// Runs the stage's checks with the given validator, reads the stage's mode, and saves each result. Returns
// { ran: false } when there is nothing to run or record: not a checked stage, no store wired, or a validator that
// reports no per-check results. Never throws for a failed save: that is reported in the result. It does reject (before anything else
// is done) when a checked stage is given no rules object: a caller fault, never a state of the world (gac-s21).
async function runAndRecord(args) {
  const gate = STAGE_GATES[args.stage];
  if (!gate) return { ran: false };
  // gac-s21: a checked stage must be given the resolved rules object (any object; the resolver owns its shape), so a row can never carry empty rule file columns. Placed before the test-mode skip so the one environment that tolerates an unwired store cannot hide a missing argument. Fixed text: nothing from the call is put in it.
  if (!args.rules || typeof args.rules !== 'object' || Array.isArray(args.rules)) throw new Error(RULES_REQUIRED_MESSAGE);
  // Only the test server (NODE_ENV=test) may run without the store. Anywhere else an unwired store is a fault: the
  // checks still run and the person is told the result was not recorded (the save below throws "Adapter not wired").
  if (!isWired() && process.env.NODE_ENV === 'test') return { ran: false };
  let validation;
  try {
    // gac-s10c1a: the organisation's settings travel in the fifth parameter, only for the threshold gates (never in `context`).
    validation = args.validate(args.absPath, gate, args.repoRoot, undefined, settingsForGate(gate, args.rules));
  } catch (err) {
    // The definition of ready refusal path reports a validator that throws itself; nothing more is added here.
    if (args.stage === 'definition-of-ready') return { ran: false };
    return { ran: true, validatorError: true, recorded: false, failed: [], mode: null };
  }
  if (!validation || !Array.isArray(validation.checks)) return { ran: false };
  // gac-s10c2: the mode acted on is the effective mode already worked out in rules.settings.modes (the stricter of the platform's
  // and the organisation's, never weaker than the platform's). The modes file is read here only when there are no settings; the
  // problem sentence then comes from the resolver's own modes-unreadable notice.
  const effective = effectiveModeFor(args.stage, args.rules);
  const mode = effective.mode;
  const failed = validation.checks.filter((c) => c.result === 'fail');
  const outcome = { ran: true, validation, mode, modeProblem: effective.problem, failed, recorded: false };
  for (let i = 0; i < failed.length && !outcome.orgSentence; i++) outcome.orgSentence = thresholdSentence(failed[i].detail, args.rules);
  // gac-s18c: the organisation's added checks are judged after the platform validator, only ever adding rows and failures. A `not-run`
  // check never fails and never blocks; a `block` failure is listed in `orgBlocking` and the confirm path refuses on it.
  const added = judgeAddedChecks(args.stage, args.absPath, args.rules);
  outcome.orgFailed = added.checks.filter((c) => c.result === 'fail').map((c) => ({ name: orgName(c), mode: orgMode(c), message: orgMessage(c) }));
  outcome.orgNotJudged = added.checks.filter((c) => c.result === 'not-run').map((c) => ({ name: orgName(c), mode: orgMode(c), detail: c.detail || '' }));
  outcome.orgBlocking = outcome.orgFailed.filter((c) => c.mode === 'block');
  outcome.orgSkipped = added.skipped;
  const orgRows = added.checks.map((c) => ({ name: c.id, result: c.result, ownMode: orgMode(c) }));
  try {
    await saveResults(buildRows({
      checks: validation.checks.concat(orgRows), mode, tenantId: args.tenantId, featureSlug: args.featureSlug, storyId: args.storyId,
      stage: args.stage, actor: args.actor, productId: args.productId, rules: args.rules,
    }));
    outcome.recorded = true;
  } catch (err) {
    outcome.saveError = err && err.message;
    console.error('[gac-s4] saving check results failed (' + (isWired() ? 'store error' : 'gateCheckResultsStore not wired') + '):', outcome.saveError);
  }
  return outcome;
}

// ── What the person is told ──────────────────────────────────────────────────

// True when the person must be told something before they continue.
function needsNotice(outcome) {
  return !!(outcome && outcome.ran && (outcome.failed.length > 0 || !outcome.recorded || (outcome.orgFailed || []).length > 0 || (outcome.orgNotJudged || []).length > 0));
}

// The page body: a warning or a recording problem, announced by role and by its words, then a way to continue.
// Nothing here says a check passed. `next` is the address the confirm would have redirected to.
// Only a path on this site is ever linked: anything else becomes the journey list.
function safeNext(next) {
  return typeof next === 'string' && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : '/journey';
}

function renderGateNotice(outcome, next, journeyId) {
  const parts = ['<div class="sw-page-content">', '<h1>Stage confirmed</h1>'];
  if (outcome.validatorError) {
    parts.push('<div role="alert"><p><strong>Not recorded:</strong> the rule checks for this stage could not be run, so no result was recorded.</p></div>');
  } else {
    if (outcome.failed.length) {
      const items = outcome.failed.map((c) => '<li>' + escHtml(c.name) + (c.detail ? ': ' + escHtml(c.detail) : '') + '</li>').join('');
      parts.push('<div role="alert"><p><strong>Warning:</strong> ' + outcome.failed.length + (outcome.failed.length === 1 ? ' rule check' : ' rule checks') +
        ' did not succeed. This stage only warns, so you can continue.</p><ul>' + items + '</ul>' +
        (outcome.orgSentence ? '<p>' + escHtml(outcome.orgSentence) + '</p>' : '') + '</div>');
    }
    // gac-s18c: the organisation's own checks, each on its own line apart from the platform's (text, not colour alone).
    const orgLines = (outcome.orgFailed || []).map((c) => '<li>' + "Your organisation's check " + escHtml(String(c.name).slice(0, 80)) + ' did not pass: ' + escHtml(String(c.message || '').slice(0, 500)) + '</li>')
      .concat((outcome.orgNotJudged || []).map((c) => '<li>' + "Your organisation's check " + escHtml(String(c.name).slice(0, 80)) + ' was not judged' + (c.detail ? ': ' + escHtml(String(c.detail).slice(0, 500)) : '') + '</li>'));
    if (orgLines.length) parts.push('<div role="alert"><p><strong>Added by your organisation:</strong></p><ul>' + orgLines.join('') + '</ul></div>');
    if (!outcome.recorded) {
      parts.push('<div role="alert"><p><strong>Not recorded:</strong> the results of the rule checks for this stage could not be saved. Tell your platform team if this keeps happening.</p></div>');
    } else {
      parts.push('<p>The result of each rule check was recorded.</p>');
    }
  }
  parts.push('<p><a class="sw-btn sw-btn--primary" href="' + escHtml(safeNext(next)) + '">Continue</a></p>');
  // gac-s5b: the same link as in the navigator bars of the stage screens (none when the page has no journey id).
  const status = require('./work-status').statusLink(journeyId);
  if (status) parts.push('<p>' + status + '</p>');
  parts.push('</div>');
  return parts.join('');
}

// Post-redirect-get. The confirm step is a POST, so a notice must not be its answer: refreshing it would send the
// confirm again and save a second set of rows. Instead the notice is kept in the person's session and the redirect is
// pointed at a small GET page (noticePath) that shows it. The redirect the confirm would have sent is kept in the
// session too and is linked from that page as Continue; nothing the person or an artefact supplies becomes a target.
//
// Limit: the session is the in-memory session (it is copied to Redis only when that is configured, and not by this
// code), so after a restart, or on another instance, the notice is gone and the redirect page just redirects. The result
// itself is already saved (or the failure already logged); only the telling is lost. The notice is stamped with the time
// and not shown after NOTICE_MINUTES, so an old tab, back button or bookmark cannot show a stale notice.
//
// Only a browser page request (Accept contains text/html, as a form post from a browser sends) is sent to the notice page.
// Any other caller (an API client, a test request, curl, a script that sends no Accept or */*) gets the redirect it
// always got, unchanged, because such callers read the Location to find the next skill. Its results are still saved, and
// the 303 carries one extra header, X-Gate-Check-Notice: warning or not-recorded, so a script can see there is
// something to look at. No notice is stored in the session for it.
//
// The board's Advance relay (routes/products.js) calls the confirm handler itself and shows the result on the board
// page, not through this page: it sets req.gateNoticeInline, and the notice is then handed back on
// req.gateConfirmResult with the redirect left exactly as it was.
const NOTICE_MINUTES = 5;
const noticePath = (journeyId) => '/journey/' + encodeURIComponent(journeyId) + '/gate-notice';

// What a person is told, as plain data: a warning (failed checks, results saved) or "not-recorded".
function noticeData(outcome) {
  return {
    kind: outcome.recorded ? 'warning' : 'not-recorded',
    validatorError: !!outcome.validatorError,
    recorded: !!outcome.recorded,
    failed: (outcome.failed || []).map((c) => ({ name: String(c.name).slice(0, 80), detail: c.detail ? String(c.detail).slice(0, 500) : '' })),
    orgFailed: (outcome.orgFailed || []).map((c) => ({ name: String(c.name).slice(0, 80), message: String(c.message || '').slice(0, 500) })),
    orgNotJudged: (outcome.orgNotJudged || []).map((c) => ({ name: String(c.name).slice(0, 80), detail: String(c.detail || '').slice(0, 500) })),
  };
}

function holdRedirectForNotice(res, session, journeyId, outcome, req) {
  const writeHead = res.writeHead.bind(res);
  res.writeHead = function (status, headers) {
    if (status === 303 && headers && headers.Location) {
      if (req && Object.prototype.hasOwnProperty.call(req, 'gateNoticeInline') && req.gateNoticeInline === true) {
        req.gateConfirmResult = { notice: noticeData(outcome) };
        return writeHead(status, headers);
      }
      const accept = String((req && req.headers && req.headers.accept) || '');
      if (!/text\/html/i.test(accept)) {
        return writeHead(303, Object.assign({}, headers, { 'X-Gate-Check-Notice': noticeData(outcome).kind }));
      }
      session.gateNotice = Object.assign(noticeData(outcome), { orgSentence: outcome.orgSentence || '', journeyId, next: headers.Location, at: Date.now() });
      return writeHead(303, Object.assign({}, headers, { Location: noticePath(journeyId) }));
    }
    return writeHead(status, headers);
  };
}

// gac-s18c: true when a block-mode added check failed and the move on must be refused. At the definition of ready, when the platform's own
// checks also failed, the platform's refusal (later in the handler, unchanged) is the one sent.
function orgRefuses(outcome, stage) {
  if (!outcome || !outcome.ran || !Array.isArray(outcome.orgBlocking) || outcome.orgBlocking.length === 0) return false;
  return !(stage === 'definition-of-ready' && outcome.failed.length > 0);
}

// The refusal for a blocking added check: 422, the existing error and sentence, the name and message, and source `organisation-check`.
// A page request gets the page style of the definition of ready refusal; `renderPage` is the caller's shell renderer. Nothing is logged.
async function sendOrgRefusal(req, res, outcome, renderPage) {
  const lines = outcome.orgBlocking.map((c) => orgFailLine(c.name, c.message));
  const wantsPage = /text\/html/.test(String((req.headers && req.headers.accept) || ''));
  if (wantsPage) {
    res.writeHead(422, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    res.end(await renderPage({
      title: "Your organisation's check did not pass",
      user: { login: (req.session && req.session.login) || '' },
      bodyContent: '<div class="sw-page-content"><h1>Your organisation\'s check did not pass</h1><p>' + escHtml(REFUSAL_SENTENCE) + '</p><ul>' +
        lines.map((l) => '<li>' + escHtml(l) + '</li>').join('') + '</ul><p><a href="/journey">Back to journeys</a></p></div>',
    }));
    return;
  }
  res.writeHead(422, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    error: 'validation-failed', mode: 'block', source: 'organisation-check',
    detail: REFUSAL_SENTENCE + ' ' + lines.join(' '),
    checks: outcome.orgBlocking.map((c) => ({ name: String(c.name).slice(0, 80), message: String(c.message || '').slice(0, 500) })),
  }));
}

// The notice kept for this journey in the session, or null.
function noticeFor(session, journeyId) {
  const n = session && session.gateNotice;
  if (!n || n.journeyId !== journeyId) return null;
  if (!(Date.now() - n.at < NOTICE_MINUTES * 60 * 1000)) { delete session.gateNotice; return null; }
  return n;
}

module.exports = {
  STAGE_GATES, THRESHOLD_GATES, settingsForGate, thresholdSentence, readCheckModes, setModesPath, ruleVersion, ruleVersionOf,
  setStore, isWired, migrateGateCheckResultsSchema, wireGateCheckResults,
  buildRows, saveResults, readResults, latestRuleFileHash, listFeatureSummaries, readResultsPage, runAndRecord,
  needsNotice, renderGateNotice, holdRedirectForNotice, noticeData, noticeFor, noticePath, safeNext, orgRefuses, sendOrgRefusal,
};
