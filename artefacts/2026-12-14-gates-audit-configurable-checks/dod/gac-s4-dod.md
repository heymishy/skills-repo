# Definition of Done: Run the rule checks in the web interface and record every result (gac-s4)

**PR:** https://github.com/heymishy/skills-repo/pull/1203 | **Merged:** 2026-12-18 (merge commit 7b88dbe69)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s4.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s4-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s4-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge, with a browser check of the board on a local test server
**Date:** 2026-12-18

**Outcome:** COMPLETE WITH DEVIATIONS

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified` (a browser check of the running page, locally), `production-observed`. Nothing is `production-observed`: the staging deploy was still running when this was written, and the results table has never run against a real database.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ⚠️ | Criterion: each check's name, result, time and rule version are saved against the piece of work. Evidence: tests with the real validators and the real handler saved one row per check with name, result, mode, rule version, actor and time, tenant, feature, story and stage, read back through the store | `integration-real-code` | Tested against the fake database only; the real Postgres insert has not run |
| AC2 | ⚠️ | Criterion: a failing warn-only check is shown and saved and the person can continue. Evidence: tests; the notice rendered in the live board page with sample warning notices (role alert, "Warning:" label, Reload button, hostile text shown as plain text) | `integration-real-code` and `live-verified` (rendering only) | A warning from a real failing stage has not been seen in a browser: test mode replaces the validator with a stub |
| AC3 | ✅ | Criterion: definition of ready blocks exactly as today. Evidence: tests; the failing run is saved first, then the unchanged refusal; three old-versus-new differentials of the validators (21,032; 262,150; 52,857 cases) with zero differences in verdict, exit code or message | `integration-real-code` | None |
| AC4 | ⚠️ | Criterion: when saving fails the person is told and the view never shows a check as passed. Evidence: tests for the page, the board response and the unwired store ("Not recorded", log line naming the store); the live board rendered "Not recorded" and a malformed notice fell back to it | `integration-real-code` and `live-verified` (rendering only) | No real save failure was provoked |
| AC5 | ✅ | Criterion: the command line and the web give the same result per check. Evidence: both call the same `validate()`; tests compare the per-check lists | `integration-real-code` | None |
| AC6 | ✅ | Criterion: a check that did not run is recorded as "not run" and never as passed. Evidence: tests on checks after a first failure and checks that do not apply; the differentials showed exactly one failed check whenever the exit code was non-zero | `integration-real-code` | None |
| AC7 | ✅ | Criterion: every overall verdict is the same as before. Evidence: the three differentials above and the existing validator tests, unchanged | `integration-real-code` | None |
| AC8 | ⚠️ | Criterion: the store is wired in the server and an unwired store throws. Evidence: tests (two journeys read back their own, different results; the unwired store throws; outside test mode an unwired store shows "Not recorded" and logs); the local server logged the store wired | `integration-real-code` | Wired to the fake database in tests; the production wiring against Postgres has not been observed |

---

## Source Issue Closure

No source issue.

## Scope Deviations

Added to the contract with the owner's approval (recorded in `decisions.md`): four existing test files (one line each, test mode if unset), `src/web-ui/routes/products.js` and `src/web-ui/views/kanban-view.js` (the board's Advance route is a second web confirm path that would otherwise never show the notice). The notice page is a new route not named in the story.

## Process Deviations

Three independent reviews: FAIL, FAIL, PASS (silent skip when the store was unwired; the board path; then five LOW findings fixed). After the third review, CI found a real regression that no review had caught: the redirect rewrite to the notice page broke a scripted client that reads the confirm's redirect address to find the next skill (Scenario B, `b1-formed-idea-outer-loop-story-map`); it did not show locally because test mode stubs the validator. Fixed by sending only browser page requests to the notice page, with a response header for other callers. The reviews are not independent of the model. I judged the Scenario A failure on `dsh-s2` a flake; the re-run after the fix passed.

## Test Plan Coverage

76 story tests pass (the test plan had 15). Full suite in a disposable clone: 943 files, 2 failed: `check-p3.5-validate-trace` passes alone; `check-pcr-s1-test-runner` is a load-sensitive timing test that passes on master and on the branch when the machine is quiet. All ten pull request checks passed after the fix.

## NFR Status

Performance: a test asserts under 2 seconds. Security: tenant-scoped reads, parameterised insert and select only, escaped notice, redirect target restricted to a path on this site. Accessibility: role alert and the labels "Warning:" and "Not recorded:", not colour alone; no screen reader pass. Audit: every row has actor and time.

## Follow-ups

- Watch the staging deploy: the first real run of the migration and the insert; check the log for "gate check results store wired" and for any "saving check results failed".
- See a real warning from a real failing stage on staging (test mode cannot show it).
- Append-only is enforced in code, not by a database rule.
- The notice is held in the in-memory session: after a restart or on another instance it becomes a plain redirect.
- Scripted callers get only an `X-Gate-Check-Notice` header; the board's clicked card now reads "Advanced" but stays in the old column until reload.
- The web artefacts may fail checks written for the command line more often than expected; the failure rate is now recorded.

## Metrics

Metric 2 (the diagram matches what actually runs): the web now runs and records the checks the gates page says it runs, in warn-only mode except definition of ready; not yet observed on staging.
