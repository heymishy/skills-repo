'use strict';
// Runs only the Effect rebuild spike's slice checks. Not part of the normal test run or CI.
// See artefacts/2027-01-01-effect-rebuild-test/spikes/effect-rebuild-slice-spike.md.
//
// Current app:  node node_modules/@playwright/test/cli.js test -c tests/spikes/effect-rebuild
// Rebuild:      SLICE_SERVER_CMD="<start command>" SLICE_APP_DIR=spikes/effect-rebuild <same command>
// Real Postgres: also set DATABASE_URL to a database whose schema is already complete.

const path = require('path');
const root = path.resolve(__dirname, '../../..');
const base = require(path.join(root, 'playwright.config.js'));
const appDir = path.resolve(root, process.env.SLICE_APP_DIR || '.');
process.env.SLICE_APP_DIR = appDir;

module.exports = {
  testDir: __dirname,
  use: base.use,
  timeout: 60000,
  workers: 1,
  webServer: Object.assign({}, base.webServer, {
    command: process.env.SLICE_SERVER_CMD || base.webServer.command,
    cwd: appDir,
  }),
};
