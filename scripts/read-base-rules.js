#!/usr/bin/env node
'use strict';
// gac-s10c3a -- prints the organisation's rule file as it is on a base branch, byte for byte, and says plainly why when it
// cannot. A thin command line over src/enforcement/base-rules-reader.js, which holds the only implementation of the reading.
//
//   node scripts/read-base-rules.js --ref <ref> [--file <path>]      (--file defaults to governance/tenant-rules.json)
//
// Exit codes: 0 the file's bytes are on standard output, unchanged, with no newline added; 1 the base has no such file;
// 2 the ref or the file could not be read, or a usage error or a fault inside this script (never 1, so a crash cannot be
// read as "no file"); 3 the path is a folder, a submodule or a link; 4 the file is over 1 MB. Every failure prints nothing on
// standard output and at most one line on standard error, never any file text. There is no default ref.

const base = require('../src/enforcement/base-rules-reader');

const DEFAULT_FILE = 'governance/tenant-rules.json';

function option(argv, name) {
  const i = argv.indexOf(name);
  if (i === -1) return { present: false };
  const value = argv[i + 1];
  if (value === undefined || value === '' || value.charAt(0) === '-') return { present: true, bad: true };
  return { present: true, value };
}

function main(argv, cwd) {
  const ref = option(argv, '--ref');
  const file = option(argv, '--file');
  if (!ref.present || ref.bad || (file.present && file.bad)) {
    process.stderr.write('usage: read-base-rules.js --ref <ref> [--file <path>]\n');
    return 2;
  }
  const result = base.readBaseFile(ref.value, file.present ? file.value : DEFAULT_FILE, cwd);
  switch (result.outcome) {
    case 'bytes':
      process.stdout.write(result.bytes);
      return 0;
    case 'absent':
      process.stderr.write('read-base-rules: the base branch has no such file\n');
      return 1;
    case 'not-a-file':
      process.stderr.write('read-base-rules: the path on the base branch is not a plain file\n');
      return 3;
    case 'too-large':
      process.stderr.write('read-base-rules: the file on the base branch is over 1 MB\n');
      return 4;
    default:
      process.stderr.write('read-base-rules: the base branch could not be read\n');
      return 2;
  }
}

if (require.main === module) {
  // Set the exit code and let the process end, so a large write to a pipe is not cut off.
  try {
    process.exitCode = main(process.argv.slice(2), process.cwd());
  } catch (_) {
    process.stderr.write('read-base-rules: a fault occurred; nothing was read\n');
    process.exitCode = 2;
  }
}
module.exports = { main };
