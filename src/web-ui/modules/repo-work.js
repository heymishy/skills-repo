'use strict';

// repo-work.js -- gac-s17b: the work recorded in a connected repository's pipeline state file, listed and opened on the status page.
// The state file is the repository's own content and is untrusted: it is read through the shared reader (fetchPipelineState) with a time
// limit and a size check, checked for its shape with bounded depth and counts, and only named fields of it are ever read, by own property
// and expected type. Every text shown is stripped of control characters, cut and escaped. A stage is called passed only from the field
// that is its evidence (ADR-002; the table EVIDENCE below). gateChecks is read with the same rules as rule C30 of
// scripts/check-pipeline-state-integrity.js (copied here: that script is never loaded into the web process; a test keeps the two in step).

const { escHtml } = require('../utils/html-shell');
const { WORK_STATUS_CSS } = require('./work-status');

const TIME_LIMIT_MS = 8000;
const MAX_BYTES = 20000000;
const MAX_LISTED_STORIES = 200;
const TEXT_MAX = 200;
const MAX_FEATURES = 5000;
const MAX_STORIES = 50000;
const MAX_NODES = 5000000;
const MAX_DEPTH = 40;

// The words that name why a state file could not be read.
const FAILURE_WORDS = {
  'not-found': 'not found or not visible to this sign-in',
  'fetch-failed': 'could not be fetched',
  timeout: 'did not answer in 8 seconds',
  'not-a-state-file': 'not a pipeline state file',
  'unknown-schema-version': 'unknown schema version',
  'too-large': 'too large',
  'provider-unsupported': 'this product is not on GitHub, which is the only provider read',
  'lookup-failed': 'the product could not be looked up',
};
const UNTESTED_SENTENCE = 'Private repositories, and repositories behind an organisation approval or single sign-on restriction, have not been tested against a real organisation.';

// ── Text ────────────────────────────────────────────────────────────────────
const STRIP = new RegExp('[\\u0000-\\u001F\\u007F-\\u009F\\u200B-\\u200F\\u2028-\\u202E\\u2060-\\u2069\\uFEFF]', 'g');
// Text from the file: a value that is not text counts as missing (''); control characters are removed, then the text is cut.
function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  const limit = max || TEXT_MAX;
  return Array.from(value.slice(0, limit * 4).replace(STRIP, '')).slice(0, limit).join('');
}

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const FORBIDDEN_KEYS = ['__proto__', 'constructor', 'prototype'];
// One named field of an object, by own property only (never from the prototype chain, never a forbidden key).
function field(o, key) {
  if (!isPlain(o) || FORBIDDEN_KEYS.indexOf(key) !== -1 || !has(o, key)) return undefined;
  return o[key];
}
const textField = (o, key) => {
  const v = field(o, key);
  return typeof v === 'string' ? v : '';
};
const listField = (o, key) => {
  const v = field(o, key);
  return Array.isArray(v) ? v : [];
};

// ── The shape of a state file ───────────────────────────────────────────────
// Walks the parsed value without recursion: depth and the number of values are bounded.
function withinBounds(value) {
  // Only containers are held on the stack, and the values of a container are counted before any is visited, so a huge array of numbers is
  // refused after counting and allocates nothing (an earlier form held a pair per value: about 1 GB for a 20 MB file of zeros).
  const stack = [value];
  const depths = [1];
  let nodes = 1;
  while (stack.length) {
    const v = stack.pop();
    const depth = depths.pop();
    if (depth > MAX_DEPTH) return false;
    const keys = Array.isArray(v) ? null : Object.keys(v);
    const count = keys ? keys.length : v.length;
    nodes += count;
    if (nodes > MAX_NODES) return false;
    for (let i = 0; i < count; i++) {
      const child = keys ? v[keys[i]] : v[i];
      if (child !== null && typeof child === 'object') { stack.push(child); depths.push(depth + 1); }
    }
  }
  return true;
}

