# Definition of Done: web pages, adapters and approval lookups find archived features by slug, and lists keep hiding them (sarm-s2a)

**PR:** https://github.com/heymishy/skills-repo/pull/1247 | **Merged:** 2026-12-23 (merge commit fceb4853586a0970fd542778720915a5668cc544); the draft pull request was opened by Claude Code and merged by the owner
**Story:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2a.md (short track, flat story; sarm is short for state archive reader merge)
**Test plan:** artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s2a-test-plan.md
**DoR artefact:** artefacts/2026-12-23-state-archive-reader-merge/dor/sarm-s2a-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-23

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for. The change makes the web pages, adapters, approval lookup and outer-loop lookup under `src/` find an archived feature or story by slug or id, while boards and lists of active work keep hiding archived features. Deviations, each detailed below: (1) the wording of AC1 (Acceptance Criterion 1) was changed after sign-off and is open to the owner's review; (2) AC7 (Acceptance Criterion 7) says under 30 seconds on its own and a cold first run took about 35 seconds; (3) 22 tests were planned and 30 built (R1 to R8 added by the independent reviewer); (4) three neighbour test files outside the original contract were edited (Decisions 12 to 14, contract additions under the owner's standing delegation); (5) the guard register changes differ slightly from the story text; (6) planned verification that was not run (listed under Test Plan Coverage).

---

## AC Coverage

