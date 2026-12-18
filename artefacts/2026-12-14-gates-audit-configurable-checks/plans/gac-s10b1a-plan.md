# Resolve a product's repository for its own tenant and read its rule file through the repository connection — Implementation Plan

> **For agent execution:** single session, /tdd task by task. Two commits for the code (reader, then resolver) as the DoR (Definition of Ready) sizing note allows, in one pull request.

**Goal:** Make every test in the gac-s10b1a test plan pass, writing the failing tests first, with no scope beyond the story's 19 ACs (Acceptance Criteria).
**Branch:** `feature/gac-s10b1a`
**Worktree:** `.worktrees/gac-s10b1a`
**Test command:** `node tests/check-gac-s10b1a-resolve-tenant-rules.js`. The full suite is not run in this worktree (it runs `git pull` and `git commit`). Also run the tests that read what changes: `tests/check-wugs-s1-extend-artefact-fetcher-arbitrary-paths.js`, `tests/check-itar-s3-web-ui-rendering.js`, `tests/check-ddft-s5-web-ui-rendering.js`, the gac-s10a1 and gac-s10a2 test files, `node scripts/check-gate-list.js`, `node scripts/check-pipeline-state-integrity.js`.

---

## File map

```
Create:
  src/web-ui/adapters/tenant-rules-reader.js   — two injectable operations (throwing stubs, setters), realReadTenantRulesFile, realCheckRepositoryReadable, one absolute deadline
  src/web-ui/modules/tenant-rules.js           — resolveTenantRules and the resolvedRules object
  tests/check-gac-s10b1a-resolve-tenant-rules.js — the test plan's tests
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s10b1a-plan.md — this plan
Edit:
  src/web-ui/modules/product-repo.js           — adds getProductRepoForTenant (tenant-scoped)
  src/web-ui/adapters/artefact-fetcher.js      — the folder mapping in realFetchRepoPath gains `size`
  src/web-ui/adapters/fake-test-db.js          — answers the new products query
Read only: src/enforcement/tenant-rules.js, src/enforcement/platform-floors.js, src/web-ui/adapters/export-data-source.js (getDbPool), src/web-ui/server.js (the existing setFetchRepoPath wiring; this story does NOT wire the reader).
```

## Interfaces

```js
// tenant-rules-reader.js
readTenantRulesFile({ owner, repo, token, deadline })   // injectable; unwired stub throws; resolves { outcome: 'text', text } | 'no-file' | 'too-large' | { outcome: 'unreadable', class }
checkRepositoryReadable({ owner, repo, token, deadline }) // injectable; resolves { outcome: 'readable' } | { outcome: 'unreadable', class }
setReadTenantRulesFile(fn), setCheckRepositoryReadable(fn), isReaderWired()
realReadTenantRulesFile(args), realCheckRepositoryReadable(args)   // deadline is absolute epoch milliseconds
// product-repo.js
getProductRepoForTenant(pool, tenantId, productId) -> { repo_provider, repo_owner, repo_name } | null
// tenant-rules.js
resolveTenantRules({ pool, journeyTenantId, sessionTenantId, productId, token, login, log }) -> resolvedRules (13 fields)
```

Model class for every task: balanced.

## Decisions made while planning (not stated in the story)

- Unwired detection: `isReaderWired()` is true once `setReadTenantRulesFile` has been called with a function. Test mode with no reader wired gives `not-read-test-mode`; outside test mode an unwired reader gives `reader-not-wired`. Any error whose message begins `Adapter not wired` (the unwired reader, the unwired `checkRepositoryReadable` or the unwired fetch adapter) maps to `reader-not-wired`.
- `readAt` is the time the read started, for every state that read a file (including the over-1-MB `malformed` result); `null` otherwise.
- `notices` for `no-file` carries the interpreter's `no-file` notice plus loader notices; for states that never read, only loader notices.
- The default `log` writes one JSON line holding only a fixed event name and reason (never a token, path or file text), and is called for `tenant-mismatch` and `lookup-failed`.
- A listing failure while checking the size of an empty file maps by the same classification, except a not found, which passes the empty text on (the interpreter reports `the file is empty`).

---

## Tasks (each: failing test, run RED, minimal code, run GREEN)

### Task 1: the listing gains `size` and the fake database answers the new query (IT2, IT18)
Tests first. Edit `realFetchRepoPath` mapping, add the `fake-test-db.js` branch and `getProductRepoForTenant`.

### Task 2: the reader module (AC7 to AC13; IT1, IT4 to IT17, T24, T25, T29 to T31, N1)
Tests first, against the real adapter and a fake local GitHub server. Code: stubs that throw the stated messages, setters, the two-step real read with one absolute deadline and `deadline - now()` passed as the fifth argument, the classification, the 1 MB case. Commit one.

### Task 3: the resolver (AC1 to AC6, AC14 to AC19; T1 to T12, T32 to T50, N2, N3)
Tests first. Code: the order of answers (test mode, tenant check, no product, lookup, provider, reader), the thirteen-field object, loader notices. Commit two.

### Task 4: the production wiring (NOT in this story)
Named separately as the injectable adapter rule requires: wiring `setReadTenantRulesFile(realReadTenantRulesFile)` and `setCheckRepositoryReadable(realCheckRepositoryReadable)` in `server.js` belongs to gac-s10b1c2. This story leaves both seams unwired and the stubs throw.

### Task 5: verify
Run the story test file, the related suites and the check-list scripts; re-point any pinned line in `governance/check-list.json` that moves.