/** Checks a parsed value: an object with a features array and version "1", within bounds. Returns { ok, state } or { ok: false, class }. */
function checkState(value) {
  if (!isPlain(value) || !Array.isArray(field(value, 'features'))) return { ok: false, class: 'not-a-state-file' };
  if (field(value, 'version') !== '1') return { ok: false, class: 'unknown-schema-version' };
  if (!withinBounds(value)) return { ok: false, class: 'not-a-state-file' };
  const features = field(value, 'features');
  if (features.length > MAX_FEATURES) return { ok: false, class: 'too-large' };
  return { ok: true, state: value };
}

/** Parses the text of a state file and checks it. Never throws. */
function parseStateText(text) {
  let value;
  try {
    value = JSON.parse(String(text));
  } catch (err) {
    return { ok: false, class: 'not-a-state-file' };
  }
  return checkState(value);
}

// ── Reading ─────────────────────────────────────────────────────────────────
class ReadError extends Error {
  constructor(cls) { super('state file ' + cls); this.code = cls; }
}

// The wired fetch adapters, each wrapped so that a reported size over the limit is refused before the shared reader decodes the content.
// The blob answer is also parsed once here (the fallback path only), so a file that is not JSON raises an error of ours that carries no
// file text: the shared reader would otherwise log the message of its own parse error, which quotes the start of the file.
function limitedAdapters(adapterModule) {
  const guard = (raw) => {
    if (raw && typeof raw === 'object' && typeof raw.size === 'number' && raw.size > MAX_BYTES) throw new ReadError('too-large');
    return raw;
  };
  return {
    getPipelineStateFetchAdapter: () => async (owner, repo, token) => guard(await adapterModule.getPipelineStateFetchAdapter()(owner, repo, token)),
    getPipelineStateBlobFetchAdapter: () => async (owner, repo, sha, token) => {
      const raw = guard(await adapterModule.getPipelineStateBlobFetchAdapter()(owner, repo, sha, token));
      try {
        JSON.parse(Buffer.from(raw.content, 'base64').toString('utf8'));
      } catch (err) {
        throw new ReadError('not-a-state-file');
      }
      return raw;
    },
  };
}

function classOfError(err) {
  if (err && (err.code === 'too-large' || err.code === 'not-a-state-file')) return err.code;
  const message = err && typeof err.message === 'string' ? err.message : '';
  if (/HTTP 404\b/.test(message)) return 'not-found';
  if (err instanceof SyntaxError) return 'not-a-state-file';
  return 'fetch-failed';
}

const LOST_RACE = Symbol('lost-race');

/**
 * Reads a connected repository's state file with the signed-in person's own token, through the shared reader (fetchPipelineState) with the
 * wired adapters. Never rejects. Resolves { ok: true, state } or { ok: false, class }. The read is raced against a time limit (default 8
 * seconds); an answer that arrives later is ignored.
 * @param {{owner: string, repo: string, token: string, productId: string, fetchState?: Function, adapters?: object, setTimer?: Function, clearTimer?: Function, timeoutMs?: number}} opts
 */
async function readRepoState(opts) {
  const fetchState = opts.fetchState || require('./product-rollup').fetchPipelineState;
  const adapters = limitedAdapters(opts.adapters || require('../adapters/pipeline-state-fetch-adapter'));
  const setTimer = typeof opts.setTimer === 'function' ? opts.setTimer : setTimeout;
  const clearTimer = typeof opts.clearTimer === 'function' ? opts.clearTimer : clearTimeout;
  const limit = Number.isFinite(opts.timeoutMs) && opts.timeoutMs > 0 ? opts.timeoutMs : TIME_LIMIT_MS;
  if (typeof opts.token !== 'string' || opts.token === '') return { ok: false, class: 'fetch-failed' };
  const read = (async () => {
    try {
      const value = await fetchState(adapters, { productId: opts.productId, repoOwner: opts.owner, repoName: opts.repo, accessToken: opts.token });
      return checkState(value);
    } catch (err) {
      return { ok: false, class: classOfError(err) };
    }
  })();
  let handle;
  const lost = new Promise((resolve) => { handle = setTimer(() => resolve(LOST_RACE), limit); });
  try {
    const out = await Promise.race([read, lost]);
    return out === LOST_RACE ? { ok: false, class: 'timeout' } : out;
  } finally {
    clearTimer(handle);
  }
}

