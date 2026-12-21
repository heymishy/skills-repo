# Review Report: Read version 2 of an organisation's rule file — Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18a.md`
**Date:** 2026-12-22
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey, skills or journeys route; the story changes one pure function)
**Checked against:** `src/enforcement/tenant-rules.js` (read in full), `tests/check-gac-s10a1-tenant-rules-function.js`, `tests/check-gac-s10b1c1-confirm-refusal.js`, `tests/check-gac-s10c1b-cli-thresholds.js`, `reference/tenant-rules-format.md`, `spikes/gac-s18-spike.md` sections 4.3, 4.5 and 4.8, `decisions.md` (the entry of 2026-12-21 accepting the spike).
**Outcome:** PASS (0 HIGH, 2 MEDIUM fixed in the story, 3 LOW)

## HIGH findings

None.

## MEDIUM findings

- **[1-M1]** C — AC2 said a "decimal" `schemaVersion` is malformed. `JSON.parse` reads `2.0` as the number 2, so `2.0` is accepted (the reader already treats `4.0` as a whole number for thresholds, `resolveThreshold`). Fixed in the story: a non-whole number such as `2.5` is malformed and `2.0` is accepted.
- **[1-M2]** D — Three existing test files assert the old text `schemaVersion is missing or not 1` (`check-gac-s10a1-tenant-rules-function.js` T29, T30, T31, T31b, T31c; `check-gac-s10b1c1-confirm-refusal.js`; `check-gac-s10c1b-cli-thresholds.js`), and T31 asserts that `{"schemaVersion":2}` is malformed, which becomes false by design. The new reason text starts with the old words, so substring assertions still pass; the exact assertions and T31 are amended and listed in the test plan (section "Existing tests amended"). Not a defect of the story; a named cost.

## LOW findings

- **[1-L1]** C — AC4 and AC6 fix the returned field order; the interpreter's result for `settings` is unchanged. Acceptable and testable with `Object.keys`.
- **[1-L2]** B — The spike (4.3) lets `guards` and `description` be absent; the story returns `null` for each, so later stories test for `null`, not `undefined`. Stated in AC6.
- **[1-L3]** A — The benefit-metric coverage matrix lists gac-s18 under Metric 2 and Metric 5; the orchestrator adds gac-s18a to gac-s18e to those rows (the matrix is edited on other branches; not edited here).

## Verified claims

- `applyFile` has the known-key list in one `forEach` (line 188), so version 2 keys are added there for version 2 only; the unknown-key path (`notRecognised`) already gives AC3 for version 1.
- `malformed()` and the absent-file return give the two places that need the empty arrays (AC1).
- `givenOf` and `reject` already cut and carry values, so AC5 reuses them; the forbidden-key scan runs before parsing into settings, so `__proto__` inside an entry makes the whole file malformed (reason `the file holds a forbidden key`): AC10 states the entry-level `constructor` key case is covered the same way. Checked: `FORBIDDEN_KEYS` holds `__proto__`, `constructor`, `prototype`.
- `MAX_BYTES` 10240 bounds the work, so AC11's 20 ms mean is generous.

## Review diff

Run 1 of a newly defined story; no earlier run.
