# Review Report: List the work in a connected repository's state file and open it on the status page - Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s17b.md`
**Date:** 2026-12-21
**Categories run:** A, B, C, D, E, F, G, H (F, G, H not applicable)
**Reviewer note:** The reviewer is the same AI session that wrote the story, so this is not an independent review. The check was made against the code in this worktree (master at e36b672b9): `src/web-ui/routes/gates.js`, `modules/gate-check-results.js`, `modules/gates-svg.js`, `modules/product-rollup.js`, `adapters/pipeline-state-fetch-adapter.js`, `routes/journey.js`, `routes/skills.js`, `src/enforcement/cli-gate-advance.js`, `cli-advance.js`, `.github/pipeline-state.schema.json` and the platform's own `.github/pipeline-state.json`.
**Outcome:** PASS (no HIGH findings; three MEDIUM findings to fix, all applied before run 2)

Terms: AC means acceptance criterion; GWT means Given/When/Then; ADR means architecture decision record; MC-SEC-01 is the mandatory security constraint that no user or tenant text reaches a page unescaped.

## HIGH findings - must resolve before /test-plan

None.

## MEDIUM findings - resolve or acknowledge in /decisions

- **[1-M1]** C - AC5 named "over 20 million bytes" as a failure, but the shared reader (`fetchPipelineState`) fetches and decodes the whole file before returning a parsed object, so the size cannot be checked after the call and the story forbade editing the reader. Fix: the page wraps the wired fetch adapter and checks the size the repository reports before decoding. Applied to AC5.
- **[1-M2]** C - the evidence for the Definition stage was `story.acTotal`, but `gate-advance` writes `acTotal` at the test plan gate, later than definition, so a story that has passed definition would read `Not recorded as passed` until its test plan. Fix: use `feature.storyCount` (the field the `definition-complete` gate writes). Applied. The table as a whole is owner confirmation C4.
- **[1-M3]** D - AC1 did not say what is shown when the organisation has no product with a repository. Fix: one status block says so. Applied.

## LOW findings - note for retrospective

- **[1-L1]** C - AC10 is classified as a recorded risk and not an automated test; the owner decides (confirmation C6). A reasonable alternative is an automated spec with a fixture page, as gac-s5a does; the cost is one more spec.

## What was verified and holds

- `fetchPipelineState(adapterModule, opts)` exists with the blob fallback (`modules/product-rollup.js` line 564) and the two adapters are wired in `server.js` outside test mode (lines 271 to 277); the reader has no time limit and retries up to three times (`_fetchWithRetry`), so the page's own 8 second race is justified.
- Failures of the adapter are plain strings of the form `... HTTP 404`; a class is derived by the page, and GitHub answers 404 both for a missing file and for a repository the sign-in cannot see, so AC6 words them together.
- Real data check on the platform's own file (419 features): 324 have no `discoveryStatus`, 51 `approved`, 19 `complete`, 14 `not-required`, 9 `clarified`, 2 `not-started`; 9 have `benefitMetricStatus` (all `active`); 4 have `storyCount`. The table's values and the `Not recorded as passed` phrase follow from this.
- `listProductsWithRepoForTenant` and the `chooseProduct` pattern give a tenant-scoped product lookup (`routes/gates.js`).
- The mock-shape rule of CLAUDE.md applies (the adapter returns a contents response, not parsed JSON); the story requires one test through the real `fetchPipelineState`.

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 4 | PASS |
| Completeness | 4 | PASS |
| Architecture fit | 5 | PASS |

## Verdict

PASS (no HIGH findings; three MEDIUM findings to fix, all applied before run 2)
