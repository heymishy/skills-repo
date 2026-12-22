'use strict';

// gac-s10b1c2: the production wiring of the two rule file adapters (CLAUDE.md D37, the wiring as its own task).
// server.js calls wireTenantRulesReader() outside test mode only, so the unwired stubs (which throw) stay in place in tests,
// where each test sets its own double. Both real implementations read through the repository path adapter, which the
// server wires separately (setFetchRepoPath), with the signed-in person's own token (ADR-020).

const reader = require('../adapters/tenant-rules-reader');
const pullRequests = require('../adapters/rule-file-pull-requests'); // gac-s11b

function wireTenantRulesReader() {
  reader.setReadTenantRulesFile(reader.realReadTenantRulesFile);
  reader.setCheckRepositoryReadable(reader.realCheckRepositoryReadable);
}

// gac-s11b: the pull requests that change the rule file, read over GitHub's GraphQL endpoint with the signed-in person's own token.
function wireRuleFilePullRequests() {
  pullRequests.setPostGraphql(pullRequests.realPostGraphql);
  pullRequests.setReadRuleFilePullRequests(pullRequests.realReadRuleFilePullRequests);
}

module.exports = { wireTenantRulesReader, wireRuleFilePullRequests };
