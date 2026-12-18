# Review Report: gac-s10c1b (command line thresholds) — Run 5 (narrow verification)

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c1b.md`
**Date:** 2026-12-18
**Outcome:** PASS (0 HIGH, 1 MEDIUM)

## Run 4 findings: status

| Run 4 finding | Status | Evidence |
|---|---|---|
| 4-M1 "working copy" undefined | RESOLVED | Defined as the command's own `repoRoot` (`bin/skills` 35 sets `path.resolve(__dirname, '..')`; `gateAdvance` takes `repoRoot`, cli-gate-advance.js 191, 217). Residual: floors come from the module directory (gac-s10a2), which is the same only for `bin/skills` (5-L1). |
| 4-M2 output on failure, streams | PARTLY | The Streams paragraph puts both lines on stderr in every case, but the mechanism conflicts with the ACs (5-M1). |

## HIGH

None.

## MEDIUM

- **[5-M1]** C — Two meanings of "stderr". `gateAdvance` returns `{ exitCode, stdout, stderr }` and writes nothing itself on failure (it returns the validator's result unchanged, line 220); `bin/skills validate` prints `result.stderr` (lines 36 to 40). The story says the two informational lines are "written to stderr before the result". AC1 to AC3 assert that the returned or printed stderr contains the validator text; AC6, AC7 and AC11 assert the lines are in stderr. A plain Node test of `gateAdvance` has to read the returned string for one and capture `process.stderr.write` for the other, and site 4 would need its own printing. Fix: choose one: prepend the lines to the returned `stderr` string at both sites (testable on the return value, one place), or write them with `process.stderr.write` and say tests capture it.

## LOW

- **[5-L1]** C — "this is also the directory the platform floors come from": true for `bin/skills`; a function-level test with a temporary `repoRoot` reads the working copy file from the temp directory and the floors from the checkout (gac-s10a2). Say so.
- **[5-L2]** C — AC4 (five gates times three file states) and AC12 are heavy as stated; make AC4 a 15-row table only if each row is one assertion.
- **[5-L3]** D — The dependency on gac-s10c1a for AC13 is satisfied by the order (c1a builds first).

## Sizing, readiness

14 ACs, rating 2, two call sites and a loader: one pass. Ready for /test-plan after 5-M1.

## Summary

0 HIGH, 1 MEDIUM, 3 LOW. **Outcome:** PASS.
