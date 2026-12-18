# Refuse the move on, in the gate confirm and the stories route, when an organisation's rule file cannot be read or is malformed — Implementation Plan

> **For agent execution:** single session, test first, in two commits for the code (the failing tests then the handler change is one task; the check-list re-point and the five existing test lines are the second), in one pull request.

**Goal:** Make every test in the gac-s10b1c1 test plan pass with no scope beyond the story's 14 ACs (Acceptance Criteria).
**Branch:** `feature/gac-s10b1c1`
**Worktree:** `.worktrees/gac-s10b1c1`
**Test command:** `node tests/check-gac-s10b1c1-confirm-refusal.js`. The full suite is not run in this worktree (it runs `git pull` and `git commit`). Also run the suites that read what changes: the five existing tests that drive the confirm with a product id, the three that already set test mode, `tests/check-gac-s4-web-check-results.js`, `tests/check-gac-s1-check-list.js`, `tests/check-gac-s10b1a-resolve-tenant-rules.js`, `tests/check-gac-s10b1b-rule-cache.js`, `node scripts/check-gate-list.js`, `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b1c1-confirm-refusal.js` and `node scripts/check-design-tokens.js src/web-ui/routes/journey.js --base origin/master`.

## File map

```
Create:
  tests/check-gac-s10b1c1-confirm-refusal.js - the story's tests (requests built with tests/helpers/journey-fixture.js)
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s10b1c1-plan.md - this plan
Edit:
  src/web-ui/routes/journey.js - one helper block (refusal table, messages, the read), the call in handlePostGateConfirm, the guard in handlePostStories
  governance/check-list.json - the 14 entries citing journey.js line 2807 move by the number of lines added above it
  tests/check-acdg-s1-commit-guard.js, check-acdg-s2-durability-signal.js, check-das-s1-commit-artefact-git-fallback.js, check-jrf-s2-register-product-feature-journeys.js, check-s3.3-advisory-wip-limits.js - one test-mode line each, only if they fail without it
Read only: tenant-rules.js, tenant-rules-cache.js, gate-check-results.js, skills.js, the reader adapter.
```

## Interfaces

```js
// journey.js (module private)
async function _readRuleFileForStage(req, journey, stage, pool) -> { refusal: null | { status, body }, rules }   // rules undefined for stages without checks
function _sendRuleFileRefusal(res, refusal)
```

`resolveTenantRules` is called through the module object (`_tenantRules.resolveTenantRules`) so a spy placed on the export is seen. The `log` argument handed to it prints the `tenant-mismatch` event as one JSON line; every other refusal is logged by the handler once, so each refusal gives exactly one line.

Model class for every task: balanced.

## Decisions made while planning (not stated in the story)

- The read sits after the `if (!session._stageDone)` block and before `runAndRecord`, so with `_stageDone` unset the stage is completed first and the sentence "already recorded as complete" is true (T26).
- Only the states `unreadable` and `malformed` refuse; `not-read-test-mode`, `no-product`, `no-repository`, `no-file` and `file` all proceed.
- The stories guard runs after the slug validation and before the story list is stored, so a refused post does not store a list. It reads only when the journey's completed stages include `definition`.
- The malformed reason is gac-s10a1's text (it never holds file content); the message is the fixed prefix, the reason, a full stop, the recovery sentence, then the fixed closing sentence.
- A refresh button is never mentioned; the ten recovery sentences are constants copied from the story, the only source.

## Tasks

1. Write the test file first, run it RED. Add the helper block and the two call sites. GREEN. Commit one.
2. Re-point the 14 check-list entries; run the five existing tests and fix by one test-mode line only where they fail. Commit two.
3. Run the related suites and the gate list check. Independent review including mutation checks; fix findings; record the review.
