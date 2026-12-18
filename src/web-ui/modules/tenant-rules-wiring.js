'use strict';

// gac-s10b1c2: the production wiring of the two rule file adapters (CLAUDE.md D37, the wiring as its own task).
// server.js calls wireTenantRulesReader() outside test mode only, so the unwired stubs (which throw) stay in place in tests,
// where each test sets its own double. Both real implementations read through the repository path adapter, which the
// server wires separately (setFetchRepoPath), with the signed-in person's own token (ADR-020).

const reader = require('../adapters/tenant-rules-reader');

function wireTenantRulesReader() {
  reader.setReadTenantRulesFile(reader.realReadTenantRulesFile);
  reader.setCheckRepositoryReadable(reader.realCheckRepositoryReadable);
}

module.exports = { wireTenantRulesReader };