// ── gateChecks: the rules of rule C30 of the integrity script ──────────────
const GC = {
  maxEntries: 8, maxName: 64, maxVersion: 64, maxActor: 100, maxHash: 128, maxChecks: 50, maxCheckName: 100,
  reserved: ['__proto__', 'constructor', 'prototype'], results: ['pass', 'fail', 'not-run'],
  entryKeys: ['ranAt', 'ruleVersion', 'actor', 'ruleFile', 'checks'], requiredKeys: ['ranAt', 'ruleVersion', 'actor', 'checks'],
};
const gcText = (v, min, max) => typeof v === 'string' && v.length >= min && v.length <= max;
function gcRealDateTime(v) {
  if (typeof v !== 'string') return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|[+-](\d{2}):(\d{2}))$/.exec(v);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  if (day > [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]) return false;
  if (Number(m[4]) > 23 || Number(m[5]) > 59 || Number(m[6]) > 59) return false;
  if (m[7] !== undefined && (Number(m[7]) > 23 || Number(m[8]) > 59)) return false;
  return true;
}
function gcEntryValid(name, e) {
  if (name.length < 1 || name.length > GC.maxName || GC.reserved.indexOf(name) !== -1) return false;
  if (!isPlain(e)) return false;
  const keys = Object.keys(e);
  if (keys.some((k) => GC.entryKeys.indexOf(k) === -1) || GC.requiredKeys.some((k) => !has(e, k))) return false;
  if (!gcRealDateTime(e.ranAt) || !gcText(e.ruleVersion, 1, GC.maxVersion) || !gcText(e.actor, 0, GC.maxActor)) return false;
  if (has(e, 'ruleFile')) {
    const rf = e.ruleFile;
    if (!isPlain(rf) || Object.keys(rf).length !== 2 || !has(rf, 'source') || !has(rf, 'hash')) return false;
    if (rf.source !== 'working-copy' || !gcText(rf.hash, 1, GC.maxHash)) return false;
  }
  if (!Array.isArray(e.checks) || e.checks.length > GC.maxChecks) return false;
  for (let i = 0; i < e.checks.length; i++) {
    const c = e.checks[i];
    if (!isPlain(c) || Object.keys(c).length !== 2 || !has(c, 'name') || !has(c, 'result')) return false;
    if (!gcText(c.name, 1, GC.maxCheckName) || GC.results.indexOf(c.result) === -1) return false;
  }
  return true;
}
/** True when a story's gateChecks value passes every rule of rule C30. A record with any bad entry is not trusted at all. */
function validGateChecks(rec) {
  if (!isPlain(rec)) return false;
  const names = Object.keys(rec);
  if (names.length > GC.maxEntries) return false;
  return names.every((name) => gcEntryValid(name, rec[name]));
}

// ── Listing ─────────────────────────────────────────────────────────────────
const storyIdOf = (story) => {
  const id = textField(story, 'id');
  return id !== '' ? id : textField(story, 'slug');
};

// The stories of one feature: its own list, then the stories of its epics; a text reference in an epic (the older style) is the story of
// the same id already listed, and no story is listed twice. A Map holds them, so no story id can touch a prototype.
function storiesOf(feature) {
  const byId = new Map();
  const add = (story) => {
    if (!isPlain(story)) return;
    const id = storyIdOf(story);
    if (id !== '' && !byId.has(id)) byId.set(id, story);
  };
  listField(feature, 'stories').forEach(add);
  listField(feature, 'epics').forEach((epic) => listField(epic, 'stories').forEach((s) => { if (typeof s !== 'string') add(s); }));
  return Array.from(byId.values());
}