Layer: every row is asserted by the plain Node story file `tests/check-sarm-s2a-reader-merge.js` (30 tests: T1 to T22 from the test plan, R1 to R8 added by the independent reviewer). The test numbers below come from the test plan and the review record; where several tests cover a criterion the group is given.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion (as reworded): `findFeature` in `src/enforcement/state-archive-lookup.js` returns an active feature with `archived: false` without reading the archive file, a fully archived feature with `archived: true`, a still-active partly archived feature as its active copy (archived stories are found by `findStory`), `null` for an unknown slug, treats a missing, empty or malformed archive or null entry as a miss, changes neither file, and equals the scripts loader's `findFeature` on every input. Passes (T1 to T5, plus R1 for lookup by slug only). | `integration-real-code` | Wording changed after sign-off (review finding M1 (MEDIUM, owner decision)): the original said a feature present in both files comes back "as the merged feature"; the built code returns the active copy and never reads the archive on an active hit (the owner's earlier decision: load the archive only on a miss). AC1 and T3 were reworded to match. Open to the owner's review in the pull request. Pages show only the active stories of a partly archived feature, as on master before this change; not a regression. |
| AC2 | ✅ | Criterion: each of the trace adapter, story structure adapter, playback lookup and read, journey slug allowlist and backfill, products roadmap cross-reference, `teams-adapter.js` story lookup and `cli-outer-loop.js` story names resolves an archived feature as it would an active one, and behaves as before for a slug in neither file. Passes (T6 to T12), plus R2 (matching by slug only), R3 (the wizard stage index of an archived feature), R4 (the archived-story refusal wording only for an archived story), R5 (outer-loop names with differing id and slug) and R8 (an injected `fs` never falls back to the real archive). | `integration-real-code` | R2 to R5 and R8 added by the independent reviewer after mutation testing showed the original assertions could not fail (review finding M2 (MEDIUM, fixed)) |
| AC3 | ✅ | Criterion: the real local-first branch of `setFetchPipelineState` in `src/web-ui/server.js` makes active and archived features resolvable by slug through a non-enumerable `findFeature`, a feature list built from it shows active features only, and an absent or unparsable local file falls back to the remote fetch as before. Passes (T13 to T15, run through the real wiring in a child process), plus R6 (the resolver is not enumerable, does not survive a copy, and a deleted file is a miss). | `integration-real-code` | The non-enumerable resolver is a contract addition (Decision 12); R6 added by the independent reviewer. Review finding L3 (LOW): nothing yet calls the new resolver on the returned state, so the capability is dormant until a consumer uses it. |
| AC4 | ✅ | Criterion: the dashboards and the journeys feature picker show active features only, the report body is unchanged and the report adds one line `N features archived` (omitted when there is no archive file). Passes (T16 and T17), plus R7 (no line for an unusable archive file, and the line is also in the weekly report). | `integration-real-code` | `scripts/generate-status-report.js` also gained a `--root` option (Decision 13); R7 added by the independent reviewer |
| AC5 | ✅ | Criterion: eight converted files are off the guard's `known-pending` list and eight others are registered `tolerant` with the owner decision as reason; every other entry is unchanged. Passes (T19 and T20); the sarm-s1 guard file passes 35 tests. | `integration-real-code` | Seven tolerant reclassifications were made, not eight: `scripts/generate-status-report.js` was removed from the register instead of being marked tolerant (Decision 13). 16 inventory rows in `reference/reader-inventory.md` were re-marked `sarm-s2a (built)`. The guard's floor of 20 rows still marked `sarm-s2` will fail as soon as sarm-s2b moves four more rows; to be handled in sarm-s2b (review finding L2 (LOW)). |
| AC6 | ✅ | Criterion: the state file, archive file, schema, `scripts/archive-completed-features.js`, `scripts/lib/pipeline-state-loader.js` and `src/web-ui/modules/repo-work.js` are byte-identical to master. Passes (T21); the independent review also found only the 15 files of the contract changed. | `integration-real-code` | None |
| AC7 | ⚠️ | Criterion: the new file is picked up by `scripts/run-all-tests.js`, passes, and finishes in under 30 seconds on its own. Picked up and passes (T22): 30 passed, 0 failed. Timing: about 4 to 5 seconds on warm runs, but a cold first run took about 35.5 seconds in the independent review and 39.9 seconds in a fresh worktree when re-run for this assessment; the builder reported 23 seconds cold. The time goes to the first read of the roughly 2 MB archive file and the child process that loads `server.js`. | `integration-real-code` | The 30 second limit is not strictly met on a cold disk (review finding L1 (LOW)). The test's own hang guard is 60 seconds, so it does not fail. The owner decides whether to reword AC7 to "under 60 seconds cold and about 5 seconds warm" or accept as is. |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Story wording changed after sign-off:** AC1 and test T3 were reworded to match the built behaviour (see AC1). This is open to the owner's review in the pull request; the alternative is to make `findFeature` read the archive for a partly archived feature, at the cost of an extra read on every lookup.
2. **Contract additions under the owner's standing delegation for mechanical additions (Decisions 12, 13 and 14 in `decisions.md`):** Decision 12 is the non-enumerable `findFeature` resolver on the `server.js` local-first state, so a list cannot show archived features by accident. Decision 13 covers the register edit, the inventory column and the status report. Decision 14 switches three neighbour tests (`check-cat-s1-core-trace-builder`, `check-cat-s3-divergence-classification`, `check-cat-s4-features-page-integration`) from the real feature `2026-04-19-skills-platform-phase4` (now in the archive file) to a temporary copy of its artefact folder under the unregistered slug `sarm-s2a-unregistered-phase4-copy`; their assertions and time budgets are unchanged. All three pass alone on Windows and on Linux.
3. **Guard register differences from the story text:** seven tolerant reclassifications, not eight (`generate-status-report.js` removed from the register); 16 inventory rows re-marked `sarm-s2a (built)`; the guard's floor of 20 rows will fail when sarm-s2b moves rows and must be adjusted there.
4. **Tests added after the plan:** 22 planned, 30 built (R1 to R8, see Test Plan Coverage).
5. **Two governed files carry a new require on an existing line** (`src/enforcement/cli-outer-loop.js` line 9 and `src/web-ui/routes/journey.js` line 5) so that line numbers cited in `governance/check-list.json` stay true (review finding L5 (LOW)); all 260 citations were re-checked and match.

## Test Plan Coverage

