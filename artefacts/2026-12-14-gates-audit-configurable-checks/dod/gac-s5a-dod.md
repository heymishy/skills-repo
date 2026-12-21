# Definition of Done: Status page for one piece of work at /gates/work/<id> (gac-s5a)

**PR:** https://github.com/heymishy/skills-repo/pull/1230 | **Merged:** 2026-12-21T23:06:43Z (merge commit ed101fa8a)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s5a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s5a-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s5a-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

A page `GET /gates/work/<journeyId>` shows each of the 13 stages' state for one piece of work, the checks that ran and the rule file in force; a stage reads as passed only from its recorded results. Deviations: review finding L5 is open (the browser spec does not pin which layout applies at 769 pixels), the owner's manual 768 pixel review has not been done, the 500-row timing is asserted only in process and not on staging, eight tests were added after the plan (R1 to R8), and the plan's test T28 contradicted the story and was not followed.

---

## AC Coverage

Layers: AC1 to AC10 are asserted by the plain Node file `tests/check-gac-s5a-work-status.js` (50 assertions: 42 as built plus R1 to R8 from the independent review). AC11 is asserted by the browser spec `tests/e2e/gac-s5a-work-status.spec.js` (6 cases, E1 to E6, counted separately). AC (Acceptance Criterion) identifiers follow the story file; test identifiers follow the test plan.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: every stage of the gates picture in order as an ordered list, one state phrase each, the active stage `Current` (none when complete), `Still to come` for others of the web journey, and the name of the work. Passes (T1 to T4, T5 integration). | `integration-real-code` | None |
| AC2 | ✅ | Criterion: a complete stage with results lists each check of the newest run per story with result, mode, time, person, rule version and rule file (first 12 hash characters, or `recorded before rule files existed`), and reads `Passed`. Passes (T6 to T10, T11, T12; R3 and R4 pin the hash cut and the rule file state shown). | `integration-real-code` | R3 and R4 added after review |
| AC3 | ✅ | Criterion: a warns-only failure reads `Passed with failed checks (warns only)`, never `Passed` alone. Passes (T13, T14). | `integration-real-code` | None |
| AC4 | ✅ | Criterion: a blocking failure reads `Blocked`; the worst of several stories applies. Passes (T15 to T17; R5 pins a tie in recorded time, R6 check order by time). | `integration-real-code` | R5 and R6 added after review |
| AC5 | ✅ | Criterion: a complete stage with no recorded row reads `Passed, checks not recorded` and lists no check. Passes (T18, T19; R7 pins the completeness wording). | `integration-real-code` | R7 added after review |
| AC6 | ✅ | Criterion: Review reads `Confirmed, no code check at this stage` when complete, and later stages read `Not part of the web journey`. Passes (T20 to T23; R2 pins the Review stage's order against a read failure). | `integration-real-code` | R2 added after review. Review L2 (accepted, owner choice): a complete Review stage reads `Results could not be read` when the read fails, which reads oddly for a stage with no code check |
| AC7 | ✅ | Criterion: another organisation's person, an unknown id, a journey with no owner of another organisation and a session with no organisation all get the same plain 404 with no result row read first; a signed-out person is sent to sign in. Passes (T24 to T30; R1 pins id validation and the empty id). | `integration-real-code` | The plan's T28 expected 200 for the journey owner whose session names another organisation; the build follows the story (404) and the review finds the plan line is the defect (L1). The plan was not corrected in the artefacts read. T30 reads the route registration by source text, a known weak point named in the plan; the signed-out behaviour is `authGuard`'s |
| AC8 | ✅ | Criterion: an unreadable or unwired results store still loads the page with one `role="alert"` block, each complete stage `Results could not be read`, no store error text, and a log line holding only the fixed text and the error's code. Passes (T31, T32). | `integration-real-code` | None |
| AC9 | ✅ | Criterion: markup in a slug, story, actor, check name or rule file text is shown as plain text, and values over their limits (200, 200, 100, 80 characters) are cut. Passes (T33, T34). | `integration-real-code` | None |
| AC10 | ✅ | Criterion: one server-side `gates_work_status_opened` event is captured through the existing analytics module, shaped like `gates_view_opened`, and none for a refused request. Passes (T35, T36; R8 pins the tenant and company properties and the distinct id fallback). | `integration-real-code` | R8 added after review |
| AC11 | ⚠️ | Criterion: at 390, 768 and 769 pixels or wider, with a long slug, 10 checks in a stage and two stories, no sideways scroll, no clipped phrase or check name, and the list order kept. Browser spec 6 of 6 passes in real Chromium on Windows (E1 to E6). Classified at definition of ready as an automated visual test, plus the owner's own manual 768 pixel structural review (verification scenario 8). | `e2e-browser` | PARTLY EVIDENCED. Review finding L5 is OPEN: moving the responsive breakpoint from 769 to 900 pixels survived the browser spec, because the spec at 769 pixels only checks for no sideways scroll and does not pin which layout applies (the suggested fix is an assertion on the computed `display` of `.ws-meta` in E3 and E4). The owner's manual 768 pixel review has NOT been done. Removing `overflow-wrap` was killed by the spec. The spec ran on Windows only before the pull request |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Eight tests added after the plan:** R1 to R8 (42 became 50).
2. **Plan line T28 not followed:** the plan expected a 200 for the journey owner whose session carries a different organisation. The story's AC7 and its security requirement say 404 and the build follows the story.
3. **Own tenant check:** the page does its own tenant check because `requireJourneyAccess` lets any signed-in person open a journey with no owner; this is part of the contract, not a deviation from it.
4. **One entry in `tests/e2e/capability-matrix.json`** (listed once, lane extended), as the contract named.
5. **Disk filled during the review's first pass;** the record was written after space was freed, and a scratchpad collision let another reviewer run a few mutation scripts against this worktree (each restored; only the test file changed at commit time).

## Test Plan Coverage

**Tests from plan implemented:** 48 planned (42 Node tests T1 to T42 and 6 browser tests E1 to E6). Built: 42 Node assertions as built plus 8 added (50), and 6 browser cases.
**Tests passing:** 50 / 50 in the Node file (about 1.1 s alone), 6 / 6 in the browser spec (about 12 s warm).

**Red-first:** before any source edit the Node file ran 1 passed, 41 failed; the browser spec could not load before the module existed.
**Independent review:** PASS WITH FINDINGS, no high or medium finding. L1 accepted (plan T28), L2 accepted (Review stage wording on a read failure), L3 fixed by R1 to R8, L4 note covered by R1, L5 OPEN.
**Mutations:** 53 on the page code and route, 42 killed by the builder's tests, 8 survivors killed by R1 to R8, 2 equivalent. Two on the browser spec: one killed, one survived (L5).
**Linux check (WSL, node 20, branch merged with master):** gac-s5a 50, results store 76, gates view 50, capability matrix 8, check list 56, gate list OK.
**Design tokens check:** passes on `work-status.js` and `routes/gates.js`.
**Full suite in a disposable clone (with gac-s8a, gac-s18a and gac-s18b merged in):** 967 files, 6 failed, none from this story (load-related timing tests).
**PR checks (`gh pr checks 1230`):** all nine passed: Core browser tests, Cross-tenant isolation spec, Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A and Scenario B E2E (staging), Validate traceability chain, Watermark gate.

**Not run:**
- The owner's manual 768 pixel structural review (verification scenario 8, owner decision C7): the owner must do it.
- The 500-row render timing on staging: asserted only in process (T37), not run on staging; whoever holds staging access must run it.
- Any run against staging, and a Linux run of the browser spec separately from the pull request checks.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Tenant isolation, same 404 for every refusal | ✅ | T24 to T30, R1. |
| Stage never called passed without recorded results (ADR-002, the repository's decision record on recorded results) | ✅ | T15 to T19 and the killed mutations M15 to M20. |
| Performance, 500 rows for one piece of work | ⚠️ | Asserted only in process (T37), not on staging. |
| Design tokens only | ✅ | Design token check passes; T39. |
| Accessibility structure (ordered list, alert block) | ✅ | T40. |

## Metric Signals

No metric signal is recorded for this story. The page-view event `gates_work_status_opened` is now captured on each served page, so usage can be read from analytics after deployment; no value has been read.

## Follow-ups

- Close review finding L5 with an assertion on the computed `display` of `.ws-meta` at 768 and 769 pixels (owner choice whether to schedule it).
- The owner's manual 768 pixel review.
- Correct the test plan's T28 line at its next edit.
- gac-s5b, gac-s17a and gac-s17b are separate later stories and are not started.
