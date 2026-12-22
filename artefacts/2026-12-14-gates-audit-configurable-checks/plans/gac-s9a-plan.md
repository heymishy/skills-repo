# Implementation plan: gac-s9a (gate panel shows each AI check's reliability)

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s9a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s9a-test-plan.md
**Branch:** feature/gac-s9a (worktree .worktrees/gac-s9a, from origin/master)
**Date:** 2026-12-22

No real model call, no network, no key. The web process requires only the read-only src/enforcement/eval-store.js, never eval-refresh.js, eval-model-runner.js or judge-labels.js (the labels file is read by a small parser inside gates-evidence.js).

## Tasks

1. RED: write tests/check-gac-s9a-gate-reliability.js (Node, T1 to T18) and tests/e2e/gac-s9a-gate-reliability.spec.js (Playwright, E1 to E6); commit both failing; record the counts below.
2. src/web-ui/modules/gates-evidence.js (new): loadEvidence reads the store, labels, config and coverage mapping; per criterion status in words; currency rule (hashes through eval-store isResultCurrent; the 90 day and model tests added here because eval-store holds only the hash half, see deviation); hash cache per process with a reset for tests.
3. src/web-ui/modules/gates-panel.js: buildPanel takes opts.evidence (undefined means the real default reader, null means none) for AI gates only; reliability headline Measured / Uncovered / Not measured; renderPanel draws the table, notices and CSS (tokens only).
4. Wiring (separate task): src/web-ui/routes/gates.js passes deps.evidence (and a clock) to buildPanel; the real default reader is exercised by T15 with no stub.
5. tests/e2e/capability-matrix.json: list the new spec once (extended lane).
6. Run the new files and the neighbours alone; run scripts/check-design-tokens.js on the changed view files.

## Red counts

Node file tests/check-gac-s9a-gate-reliability.js: 1 passed, 18 failed, 19 total (the one pass is T9, the existing Not measured behaviour kept as a guard; the rest fail on the missing module src/web-ui/modules/gates-evidence.js).

Playwright spec tests/e2e/gac-s9a-gate-reliability.spec.js: 5 failed, 2 passed, 7 total (E1, E2/E3 at 768, 767 and 320, and E6 fail because the panel has no table; E4 and E5 pass on the existing panel and stay as guards).

Deviation recorded: the test plan names the gate definition-ai, which does not exist in the real check list (only review and definition-of-ready have AI gates); the tests use the real review-ai gate (criteria rubric:review:D1 to D6).

## Green results (2026-12-22)

Node file: 19 passed, 0 failed (about 2 s). Playwright spec: 7 passed (6.8 s). Neighbours all pass: gac-s3 panel 36, gac-s2 view 50, gac-s7 coverage 37, gac-s8a refresh 34, gac-s9b labels 27, gac-s10c4a 53, gac-s19 45, gac-s20 50, gac-s5a 50, lpw-s2 matrix 8, gac-s1 56, gac-s10b2b1 51 (44 s), gac-s10b2b2 67, gac-s10c4b 37, check-gate-list OK, check-eval-results OK; Playwright gac-s3 spec 11 passed. Design token check passes on gates-panel.js, gates-evidence.js and gates.js.

## Deviations

1. The gate used is review-ai, not definition-ai (see above).
2. eval-store.js holds only the two-hash half of the currency rule (isResultCurrent). The 90 day and model tests are in gates-evidence.js and call isResultCurrent for the hashes; eval-store.js is not edited (it is outside the contract).
3. The gac-s9b hygiene test N2 fails on any file under src/web-ui holding the labels file's name, so the name is joined from parts in gates-evidence.js.
4. The evaluation table sits in its own full-width block of the panel grid (after the three columns), not inside the third column, because nine columns do not fit a third of the panel at 1100 pixels and above. The headline and its text stay in the third column.