const featureSlugOf = (feature) => textField(feature, 'slug');

/** Everything the list page shows, from a checked state. At most `max` stories are listed; `more` counts the rest. */
function listWork(state, max) {
  const cap = Number.isFinite(max) ? max : MAX_LISTED_STORIES;
  let listed = 0;
  let total = 0;
  const features = listField(state, 'features').filter(isPlain).map((feature) => {
    const stories = storiesOf(feature);
    total += stories.length;
    const shown = [];
    stories.forEach((story) => {
      if (listed >= cap) return;
      listed += 1;
      shown.push({ id: storyIdOf(story), name: cleanText(textField(story, 'name')), stage: cleanText(textField(story, 'stage')) });
    });
    return {
      slug: featureSlugOf(feature), name: cleanText(textField(feature, 'name')), track: cleanText(textField(feature, 'track')),
      stage: cleanText(textField(feature, 'stage')), stories: shown,
    };
  });
  return { features, total, listed, more: Math.max(0, total - listed), tooMany: total > MAX_STORIES };
}

/** The feature and story named by an exact comparison of their ids with the file's own, or null. */
function findStory(state, featureSlug, storyId) {
  if (typeof featureSlug !== 'string' || typeof storyId !== 'string' || featureSlug === '' || storyId === '') return null;
  const features = listField(state, 'features').filter(isPlain);
  for (let i = 0; i < features.length; i++) {
    if (featureSlugOf(features[i]) !== featureSlug) continue;
    const story = storiesOf(features[i]).find((s) => storyIdOf(s) === storyId);
    if (story) return { feature: features[i], story };
  }
  return null;
}

// ── The stages of one story ─────────────────────────────────────────────────
// Evidence for each stage (the table of the story): the field and the values that count. Nothing else makes a stage passed.
const inList = (v, list) => typeof v === 'string' && list.indexOf(v) !== -1;
const EVIDENCE = {
  discovery: (f) => inList(field(f, 'discoveryStatus'), ['approved', 'complete']),
  'benefit-metric': (f) => field(f, 'benefitMetricStatus') === 'active',
  definition: (f) => Number.isInteger(field(f, 'storyCount')) && field(f, 'storyCount') >= 1,
  review: (f, s) => field(s, 'reviewStatus') === 'passed',
  'test-plan': (f, s) => inList(field(field(s, 'testPlan'), 'status'), ['written', 'all-passing']),
  'definition-of-ready': (f, s) => field(s, 'dorStatus') === 'signed-off',
  verify: (f, s) => field(s, 'verifyStatus') === 'passed',
  'branch-complete': (f, s) => inList(field(s, 'prStatus'), ['draft', 'open', 'merged']),
  'definition-of-done': (f, s) => field(s, 'dodStatus') === 'complete',
};
// The gate names whose recorded checks belong to a stage (the names gate-advance takes).
const STAGE_GATES = {
  discovery: ['discovery-approved'],
  'benefit-metric': ['benefit-metric-active'],
  definition: ['definition-complete'],
  'test-plan': ['test-plan-complete'],
  'definition-of-ready': ['dor-signed-off', 'definition-of-ready'],
  'branch-complete': ['branch-complete'],
  'definition-of-done': ['definition-of-done'],
};

const RESULT_WORDS = { pass: 'pass', fail: 'fail', 'not-run': 'not run' };
function timeText(raw) {
  const t = new Date(raw);
  return Number.isNaN(t.getTime()) ? cleanText(raw, 40) : t.toISOString();
}

