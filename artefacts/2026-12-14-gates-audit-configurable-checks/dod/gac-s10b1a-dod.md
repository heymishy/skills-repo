# Definition of Done: Resolve a product's repository for its own tenant and read its rule file (gac-s10b1a)

**PR:** https://github.com/heymishy/skills-repo/pull/1207 | **Merged:** 2026-12-19 (merge commit 3fbf71726)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1a-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10b1a-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge
**Date:** 2026-12-19

**Outcome:** COMPLETE WITH DEVIATIONS

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. The resolver and the reader are exercised by tests of the real code: the real reader runs against a local fake GitHub server for the failure classes, the timeout and the over-1-MB case, and the resolver runs against the in-memory fake database. Nothing calls `resolveTenantRules` yet (`server.js` is not wired until gac-s10b1c2), and no real GitHub read has happened, so nothing is `live-verified` or `production-observed`, and nothing could be. I re-ran the story's test file on merged master: 56 passed, 0 failed.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: file state; adapter called once with owner, repository, the person's token and a deadline; settings from the interpreter. Evidence: tests T1, T2, IT1 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC2 | ✅ | Criterion: two tenants each get only their own product's repository; the recorded SQL has no feature slug. Evidence: tests T3, T4, T5, T6, IT2, IT3, N3 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC3 | ✅ | Criterion: a product id with no row for the tenant gives unreadable, product-not-found. Evidence: tests T8 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: no owner or name, and local mode with no pool, give no-repository with no network call. Evidence: tests T9, T10 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC5 | ✅ | Criterion: a null provider is treated as GitHub. Evidence: tests T11 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: a provider other than GitHub gives provider-unsupported with no network call. Evidence: tests T12 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: a readable repository with no rule file gives no-file. Evidence: tests IT4 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC8 | ✅ | Criterion: a repository the token cannot see gives repository-not-visible. Evidence: tests IT5 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC9 | ✅ | Criterion: 401, 403, 5xx, rate limit and a non-JSON 200 body give fetch-failed; a timeout cause gives timeout. Evidence: tests IT6, IT7, IT8, IT9, IT10, IT11 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC10 | ✅ | Criterion: a folder or a symbolic link at the file path gives not-a-file. Evidence: tests IT12, IT13 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC11 | ✅ | Criterion: one 1500 millisecond budget across two slow requests; the second gets only the remainder; ends within 2000 milliseconds as timeout. Evidence: tests T24, T25, IT14, N1 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC12 | ✅ | Criterion: a 1,200,000 byte file gives malformed with the over-1-MB reason. Evidence: tests IT15, IT16, IT17, IT18, T40 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC13 | ✅ | Criterion: unwired reader outside test mode gives reader-not-wired; the stubs throw their stated messages. Evidence: tests T29, T30, T31 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC14 | ✅ | Criterion: test mode with no reader gives not-read-test-mode before any query; a wired reader is used. Evidence: tests T32, T33, T34, T35 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC15 | ✅ | Criterion: the seven states have exactly the named fields and values. Evidence: tests T36, T37, T38, T39, T40, T41, T42 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC16 | ✅ | Criterion: a journey with no product id gives no-product with no query and no network call. Evidence: tests T43 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC17 | ✅ | Criterion: a throwing query, or no pool with DATABASE_URL set, gives lookup-failed with no exception. Evidence: tests T44, T45 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC18 | ✅ | Criterion: the session tenant is used when the journey's is null; a mismatch gives tenant-mismatch, no read, one logged event. Evidence: tests T46, T47, T48 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC19 | ✅ | Criterion: loader notices floors-unreadable and modes-unreadable reach file and no-file results. Evidence: tests T49, T50 in `tests/check-gac-s10b1a-resolve-tenant-rules.js` pass on merged master (56 passed, 0 failed). All against doubles and a local fake server; no real GitHub read. | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

## Scope Deviations

None found. The merge touched the rule file reader (new), the tenant rules resolver (new), the product repository module (the tenant-scoped lookup), the fake test database (the new query), the repository path adapter (one line: the listing carries each entry's size), the implementation plan, the implementation review record and the story's test.

## Process Deviations

The independent review (a separate AI agent, not independent of the model) passed with findings: two LOW findings, both fixed (the pool lookup is guarded and the reader's classes are validated), and a mutation check in which 26 of 26 mutations were caught. Full suite in a disposable clone: 947 files, 1 failed: check-pcr-s1-test-runner, a known timing flake that passes alone.

## Test Plan Coverage

56 assertions pass on merged master (named tests T1 to T50, IT1 to IT18 and N1 to N3 in the plan's numbering, with some numbers merged). All 19 acceptance criteria have at least one named test.

## NFR Status

Performance: an uncached read has one 1500 millisecond deadline across both requests (T24, T25, IT14, N1); the bound is a wall-clock test and could flake on a loaded runner. Security: the lookup is tenant-scoped on every code path (N3) and no token, raw path or file text appears in logs or messages (N2). Accessibility and audit: not applicable here (no screen; recording is gac-s10b2a).

## Follow-ups

- Nothing calls `resolveTenantRules` yet. The first real use is the confirm-path and wiring stories gac-s10b1c1 and gac-s10b1c2, so the behaviour for a real organisation is unconfirmed.
- No real GitHub read has happened: the real reader has only been run against a local fake server. The first live read is unconfirmed until the wiring story.
- The eight existing tests that drive the confirm handler with a product id are protected by the test-mode shortcut; their behaviour once the resolver is called from the confirm path is for gac-s10b1c1 to confirm.
- Only GitHub is supported (known limitation); other providers are refused as provider-unsupported.
- Caching, refresh and per-person reachability are gac-s10b1b.

## Metrics

Metric 2 (the diagram matches what actually runs), Metric 5 (tenants use the configurability) and the Tier 3 metric (no edit takes effect below a platform floor): the reader and the resolver now exist and are tested, but nothing calls them, so none of these metrics has moved.
