# Implementation plan: gac-s18a (read version 2 of an organisation's rule file)

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18a-test-plan.md
**Date:** 2026-12-22

## Tasks

1. Red: write `tests/check-gac-s18a-read-v2.js` (T1 to T69) and apply the three listed amendments (reason text becomes `schemaVersion is missing or not 1 or 2`; T31 of gac-s10a1 now uses schemaVersion 3). Commit failing.
2. Implement in `src/enforcement/tenant-rules.js` only: accept schemaVersion 1 or 2 (whole numbers), add `resolveAddedChecks` and `resolveCiChecks` beside `resolveThreshold`, limit constants beside `MAX_BYTES`, `addedChecks` and `ciChecks` on every result, rejection order thresholds, modes, note, added, declared. Entries are fresh objects built field by field.
3. Add a version 2 section to `reference/tenant-rules-format.md`.
4. Run the new file, the three amended files and every other test referencing the interpreter; run `scripts/check-gate-list.js` and `tests/check-gac-s1-check-list.js`.

## Red counts (before any source change)

- tests/check-gac-s18a-read-v2.js: 3 passed, 77 failed
- tests/check-gac-s10a1-tenant-rules-function.js: 154 passed, 5 failed (T29, T30, T31, T31b, T31c: the source still gives the old reason)
- tests/check-gac-s10b1c1-confirm-refusal.js: 68 passed, 1 failed (T30)
- tests/check-gac-s10c1b-cli-thresholds.js: 75 passed, 1 failed

## Green counts (after implementation)

See the final report: new file 80 passed, 0 failed; gac-s10a1 159; gac-s10b1c1 69; gac-s10c1b 76; every other test file that reads the interpreter passes, identical to a clean checkout of the base commit.

## Change after the independent review (owner decision 2026-12-22, review finding L2)

An added check whose text is empty or only spaces, tabs or line breaks is rejected alone with the fixed reason `must not be only spaces or line breaks` (an empty string keeps the earlier reason `must be 1 to 120 characters`). Text with real content is returned exactly as written, never trimmed. Red run before the change: tests/check-gac-s18a-read-v2.js 107 passed, 6 failed (T70, six whitespace cases). After: 113 passed, 0 failed. The story text is unchanged; the orchestrator records the decision.
