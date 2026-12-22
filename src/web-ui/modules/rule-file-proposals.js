'use strict';

// gac-s11b: the shaping of what GitHub says about the pull requests that change an organisation's rule file, the approver rule, and the
// per person cache of one read. Pure shaping apart from the cache; nothing here reads GitHub itself (the adapter does, behind its injectable
// transport: ADR-012) and nothing is logged. The platform decides nothing about approval: it shows who GitHub records as approving, and the
// organisation's own repository settings enforce.
//
// The cache is keyed by tenant, product and the signed-in login, not by organisation: a list cached for the organisation would show a
// private repository's titles to a person whose access to it has ended. Entries live 5 minutes on an injectable clock. Only a completed
// read is stored; a failed read neither stores nor replaces an entry. The key never holds a token and no value holds one.

const RULES_FILE_PATH = 'governance/tenant-rules.json';
const ENTRY_TTL_MS = 5 * 60 * 1000;
const READ_DEADLINE_MS = 1500;
const HANG_GUARD_MS = 1700;
const MAX_ENTRIES = 200; // a hard cap: each entry can hold up to 11 file texts, so memory must not grow without bound within the 5 minute life
const CLASSES = ['no-access', 'repository-not-visible', 'timeout', 'fetch-failed'];

let _clock = () => Date.now();
let _limitMs = null;
function setClock(fn) { _clock = typeof fn === 'function' ? fn : () => Date.now(); }
function setLimitMs(n) { _limitMs = Number.isFinite(n) && n > 0 ? n : null; }
function now() { return _clock(); }

let entries = new Map(); // key -> { result, storedAt }
function resetProposalCache() { entries = new Map(); }
function _cacheDumpForTest() { return { keys: Array.from(entries.keys()), values: Array.from(entries.values()) }; }

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const loginOf = (node) => (isObject(node) && isObject(node.author) && typeof node.author.login === 'string' && node.author.login ? node.author.login : null);
const unreadable = (cls) => ({ outcome: 'unreadable', class: cls });

/**
 * Who approved and who asked for changes, as GitHub records it. Only reviews whose state is APPROVED, CHANGES_REQUESTED or DISMISSED count;
 * for each reviewer the newest submittedAt decides (a later position in the list decides a tie). COMMENTED and PENDING change nothing.
 * @param {Array<{state: string, submittedAt: (string|null), author: ({login: string}|null)}>} reviews  reviews.nodes of the answer
 * @returns {{approvedBy: string[], changesRequestedBy: string[]}} both sorted by login
 */
function classifyReviews(reviews) {
  const newest = new Map();
  (Array.isArray(reviews) ? reviews : []).forEach((r) => {
    const login = loginOf(r);
    if (!login || !isObject(r)) return;
    if (r.state !== 'APPROVED' && r.state !== 'CHANGES_REQUESTED' && r.state !== 'DISMISSED') return;
    const at = typeof r.submittedAt === 'string' ? Date.parse(r.submittedAt) : NaN;
    if (!Number.isFinite(at)) return;
    const seen = newest.get(login);
    if (!seen || at >= seen.at) newest.set(login, { at, state: r.state });
  });
  const approvedBy = [];
  const changesRequestedBy = [];
  newest.forEach((v, login) => {
    if (v.state === 'APPROVED') approvedBy.push(login);
    else if (v.state === 'CHANGES_REQUESTED') changesRequestedBy.push(login);
  });
  const byLogin = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  return { approvedBy: approvedBy.sort(byLogin), changesRequestedBy: changesRequestedBy.sort(byLogin) };
}

// The failure class an answer's own errors name, or null when it names none.
function errorClass(body) {
  const errors = Array.isArray(body.errors) ? body.errors : [];
  const types = errors.map((e) => (isObject(e) ? e.type : null));
  if (types.indexOf('FORBIDDEN') !== -1 || types.indexOf('RATE_LIMITED') !== -1 || types.indexOf('INSUFFICIENT_SCOPES') !== -1) return 'no-access';
  if (types.indexOf('NOT_FOUND') !== -1) return 'repository-not-visible';
  return null;
}

function shapeMerged(defaultBranchRef) {
  const none = { kind: 'never' };
  const target = isObject(defaultBranchRef) ? defaultBranchRef.target : null;
  const history = isObject(target) && isObject(target.history) ? target.history : null;
  const nodes = history && Array.isArray(history.nodes) ? history.nodes : [];
  const h = nodes[0];
  if (!isObject(h)) return none;
  const committedDate = typeof h.committedDate === 'string' ? h.committedDate : null;
  const assoc = isObject(h.associatedPullRequests) && Array.isArray(h.associatedPullRequests.nodes) ? h.associatedPullRequests.nodes.filter(isObject) : [];
  if (!assoc.length) return { kind: 'direct', oid: h.oid, committedDate };
  const p = assoc.find((x) => x.merged === true) || assoc[0];
  const c = classifyReviews(isObject(p.reviews) ? p.reviews.nodes : []);
  return {
    kind: 'pr', oid: h.oid, committedDate, number: p.number, title: typeof p.title === 'string' ? p.title : '',
    author: loginOf(p), mergedBy: isObject(p.mergedBy) && typeof p.mergedBy.login === 'string' && p.mergedBy.login ? p.mergedBy.login : null,
    approvedBy: c.approvedBy, changesRequestedBy: c.changesRequestedBy,
  };
}

