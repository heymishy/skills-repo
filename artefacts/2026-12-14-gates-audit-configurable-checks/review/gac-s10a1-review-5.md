# Review Report: gac-s10a1 (pure function) — Run 5 (narrow verification)

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a1.md`
**Date:** 2026-12-18
**Scope:** verify the run 4 MEDIUM findings, cross-story consistency, defects introduced by the run 4 edits. Categories A to E sampled only where the run 4 edits touched.
**Outcome:** PASS (0 HIGH, 1 MEDIUM)

## Run 4 findings: status

| Run 4 finding | Status | Evidence |
|---|---|---|
| 4-M1 rejection reasons not specified | RESOLVED | "Rejection reasons (exact text)" bullet lists all ten classes; AC3, AC4, AC6, AC13 quote the exact words. |
| 4-M2 order of evaluation | RESOLVED | "Order of evaluation" bullet plus AC16 (criteria 2 rejected, Given/When/Then 4 rejected against effective 3). Consistent with AC13. |

## HIGH

None.

## MEDIUM

- **[5-M1]** C / E — `hashRuleText` is required by gac-s10a2 and defined nowhere here. gac-s10a2 says the frozen fixture hashes are computed by "`hashRuleText` exported from `src/enforcement/tenant-rules.js` (gac-s10a1)". This story names one export, `interpretTenantRules`, and has no criterion for a second. Scenario: the builder of gac-s10a2 finds no such export and writes a second normaliser; the fixture hash and gac-s10c1b AC8's printed hash then rest on two functions that can differ (BOM, CRLF). Fix: name the export in the Architecture bullet "The hash input is defined once" and add one assertion to AC11 (`hashRuleText(text)` equals the `hash` of `interpretTenantRules(text)` for the LF, CRLF and BOM forms).

## LOW

- **[5-L1]** C — AC5 packs a floor-equal run, a valid note, a second run and a threshold of 20. The second run says "`4.0` and `1e1`" then "criteria minimum 10 and Given/When/Then 4" (reversed order). A Given/When/Then minimum of 20 would itself be rejected unless the criteria minimum is 20; say which pair "20 is accepted" uses.
- **[5-L2]** C — `rejections[].given` echoes the offending value, so a rejected note (up to 10240 bytes) is carried into the result and, in gac-s10b2a, into `applied_settings` on every row. Either truncate `given` for the note (say to 100 code points) or state that it is stored whole.
- **[5-L3]** C — The hash is `none` "only when no text was given"; an empty string is text, so AC8's `the file is empty` row should say its hash is the SHA-256 of nothing, not `none`.

## Sizing, readiness

16 ACs, one pure module and a tokenizer: one builder, one pass. Ready for /test-plan after 5-M1 (one sentence and one assertion).

## Summary

0 HIGH, 1 MEDIUM, 3 LOW. **Outcome:** PASS.
