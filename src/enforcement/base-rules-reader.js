'use strict';
// gac-s10c3a: read the organisation's rule file as it is on the branch a pull request merges into, in a way that says plainly
// whether the file is there, missing, not a file, too large or not reachable. This module reads bytes and interprets nothing
// (ADR-013: rules are interpreted only in the shared governance package). It is the one place the git calls live;
// scripts/read-base-rules.js is a thin command line over it. Judging the bytes is gac-s10c3b.
//
// readBaseFile(ref, path, cwd, run) returns one of:
//   { outcome: 'bytes', bytes }   the file's bytes (a Buffer, never decoded text)
//   { outcome: 'absent' }         the base branch has nothing at that path
//   { outcome: 'ref-unavailable' } the ref, the tree entry, the size or the content could not be read
//   { outcome: 'not-a-file' }     the path is a folder, a submodule or a link
//   { outcome: 'too-large' }      the file is over 1 MB (the interpreter itself judges any file over 10240 bytes malformed)

const { spawnSync } = require('child_process');

const MAX_BYTES = 1048576;

// Default runner for one git call. A process that did not start (null status) is a failed call.
function defaultRun(args, cwd) {
  const r = spawnSync('git', args, { cwd, maxBuffer: 4 * MAX_BYTES, env: Object.assign({}, process.env, { GIT_TERMINAL_PROMPT: '0' }) });
  if (r.error || r.status === null || r.status === undefined) return { status: null, stdout: null };
  return { status: r.status, stdout: r.stdout };
}

const ok = (r) => !!r && r.status === 0;
const asBuffer = (v) => (Buffer.isBuffer(v) ? v : Buffer.from(v == null ? '' : String(v)));

function readBaseFile(ref, filePath, cwd, run) {
  const exec = typeof run === 'function' ? run : defaultRun;
  const unavailable = { outcome: 'ref-unavailable' };
  // A value that starts with a dash would reach git as an option.
  if (typeof ref !== 'string' || ref === '' || ref.charAt(0) === '-') return unavailable;
  if (typeof filePath !== 'string' || filePath === '') return unavailable;

  // (1) the ref must name a commit.
  if (!ok(exec(['rev-parse', '--verify', '--quiet', ref + '^{commit}'], cwd))) return unavailable;

  // (2) the tree entry: --full-tree makes the path relative to the repository root wherever git is run.
  const tree = exec(['ls-tree', '-z', '--full-tree', ref, '--', filePath], cwd);
  if (!ok(tree)) return unavailable;
  const entry = asBuffer(tree.stdout).toString('latin1');
  if (entry === '') return { outcome: 'absent' };
  const mode = entry.split(' ')[0];
  if (mode !== '100644' && mode !== '100755') return { outcome: 'not-a-file' };

  // (3) the size, before any content is read.
  const sized = exec(['cat-file', '-s', ref + ':' + filePath], cwd);
  if (!ok(sized)) return unavailable;
  const sizeText = asBuffer(sized.stdout).toString('latin1').trim();
  if (!/^[0-9]+$/.test(sizeText)) return unavailable;
  if (Number(sizeText) > MAX_BYTES) return { outcome: 'too-large' };

  // (4) the bytes.
  const shown = exec(['show', ref + ':' + filePath], cwd);
  if (!ok(shown)) return unavailable;
  return { outcome: 'bytes', bytes: asBuffer(shown.stdout) };
}

// The injectable (D37): the unwired default throws, so a missing wiring is loud.
let _readBaseBranchFile = function () {
  throw new Error('Adapter not wired: readBaseBranchFile. Call setReadBaseBranchFile() with a real implementation before use.');
};
function setReadBaseBranchFile(fn) { _readBaseBranchFile = fn; }
function readBaseBranchFile(ref, filePath) { return _readBaseBranchFile(ref, filePath); }

// The wiring: reads the base branch of the repository at repoRoot (bin/skills passes its own install directory).
function wireBaseRulesReader(repoRoot) {
  setReadBaseBranchFile((ref, p) => readBaseFile(ref, p, repoRoot));
}

module.exports = { readBaseFile, readBaseBranchFile, setReadBaseBranchFile, wireBaseRulesReader };