/**
 * Shapes the first answer (the open pull requests and the newest change to the file on the default branch).
 * @returns {{outcome: 'unreadable', class: string}|{open: object[], uncheckedLarge: number, merged: object}}
 *   open: every pull request among those read whose first 100 changed files include the rule file, with its head commit id in `oid`
 */
function shapeFirstAnswer(body) {
  if (!isObject(body)) return unreadable('fetch-failed');
  const named = errorClass(body);
  if (named) return unreadable(named);
  const data = body.data;
  if (!isObject(data)) return unreadable('fetch-failed');
  if (data.repository === null) return unreadable('repository-not-visible');
  const repository = data.repository;
  if (!isObject(repository) || !isObject(repository.pullRequests) || !Array.isArray(repository.pullRequests.nodes)) return unreadable('fetch-failed');
  const open = [];
  let uncheckedLarge = 0;
  repository.pullRequests.nodes.forEach((n) => {
    if (!isObject(n)) return;
    const files = isObject(n.files) ? n.files : {};
    const paths = Array.isArray(files.nodes) ? files.nodes.map((f) => (isObject(f) ? f.path : null)) : [];
    if (paths.indexOf(RULES_FILE_PATH) === -1) {
      if (typeof files.totalCount === 'number' && files.totalCount > paths.length) uncheckedLarge += 1;
      return;
    }
    const c = classifyReviews(isObject(n.reviews) ? n.reviews.nodes : []);
    open.push({
      number: n.number, title: typeof n.title === 'string' ? n.title : '', author: loginOf(n), draft: n.isDraft === true,
      approvedBy: c.approvedBy, changesRequestedBy: c.changesRequestedBy, oid: n.headRefOid,
    });
  });
  return { open, uncheckedLarge, merged: shapeMerged(repository.defaultBranchRef) };
}

/** The age of a list in words: `read 3 minutes ago`. */
function ageWords(readAt, nowMs) {
  const minutes = Math.floor(Math.max(0, nowMs - readAt) / 60000);
  if (!Number.isFinite(minutes) || minutes < 1) return 'read less than a minute ago';
  return 'read ' + minutes + (minutes === 1 ? ' minute ago' : ' minutes ago');
}

/** The owner's own wording applies only when the merger is the author and nobody approved. */
function mergedByProposer(merged) {
  return !!merged && merged.kind === 'pr' && typeof merged.author === 'string' && merged.author !== '' && merged.author === merged.mergedBy &&
    Array.isArray(merged.approvedBy) && merged.approvedBy.length === 0;
}

// One read, with the adapter's deadline and a hang guard of its own (a transport that never answers must not hold the page).
async function readOnce(c) {
  const adapter = require('../adapters/rule-file-pull-requests');
  const limit = _limitMs !== null ? _limitMs : HANG_GUARD_MS;
  let handle;
  const lost = new Promise((resolve) => { handle = setTimeout(() => resolve(unreadable('timeout')), limit); });
  const read = (async () => {
    try {
      return await adapter.readRuleFilePullRequests({ owner: c.owner, repo: c.repo, token: c.token, deadline: Date.now() + READ_DEADLINE_MS });
    } catch (err) {
      return unreadable(adapter.classifyError(err));
    }
  })();
  try {
    return await Promise.race([read, lost]);
  } finally {
    clearTimeout(handle);
  }
}

const completed = (r) => isObject(r) && r.outcome === 'list' && Array.isArray(r.open) && isObject(r.merged);

// Expired entries go first; then, while the cap is reached, the oldest stored entry is evicted (a Map keeps insertion order).
function makeRoom(key) {
  const t = _clock();
  entries.forEach((e, k) => { if (!(t - e.storedAt < ENTRY_TTL_MS)) entries.delete(k); });
  entries.delete(key);
  while (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value);
}

/**
 * The proposed changes for one product, for one signed-in person. Never rejects.
 * @param {{tenantId: string, productId: string, login: string, owner: string, repo: string, token: string, refresh?: boolean}} ctx
 *   token: the person's own token (req.session.accessToken), used for the call and never placed in a key or a result
 * @returns {Promise<object>} the adapter's list with `fromCache`, or { outcome: 'unreadable', class }
 */
async function getProposals(ctx) {
  const c = ctx || {};
  if (typeof c.token !== 'string' || !c.token) return unreadable('no-access');
  const login = typeof c.login === 'string' && c.login ? c.login : null;
  const key = login ? JSON.stringify([c.tenantId, c.productId, login]) : null;
  if (key && !c.refresh) {
    const e = entries.get(key);
    const age = e ? _clock() - e.storedAt : -1;
    if (e && age >= 0 && age < ENTRY_TTL_MS) return Object.assign({}, e.result, { fromCache: true });
  }
  const got = await readOnce(c);
  if (completed(got)) {
    const result = Object.assign({}, got, { readAt: _clock(), fromCache: false });
    if (key) { makeRoom(key); entries.set(key, { result, storedAt: _clock() }); }
    return result;
  }
  const cls = isObject(got) && got.outcome === 'unreadable' && CLASSES.indexOf(got.class) !== -1 ? got.class : 'fetch-failed';
  return unreadable(cls);
}

module.exports = {
  classifyReviews, shapeFirstAnswer, ageWords, mergedByProposer, getProposals,
  resetProposalCache, MAX_ENTRIES, setClock, setLimitMs, now, _cacheDumpForTest, RULES_FILE_PATH, CLASSES,
};
