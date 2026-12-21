#!/usr/bin/env node
'use strict';

// gac-s8b: the evaluation refresh command and the production wiring of the two injectable adapters (CLAUDE.md D37): it
// calls setEvalRunner(createModelRunner(...)) and setTransport(httpsTransport).
//   node scripts/refresh-evaluations.js                        prints the estimate only: no key, no call, nothing written
//   node scripts/refresh-evaluations.js --run                  runs the refresh on the real models (needs ANTHROPIC_API_KEY)
//   node scripts/refresh-evaluations.js --run --resume <id>    continues an earlier refresh
// Exit codes: 0 ok, 1 a failed run or a missing key or price, 2 bad arguments. The key is read from the environment only,
// used only for the request header, and replaced by [redacted] in everything printed. Stops at the first failed run (no retry).
// Never run from the web process: nothing under src/web-ui/ may require this script.

const path = require('path');
const { setEvalRunner, estimateRefresh, refresh } = require('../src/enforcement/eval-refresh');
const { createModelRunner, setTransport, httpsTransport, redact, KEY_NAME } = require('../src/enforcement/eval-model-runner');

const REFRESH_ID = /^refresh-\d{8}T\d{6}Z$/;
const USAGE = 'Usage: node scripts/refresh-evaluations.js [--run [--resume <refresh id>]]';

function parseArgs(argv) {
  const a = { run: false, resume: null, error: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--run') a.run = true;
    else if (argv[i] === '--resume') {
      i += 1;
      if (i >= argv.length || !REFRESH_ID.test(argv[i])) { a.error = '--resume needs a refresh id such as refresh-20261222T100000Z'; break; }
      a.resume = argv[i];
    } else { a.error = 'unknown argument: ' + String(argv[i]).slice(0, 40); break; }
  }
  if (!a.error && a.resume && !a.run) a.error = '--resume only works together with --run';
  return a;
}

const newRefreshId = (now) => 'refresh-' + now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

// deps (all optional, for tests): root, transport, out, err, now
async function main(argv, env, deps) {
  deps = deps || {};
  env = env || {};
  const out = deps.out || ((s) => process.stdout.write(s + '\n'));
  const err = deps.err || ((s) => process.stderr.write(s + '\n'));
  const root = path.resolve(deps.root || path.join(__dirname, '..'));
  const show = (text) => redact(text, env[KEY_NAME]);

  const args = parseArgs(argv);
  if (args.error) { err(args.error + '\n' + USAGE); return 2; }

  // the wiring: the real runner and the real transport (a stand-in transport only when a test passes one)
  setTransport(deps.transport || httpsTransport);
  setEvalRunner(createModelRunner({ root, env }));

  if (!args.run) {
    try {
      const est = await estimateRefresh({ root });
      out(est.text);
      out('Nothing was run, spent or written. To run it for real, put the model key from your secrets store in ' + KEY_NAME + ' and add --run.');
      return 0;
    } catch (e) { err(show(e && e.message)); return 1; }
  }

  const now = deps.now || (() => new Date());
  const refreshId = args.resume || newRefreshId(now());
  try {
    const r = await refresh({ root, refreshId, now });
    out(r.summary);
    return 0;
  } catch (e) {
    const message = show(e && e.message);
    err('Refresh stopped: ' + message);
    if (/^run failed \(/.test(message)) err('The runs kept so far are on record. Continue with: node scripts/refresh-evaluations.js --run --resume ' + refreshId);
    return 1;
  }
}

if (require.main === module) {
  main(process.argv.slice(2), process.env).then((code) => { process.exitCode = code; });
}

module.exports = { main, parseArgs };
