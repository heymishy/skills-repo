'use strict';

// gac-s3: reads the text of a rule file for the gates view. Only a file the check list cites can be read: the allowlist
// is built from the list, a request must equal one of its entries exactly, and the resolved path must stay inside the
// repository. Anything else is refused (400) before any file is touched.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const MAX_BYTES = 1024 * 1024;

// Every file the list names: where a check is written, the code that enforces it and the CI files that run it.
function citedFiles(list) {
  const files = new Set();
  const add = (file) => { if (typeof file === 'string' && file) files.add(file); };
  ((list && list.entries) || []).forEach((e) => {
    if (e.source) add(e.source.file);
    (e.enforcedBy || []).forEach((x) => add(x && x.file));
    if (e.codeCheck) add(e.codeCheck.file);
    if (e.ci) {
      add(e.ci.workflow);
      (e.ci.evidence || []).forEach((x) => add(x && x.file));
    }
  });
  return files;
}

function createRuleFileReader(opts) {
  const repoRoot = path.resolve(opts.repoRoot);
  const allowed = citedFiles(opts.list);

  // Returns the absolute path of a listed file that exists inside the repository, else null.
  function locate(requested) {
    if (typeof requested !== 'string' || !allowed.has(requested)) return { status: 400 };
    const resolved = path.resolve(repoRoot, requested);
    if (resolved.indexOf(repoRoot + path.sep) !== 0) return { status: 400 };
    let real;
    try {
      real = fs.realpathSync(resolved);
      if (!fs.statSync(real).isFile()) return { status: 404 };
    } catch (err) {
      return { status: 404 };
    }
    let realRoot;
    try { realRoot = fs.realpathSync(repoRoot); } catch (err) { return { status: 404 }; }
    if (real.indexOf(realRoot + path.sep) !== 0) return { status: 400 };
    return { status: 200, file: real };
  }

  function read(requested) {
    const found = locate(requested);
    if (found.status !== 200) return { status: found.status };
    let buffer;
    try {
      buffer = fs.readFileSync(found.file);
    } catch (err) {
      return { status: 404 };
    }
    const truncated = buffer.length > MAX_BYTES;
    return {
      status: 200,
      path: requested,
      text: buffer.slice(0, MAX_BYTES).toString('utf8'),
      truncated,
      version: crypto.createHash('sha256').update(buffer).digest('hex'),
    };
  }

  return { allowed, read, exists: (requested) => locate(requested).status === 200 };
}

module.exports = { createRuleFileReader, citedFiles };
