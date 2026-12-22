'use strict';

// gac-s11b: reads, from GitHub, the open pull requests that change an organisation's rule file, who approved them, the file at each one's
// head, and the newest change to the file on the default branch. Read only: both requests are queries, nothing is written to GitHub, and the
// path is a constant of this module (never taken from a request). The repository path adapter (artefact-fetcher.js) reads file contents
// only and GitHub's list of pull requests cannot be filtered by path, so this adapter makes two requests to GitHub's GraphQL endpoint
// through one injectable transport, with the signed-in person's own token (ADR-012, ADR-020).
//
// Two injectable operations (CLAUDE.md D37). Unwired, each throws and never returns a safe-looking value. wireRuleFilePullRequests() in
// tenant-rules-wiring.js sets the real implementations, called by server.js outside test mode.
//   readRuleFilePullRequests({ owner, repo, token, deadline })  -> { outcome: 'list', readAt, open, moreOpen, uncheckedLarge, unreadableRows, merged }
//                                                                  | { outcome: 'unreadable', class }
//   postGraphql({ query, variables, token, timeoutMs })         -> the parsed answer body, or throws a GraphqlTransportError
// `deadline` is an absolute time in epoch milliseconds, one for both requests. Nothing in a result or an error message holds the token, a
// query or any text from GitHub, and nothing here is logged.

const shaping = require('../modules/rule-file-proposals');

const RULES_FILE_PATH = 'governance/tenant-rules.json';
const GRAPHQL_URL = 'https://api.github.com/graphql';
const MAX_SHOWN = 10;
const COMMIT_ID = /^[0-9a-f]{40}$/;

// The recorded shape of the answers is in reference/gac-s11b-github-response-shapes.md.
const QUERY_PULL_REQUESTS = 'query($owner:String!,$name:String!){repository(owner:$owner,name:$name){' +
  'defaultBranchRef{name target{... on Commit{oid history(first:1,path:"' + RULES_FILE_PATH + '"){nodes{oid committedDate ' +
  'associatedPullRequests(first:3){nodes{number title merged state author{login} mergedBy{login} reviews(first:100){nodes{state submittedAt author{login}}}}}}}}}}' +
  'pullRequests(first:30,states:[OPEN],orderBy:{field:UPDATED_AT,direction:DESC}){nodes{number title state isDraft headRefOid author{login} ' +
  'files(first:100){totalCount nodes{path}} reviews(first:100){totalCount nodes{state submittedAt author{login}}}}}}}';

function unwiredRead() {
  throw new Error('Adapter not wired: readRuleFilePullRequests. Call setReadRuleFilePullRequests() with a real implementation before use.');
}
function unwiredPost() {
  throw new Error('Adapter not wired: postGraphql. Call setPostGraphql() with a real implementation before use.');
}

let _read = unwiredRead;
let _post = unwiredPost;

function setReadRuleFilePullRequests(fn) { _read = fn || unwiredRead; }
function setPostGraphql(fn) { _post = fn || unwiredPost; }
function isRuleFilePullRequestsWired() { return _read !== unwiredRead; }
function readRuleFilePullRequests(args) { return _read(args); }
function postGraphql(args) { return _post(args); }

const isCommitId = (v) => typeof v === 'string' && COMMIT_ID.test(v);

function transportError(kind, status) {
  const e = new Error('GraphQL request failed');
  e.name = 'GraphqlTransportError';
  e.kind = kind;
  if (status !== undefined) e.status = status;
  return e;
}

// The real transport: one POST, aborted at the time limit. The error never holds the token or the answer.
async function realPostGraphql(args) {
  const a = args || {};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), a.timeoutMs);
  try {
    const res = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + a.token, 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'skills-platform' },
      body: JSON.stringify({ query: a.query, variables: a.variables || {} }),
      signal: controller.signal,
    });
    if (!res.ok) throw transportError('http', res.status);
    return await res.json();
  } catch (err) {
    if (err && err.name === 'GraphqlTransportError') throw err;
    if (controller.signal.aborted || (err && err.name === 'AbortError')) throw transportError('timeout');
    throw transportError('network');
  } finally {
    clearTimeout(timer);
  }
}