// The checks of the newest entry among the gate names of a stage, or null when the record holds none.
function entryFor(record, stageKey) {
  const found = (STAGE_GATES[stageKey] || []).filter((g) => has(record, g)).map((g) => record[g]);
  if (!found.length) return null;
  found.sort((a, b) => new Date(b.ranAt).getTime() - new Date(a.ranAt).getTime());
  const e = found[0];
  return {
    time: timeText(e.ranAt), actor: cleanText(e.actor, 100), ruleVersion: cleanText(e.ruleVersion, 64),
    ruleFile: e.ruleFile ? cleanText(e.ruleFile.source, 40) + ', hash ' + cleanText(e.ruleFile.hash, 128) : 'not recorded',
    checks: e.checks.map((c) => ({ name: cleanText(c.name, 100), result: RESULT_WORDS[c.result] || '', failed: c.result === 'fail' })),
  };
}

/**
 * The stages of one story, each with its state phrase decided only by the evidence table. `stageDefs` is the picture's list of { key, name }.
 * The stage named by the story's own `stage` field is marked `current`; that is a pointer and never evidence of passing.
 * A story whose gateChecks record fails any rule of rule C30 shows its stages with evidence as `Results could not be read`.
 */
function storyStages(feature, story, stageDefs) {
  const short = textField(feature, 'track') === 'short';
  const pointer = textField(story, 'stage');
  let record = null;
  let unreadable = false;
  if (has(story, 'gateChecks')) {
    if (validGateChecks(story.gateChecks)) record = story.gateChecks;
    else unreadable = true;
  }
  return stageDefs.map((def) => {
    const stage = { key: def.key, name: def.name, state: '', current: pointer !== '' && pointer === def.key, checks: null };
    if (def.key === 'review' && short) { stage.state = 'Not applicable (short track)'; return stage; }
    const test = has(EVIDENCE, def.key) ? EVIDENCE[def.key] : null;
    if (!test) { stage.state = 'No code check at this stage'; return stage; }
    if (!test(feature, story)) { stage.state = 'Not recorded as passed'; return stage; }
    if (unreadable) { stage.state = 'Results could not be read'; return stage; }
    const entry = record ? entryFor(record, def.key) : null;
    if (!entry) { stage.state = 'Passed, checks not recorded'; return stage; }
    stage.checks = entry;
    stage.state = entry.checks.some((c) => c.failed) ? 'Passed with failed checks (warns only)' : 'Passed';
    return stage;
  });
}

// ── Pages ───────────────────────────────────────────────────────────────────
const REPO_WORK_CSS = WORK_STATUS_CSS + '\n.ws .rw-features{list-style:none;margin:16px 0;padding:0}.ws .rw-features>li{border-bottom:1px solid var(--line);padding:12px 0}' +
  '\n.ws .rw-stories{margin:4px 0;padding-left:24px}';

const failureBlock = (cls) => '<div class="ws-notice" role="alert"><p>The state file could not be read: ' + escHtml(FAILURE_WORDS[cls] || FAILURE_WORDS['fetch-failed']) + '.</p></div>';
const untestedNote = () => '<p>' + escHtml(UNTESTED_SENTENCE) + '</p>';
const listAddress = (productId) => '/gates/repo-work?product=' + encodeURIComponent(productId);
const statusAddress = (productId, featureSlug, storyId) =>
  '/gates/repo-work/status?product=' + encodeURIComponent(productId) + '&feature=' + encodeURIComponent(featureSlug) + '&story=' + encodeURIComponent(storyId);

/** The page when no product of the organisation has a connected repository. */
function renderNoRepository() {
  return '<style>' + REPO_WORK_CSS + '</style><div class="ws"><h1>Work in the connected repository</h1>' +
    '<div class="ws-notice" role="status"><p>No product of your organisation has a connected repository, so there is no work to list.</p></div></div>';
}

/** The page when the state file could not be read: one alert naming the reason, and no stage. */
function renderUnreadable(args) {
  return '<style>' + REPO_WORK_CSS + '</style><div class="ws"><h1>Work in the connected repository</h1>' +
    '<p>Product: ' + escHtml(cleanText(args.productName)) + '. <a href="/gates">Back to the gates view</a></p>' + failureBlock(args.class) + untestedNote() + '</div>';
}

