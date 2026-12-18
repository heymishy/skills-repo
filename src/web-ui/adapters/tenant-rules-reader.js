'use strict';

// gac-s10b1a: reads an organisation's rule file from its own product repository with the signed-in person's own token
// (ADR-020), through the existing repository path adapter (ADR-012): no second connection and no stored credential.
//
// Two injectable operations (CLAUDE.md D37). Unwired, each throws and never returns a safe-looking value. The real
// implementations are exported from this module; wiring them in server.js is gac-s10b1c2, not this story.
//   readTenantRulesFile({ owner, repo, token, deadline })     -> { outcome: 'text', text } | { outcome: 'no-file' } | { outcome: 'too-large' } | { outcome: 'unreadable', class }
//   checkRepositoryReadable({ owner, repo, token, deadline }) -> { outcome: 'readable' } | { outcome: 'unreadable', class }
// `deadline` is an absolute time in epoch milliseconds. An uncached read has one deadline across all its requests: before
// each request the remaining time is passed to the wired fetch function as its fifth argument, and no request starts when
// nothing remains. Nothing in a result or an error message holds the token, the path or any file text.

const { getFetchRepoPath, ArtefactNotFoundError, ArtefactFetchError } = require('./artefact-fetcher');

const RULES_FOLDER = 'governance';
const RULES_FILE_NAME = 'tenant-rules.json';
const RULES_FILE_PATH = RULES_FOLDER + '/' + RULES_FILE_NAME;
const MAX_FILE_BYTES = 1048576;
const NOT_WIRED = 'Adapter not wired';

function unwiredReader() {
  throw new Error('Adapter not wired: readTenantRulesFile. Call setReadTenantRulesFile() with a real implementation before use.');
}
function unwiredCheck() {
  throw new Error('Adapter not wired: checkRepositoryReadable. Call setCheckRepositoryReadable() with a real implementation before use.');
}

let _readTenantRulesFile = unwiredReader;
let _checkRepositoryReadable = unwiredCheck;

function setReadTenantRulesFile(fn) { _readTenantRulesFile = fn || unwiredReader; }
function setCheckRepositoryReadable(fn) { _checkRepositoryReadable = fn || unwiredCheck; }
function isReaderWired() { return _readTenantRulesFile !== unwiredReader; }

function readTenantRulesFile(args) { return _readTenantRulesFile(args); }
function checkRepositoryReadable(args) { return _checkRepositoryReadable(args); }

const isNotFound = (err) => err instanceof ArtefactNotFoundError || (err && err.name === 'ArtefactNotFoundError');

// Names every way a request can fail. A TypeError is the adapter meeting a link or submodule with no content.
function classify(err) {
  if (err && typeof err.message === 'string' && err.message.indexOf(NOT_WIRED) === 0) return 'reader-not-wired';
  if (err instanceof TypeError) return 'not-a-file';
  if ((err instanceof ArtefactFetchError || (err && err.name === 'ArtefactFetchError')) && err.cause === 'timeout') return 'timeout';
  return 'fetch-failed';
}

const unreadable = (cls) => ({ outcome: 'unreadable', class: cls });
const remaining = (deadline) => deadline - Date.now();

// One request inside the one budget. Throws what the wired function throws; the caller classifies.
function request(owner, repo, repoPath, token, deadline) {
  const left = remaining(deadline);
  if (!(left > 0)) {
    const e = new ArtefactFetchError('The rule file read has no time left', 'timeout');
    return Promise.reject(e);
  }
  return Promise.resolve().then(() => getFetchRepoPath()(owner, repo, repoPath, token, left));
}

async function realCheckRepositoryReadable({ owner, repo, token, deadline }) {
  try {
    await request(owner, repo, '', token, deadline);
    return { outcome: 'readable' };
  } catch (err) {
    if (isNotFound(err)) return unreadable('repository-not-visible');
    return unreadable(classify(err));
  }
}

async function realReadTenantRulesFile({ owner, repo, token, deadline }) {
  let content;
  try {
    content = await request(owner, repo, RULES_FILE_PATH, token, deadline);
  } catch (err) {
    if (!isNotFound(err)) return unreadable(classify(err));
    // Step 2: a not found for the file is "no file" only when the repository itself is readable with this token.
    let check;
    try {
      check = await checkRepositoryReadable({ owner, repo, token, deadline });
    } catch (e) {
      return unreadable(classify(e));
    }
    if (check && check.outcome === 'readable') return { outcome: 'no-file' };
    if (check && check.outcome === 'unreadable' && typeof check.class === 'string') return unreadable(check.class);
    return unreadable('fetch-failed');
  }
  if (typeof content !== 'string') return unreadable('not-a-file');
  if (content.length > 0) return { outcome: 'text', text: content };

  // GitHub answers a file over 1 MB with empty text: the folder listing tells the two cases apart by the entry's size.
  try {
    const entries = await request(owner, repo, RULES_FOLDER, token, deadline);
    const entry = Array.isArray(entries) ? entries.find((e) => e && e.name === RULES_FILE_NAME) : null;
    if (entry && typeof entry.size === 'number' && entry.size > MAX_FILE_BYTES) return { outcome: 'too-large' };
  } catch (err) {
    if (!isNotFound(err)) return unreadable(classify(err));
  }
  return { outcome: 'text', text: content };
}

module.exports = {
  readTenantRulesFile, setReadTenantRulesFile,
  checkRepositoryReadable, setCheckRepositoryReadable,
  realReadTenantRulesFile, realCheckRepositoryReadable,
  isReaderWired, classifyReadError: classify,
  RULES_FILE_PATH, MAX_FILE_BYTES
};
