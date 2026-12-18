# Cache the organisation's rule file per organisation and repository, and let a person refresh it — Implementation Plan

> **For agent execution:** single session, test first task by task. Two commits for the code (the cache, then the refresh route) as the DoR (Definition of Ready) sizing note allows, in one pull request.

**Goal:** Make every test in the gac-s10b1b test plan pass with no scope beyond the story's 21 ACs (Acceptance Criteria).
**Branch:** `feature/gac-s10b1b`
**Worktree:** `.worktrees/gac-s10b1b`
**Test command:** `node tests/check-gac-s10b1b-rule-cache.js`. The full suite is not run in this worktree (it runs `git pull` and `git commit`). Also run the suites that read what changes: `tests/check-gac-s10b1a-resolve-tenant-rules.js`, `tests/check-gac-s2-gates-view.js`, `tests/check-gac-s3-gate-panel.js`, `tests/check-gac-s4-web-check-results.js`, the gac-s10a1 and gac-s10a2 test files, `node scripts/check-gate-list.js`, `node scripts/check-pipeline-state-integrity.js`.

## File map

```
Create:
  src/web-ui/modules/tenant-rules-cache.js   - entries (5 minutes), per-person reachability records (60 seconds), single flight for the file read, refresh window (30 seconds), setClock, resetRulesCache
  tests/check-gac-s10b1b-rule-cache.js       - the story's tests
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s10b1b-plan.md - this plan
Edit:
  src/web-ui/modules/tenant-rules.js         - the read step goes through the cache; refreshTenantRules added; resolveTenantRules stays the one resolving entry point
  src/web-ui/routes/gates.js                 - handlePostRulesRefresh
  src/web-ui/server.js                       - POST /gates/rules/refresh behind authGuard and requireNonViewer
  tests/check-gac-s10b1a-resolve-tenant-rules.js - three lines (see decisions), forced by the cache
Read only: reader adapter, csrf and require-non-viewer middleware, product-repo.
```

## Interfaces

```js
// tenant-rules-cache.js
getRules(ctx) -> { completed: true, result, readAt } | { completed: false, result }   // never throws
refreshRules(ctx) -> { outcome: 'ok', completed, result, readAt } | { outcome: 'too-soon' } | { outcome: 'failed', result }
setClock(fn), resetRulesCache()
// tenant-rules.js
resolveTenantRules(args) -> resolvedRules (unchanged shape; args.login is new and used for the reachability record)
refreshTenantRules(args) -> { outcome: 'ok' | 'too-soon' | 'no-repository' | 'not-found' | 'failed', class? }
// routes/gates.js
handlePostRulesRefresh(req, res, pool)   // form field `product`
```

Model class for every task: balanced.

## Decisions made while planning (not stated in the story)

- The cache stores the reader's completed result (text, no-file or too-large) with its read time and recomputes the interpretation on every use, which meets "effective settings are recomputed from the text on every use". The over-1-MB result is a completed read and is cached (as the test plan's U7 reads it).
- The refresh window and the reachability record both use the injectable clock; the deadline uses the real clock. A refresh that arrives while another refresh of the same product is still reading is answered `too-soon`, so two clicks never read twice.
- A refresh read is stamped with a sequence number and a slow earlier read never overwrites a newer entry.
- A waiter whose shared read ended unreadable for the first caller retries once, first looking for an entry stored in the meantime. Waiters' retries run in parallel (a sequential queue would cost up to 1.5 seconds per waiter on a failing repository), so two waiters that both succeed can each read once; a waiter that arrives after one has stored its entry is served from it.
- `resolveTenantRules` is kept as the one resolving entry point; the refresh route calls the exported `refreshTenantRules`, which runs the same lookup (one tenant-scoped query) then calls the cache's refresh. A product of another tenant and a product that does not exist both give `not-found`, which the route answers with the same 404.
- The first caller of a cold read is vouched for by its own read (its token read the repository), so it makes no root listing; with an empty login no record is written.
- The cache is process wide state, so a test that resolves twice for one key now sees the cache. The gac-s10b1a test file gets three one-line edits (its fresh helper also drops the cache module; two tests that resolve twice for one key reset the cache), reported to the owner as a touch point outside the contract.

## Tasks

1. Tests first for AC1 to AC9 and AC16 to AC18 (cache unit tests), run RED; write the cache module and the resolver wiring; GREEN. Commit one.
2. Tests first for AC10 to AC15 and AC19 to AC21 (refresh route), run RED; write `refreshTenantRules`, `handlePostRulesRefresh` and the server registration; GREEN. Commit two.
3. Run the related suites, the gate list check and the pipeline state check. Independent review including mutation checks; fix findings; record the review.