**Tests from plan implemented:** 22 planned (T1 to T22), 30 built (R1 to R8 added by the independent reviewer).
**Tests passing:** 30 / 30 in `tests/check-sarm-s2a-reader-merge.js`, re-run alone on master after the merge for this assessment ("30 passed, 0 failed"). The sarm-s1 guard passes 35.

**Red-first:** 16 of the 22 planned tests failed before any implementation (commit dd87fb4dc); the 6 that passed check behaviour already true on master (lists stay active-only, dashboards stay active-only, `src/` files do not require `scripts/`, six files identical to master, the runner picks the file up, and the fall-back to the remote fetch).
**Independent review:** PASS WITH FINDINGS (`review/sarm-s2a-implementation-review.md`), by a reviewer independent of the builder. No HIGH finding. Two MEDIUM: M1 (AC1 wording, owner decision, open) and M2 (assertions that could not fail, fixed with tests R1 to R8). Five LOW: L1 (cold timing, open), L2 (guard floor, for sarm-s2b), L3 (dormant resolver and null state file now falls through to the remote fetch), L4 (the approval refusal depends on the state file being under `<root>/.github/`; nothing is written either way), L5 (style).
**Mutation testing:** 50 mutations ran (one did not apply). The builder's 22 tests caught 28; after R1 to R8, 42 were caught and 8 survive: M03, M13, M14, M15, M30 and M32 are equivalent, M10 is dead code through `findFeature` (kept for parity), M49 is by design. The review judges no survivor a real gap.
**Linux check:** passed (Ubuntu under WSL): the new file (30 tests), the sarm-s1 guard (35), the three neighbour trace tests, the check list (56) and the gate list check.
**Full suite merged with master:** 983 files, 4 failed, all load-related timing tests that pass alone: `check-cat-s1-core-trace-builder`, `check-pcr-s1-test-runner`, `check-p3.5-validate-trace`, and `check-rb-s3-harness-agnostic-instructions` (8 of 8 when re-run alone).
**Pull request checks (`gh pr checks 1247`):** all nine listed checks passed: Core browser tests, Cross-tenant isolation spec (20 times repeat), Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A E2E (staging), Scenario B E2E (staging), Validate traceability chain, Watermark gate.

**Not run:**
- The trial-branch scenarios (verification scenarios 4 and 5, with the change applied on `chore/archive-completed-features-2026-12-23`); the owner or the next session must run these, ideally before or with sarm-s2b.
- The manual verification script (`verification-scripts/sarm-s2a-verification.md`); the owner must run it.
- Browser pages against real data (trace, playback, journey and roadmap pages for a real archived feature); the owner must check these, for example after deployment to staging.
- The roughly 350 other tests that mention an edited file were run by the builder, and only the neighbours were re-run by the reviewer.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Security: no path from request data reaches the lookup; existing allowlists kept; nothing written | ✅ | The lookup joins fixed relative paths to a given root; T9 and R2 confirm unknown and path-like slugs are rejected and ids do not open pages; T4 and T11 confirm file hashes unchanged. |
| Performance: an active hit never reads the archive; the new test file runs under 30 seconds | ⚠️ | The first part holds (T2). The second does not on a cold first run (about 35 to 40 seconds; warm 4 to 5 seconds); see AC7. |
| Compatibility: on today's master every edited reader behaves as before | ✅ | Neighbour tests pass, 260 governed line citations match, and the full suite had only four load-related timing failures that pass alone. |

## Metric Signals

The metric is the count of tests and tools that fail with "feature not found", "story not found" or "story artefact not found" after features are archived; this story took 16 entries off the guard's `known-pending` list (8 converted, 7 reclassified `tolerant`, and `generate-status-report.js` removed from the register), leaving 23 for sarm-s2b and sarm-s2c. The full-suite measurement on the trial branch was not run, so the movement is measured by the guard only.

## Follow-ups

- Owner: review the reworded AC1 and decide whether to reword AC7 (finding M1 and finding L1).
- sarm-s2b: lower or derive the guard's floor of 20 rows in the same commit that re-marks rows (finding L2).
- Run the trial-branch scenarios and the manual verification script.