/** The list of features and stories. `args`: { productId, productName, model } with model from listWork. */
function renderList(args) {
  const model = args.model;
  const items = model.features.map((f) => {
    const links = f.stories.map((s) => '<li>' + (f.slug !== '' && s.id !== ''
      ? '<a href="' + escHtml(statusAddress(args.productId, f.slug, s.id)) + '">' + escHtml(s.name || s.id) + '</a>' : escHtml(s.name || s.id)) +
      ' <span class="ws-meta">Stage: ' + escHtml(s.stage || 'not recorded') + '</span></li>').join('');
    return '<li data-rw-feature><h2>' + escHtml(f.name || '(name not recorded)') + '</h2>' +
      '<p>Track: ' + escHtml(f.track || 'not recorded') + '. Stage: ' + escHtml(f.stage || 'not recorded') + '.</p>' +
      (links ? '<ul class="rw-stories">' + links + '</ul>' : '') + '</li>';
  }).join('');
  return '<style>' + REPO_WORK_CSS + '</style><div class="ws"><h1>Work in the connected repository</h1>' +
    '<p>Product: ' + escHtml(cleanText(args.productName)) + '. Read from the pipeline state file of the connected repository, with your own sign-in. <a href="/gates">Back to the gates view</a></p>' +
    untestedNote() +
    '<ul class="rw-features">' + items + '</ul>' +
    (model.more > 0 ? '<p data-rw-more>' + escHtml(String(model.more) + ' more ' + (model.more === 1 ? 'story is' : 'stories are') + ' in the file and not listed here.') + '</p>' : '') +
    '</div>';
}

function renderStage(s) {
  const checks = s.checks
    ? '<ul class="ws-checks">' + s.checks.checks.map((c) => '<li data-ws-check><span class="ws-name" data-ws-check-name>' + escHtml(c.name) + '</span> ' +
      '<span class="ws-meta">' + escHtml(': ' + c.result) + '</span></li>').join('') + '</ul>' +
      '<p class="ws-meta" data-ws-run>' + escHtml('Recorded ' + s.checks.time + ' by ' + s.checks.actor + '. Rule version ' + s.checks.ruleVersion + '. Rule file: ' + s.checks.ruleFile + '.') + '</p>'
    : '';
  return '<li data-stage="' + escHtml(s.key) + '"><h2>' + escHtml(s.name) + '</h2><p class="ws-state" data-ws-state>' + escHtml(s.state) + '</p>' +
    (s.current ? '<p class="ws-meta" data-ws-current>Current</p>' : '') + checks + '</li>';
}

/**
 * The status page of one story. `args`: { productId, productName, feature, story, stages, beforeList } where feature and story are the
 * file's own objects and stages come from storyStages.
 */
function renderStatus(args) {
  const name = cleanText(textField(args.story, 'name')) || cleanText(storyIdOf(args.story));
  return '<style>' + REPO_WORK_CSS + '</style><div class="ws"><h1>Work status: ' + escHtml(name) + '</h1>' +
    '<p>Feature: ' + escHtml(cleanText(textField(args.feature, 'name')) || cleanText(featureSlugOf(args.feature))) +
    '. Each state is read from the fields the repository records. <a href="' + escHtml(listAddress(args.productId)) + '">Back to the list of work</a></p>' +
    untestedNote() + (args.beforeList || '') + '<ol class="ws-stages">' + args.stages.map(renderStage).join('') + '</ol></div>';
}

module.exports = {
  TIME_LIMIT_MS, MAX_BYTES, MAX_LISTED_STORIES, TEXT_MAX, FAILURE_WORDS, UNTESTED_SENTENCE, REPO_WORK_CSS,
  cleanText, checkState, parseStateText, readRepoState, limitedAdapters, validGateChecks,
  listWork, findStory, storyStages, listAddress, statusAddress,
  renderNoRepository, renderUnreadable, renderList, renderStatus,
};