// Names every way a request can fail, from the fixed set. Anything that is not a recognised transport error is fetch-failed.
function classify(err) {
  if (err && typeof err === 'object' && err.name === 'GraphqlTransportError') {
    if (err.kind === 'timeout') return 'timeout';
    if (err.kind === 'http' && (err.status === 401 || err.status === 403)) return 'no-access';
  }
  return 'fetch-failed';
}
const unreadable = (cls) => ({ outcome: 'unreadable', class: cls });

// One request inside the one budget. Rejects with a transport error when no time is left.
function request(query, variables, token, deadline) {
  const left = deadline - Date.now();
  if (!(left > 0)) return Promise.reject(transportError('timeout'));
  return Promise.resolve().then(() => postGraphql({ query, variables, token, timeoutMs: left }));
}

function textQuery(aliases) {
  return 'query($owner:String!,$name:String!){repository(owner:$owner,name:$name){' +
    aliases.map((a) => a.alias + ':object(expression:"' + a.oid + ':' + RULES_FILE_PATH + '"){... on Blob{byteSize isTruncated text}}').join(' ') + '}}';
}

// The file at a commit, from one alias of the second answer: a null alias is no file at that commit.
function fileOf(value) {
  if (value === null || value === undefined) return { state: 'absent' };
  if (typeof value !== 'object') return null;
  if (value.isTruncated === true) return { state: 'too-large' };
  if (typeof value.text === 'string') return { state: 'text', text: value.text };
  return { state: 'absent' };
}

async function realReadRuleFilePullRequests(args) {
  const a = args || {};
  let body1;
  try {
    body1 = await request(QUERY_PULL_REQUESTS, { owner: a.owner, name: a.repo }, a.token, a.deadline);
  } catch (err) {
    return unreadable(classify(err));
  }
  const first = shaping.shapeFirstAnswer(body1);
  if (first.outcome === 'unreadable') return first;

  const listed = [];
  let moreOpen = 0;
  let unreadableRows = 0;
  first.open.forEach((entry) => {
    if (!isCommitId(entry.oid)) { unreadableRows += 1; return; }
    if (listed.length < MAX_SHOWN) listed.push(entry); else moreOpen += 1;
  });
  const aliases = listed.map((entry, i) => ({ alias: 'p' + (i + 1), oid: entry.oid }));
  const mergedOid = first.merged.kind === 'never' ? null : first.merged.oid;
  if (mergedOid !== null) {
    if (isCommitId(mergedOid)) aliases.push({ alias: 'm', oid: mergedOid });
  }
  let texts = {};
  if (aliases.length) {
    let body2;
    try {
      body2 = await request(textQuery(aliases), { owner: a.owner, name: a.repo }, a.token, a.deadline);
    } catch (err) {
      return unreadable(classify(err));
    }
    const repository = body2 && typeof body2 === 'object' && body2.data && typeof body2.data === 'object' ? body2.data.repository : undefined;
    if (!repository || typeof repository !== 'object') return unreadable('fetch-failed');
    texts = repository;
  }
  const open = [];
  for (let i = 0; i < listed.length; i += 1) {
    const head = fileOf(texts['p' + (i + 1)]);
    if (head === null) return unreadable('fetch-failed');
    const { oid, ...rest } = listed[i];
    open.push(Object.assign(rest, { head }));
  }
  const merged = Object.assign({}, first.merged);
  delete merged.oid;
  if (merged.kind !== 'never') {
    const file = isCommitId(mergedOid) ? fileOf(texts.m) : { state: 'unreadable' };
    if (file === null) return unreadable('fetch-failed');
    merged.file = file;
  }
  return { outcome: 'list', readAt: Date.now(), open, moreOpen, uncheckedLarge: first.uncheckedLarge, unreadableRows, merged };
}

module.exports = {
  readRuleFilePullRequests, setReadRuleFilePullRequests,
  postGraphql, setPostGraphql,
  realReadRuleFilePullRequests, realPostGraphql,
  isRuleFilePullRequestsWired, isCommitId, classifyError: classify,
  RULES_FILE_PATH, QUERY_PULL_REQUESTS, GRAPHQL_URL,
};
