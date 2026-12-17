# Review Report: Record which rule file was in force with each check result, and show the four read states on the gates view — Run 3

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b2.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey.js, skills.js or journeys.js test file named in this story's scope)
**Outcome:** PASS (no HIGH; five MEDIUM)

## Review diff against runs 1 and 2

| Earlier finding | Status in run 3 |
|---|---|
| 1-H2 recorded status for an outage | Resolved: refusals record nothing (AC10, AC11) and `none` is only for confirmed absence. |
| 1-M4 audit window | Resolved by `appliedToVerdict`, AC7 to AC9. |
| 1-M5 migration, old rows | Resolved (AC1 to AC3, AC15). |
| 1-M7 design track | Resolved: `hasDesignSystemTrack: true`; no layout-dependent AC (all assertions on text and markup). |
| 2-M3 (gac-s10c) no product column for the hash | Resolved by `product_id` and `latestRuleFileHash`, with two defects (3-M2, 3-L1). |
| 2-L3, 2-L4 (viewer token wording, test-mode state) | Resolved (the `unreadable` text; AC13). |
| gac-s10a 2-L5 (floors and modes notices recorded) | Resolved (AC8). Shown by gac-s10c4. |
| 2-M8 (check-list touchpoint) | Resolved (AC25). |

## HIGH findings — must resolve before /test-plan

None.

## MEDIUM findings — resolve or acknowledge in /decisions

- **[3-M1]** C — The notice texts are not fully fixed. The story says "The notice wording is fixed here so tests do not invent it", but the `unreadable` notice contains `<class text>` and the `malformed` notice `<reason>`. gac-s10b1 defines seven classes (`repository-not-visible`, `fetch-failed`, `timeout`, `not-a-file`, `reader-not-wired`, `product-not-found`, `provider-unsupported`) and no story gives the words for them. AC18 asserts "the class text" and AC22 asserts that the words "name its state", neither testable without a table. Add the table (class to sentence, including the recovery for each class, see 3-M5 in gac-s10b1), and say what "its state" word each of the four notices must contain.
- **[3-M2]** C / E — Dependency on gac-s10b1's undefined interface and a mismatched column name. This story says the handler passes "the resolved rules" to `runAndRecord`, but gac-s10b1 never names the object (3-M6 there). `latestRuleFileHash` is said to return "the `rule_file_hash` and `created` time"; the table's time column is `recorded_at` (`gate-check-results.js` line 101), there is no `created`. Name the return shape and use the real column.
- **[3-M3]** C — AC12 cannot happen in the order the story describes. It asserts the "Not recorded" notice when "a valid read and a save that fails", but a refusal "comes before `runAndRecord`", so the only path with a save failure is a valid read; fine, but the existing wording check ("the refusal wording is not") needs the exact refusal strings to compare, which sit in gac-s10b1 AC27 and are not quoted here. Quote the two strings the AC must not find, or drop the negative half.
- **[3-M4]** E — The gates view reads GitHub on a GET with the viewer's token for an unreadable state that is never cached. gac-s10b1 says `unreadable` is not cached; this story renders the notice on every view of the page. So every page load for a product in that state makes up to two GitHub requests inside a 1500 millisecond budget, for any tenant member, and the NFR "adds one cached read and one indexed query" is false for that state. Say whether the view uses a short negative cache (it would contradict gac-s10b1) or accepts the live read, and add an AC for the view's own timeout (the page must still render within the budget with the `unreadable` notice, class `timeout`).
- **[3-M5]** Sizing — 25 acceptance criteria in two different deliverables: recording (migration, columns, store method, `runAndRecord` change: AC1 to AC14) and the screens (four notices, refresh outcomes, selector, old-row label, escaping: AC15 to AC25). They touch different files (`gate-check-results.js` and `fake-test-db.js` against the gates view module) and can be built and merged independently apart from AC15. Required: split into `gac-s10b2a` (recording, 12 ACs after merging AC10 with AC11 and AC5 with AC6) and `gac-s10b2b` (read states on the view, 11 ACs). `b2a` depends on gac-s10b1 only; `b2b` depends on `b2a` (for AC15's recorded rows) and gac-s10b1. Merge candidates: AC1 and AC2 (migration works on an existing and on a fresh database), AC4 to AC6 (one outcome: state and hash recorded per read state), AC16 to AC19 (each state's notice; keep as a table-driven test).

## LOW findings — note for retrospective

- **[3-L1]** D — "one indexed query for the hash": the only index is `gate_check_results_tenant_feature` on `(tenant_id, feature_slug, recorded_at)`. A lookup by `(tenant_id, product_id)` ordered by time is not covered; name the new index in the migration or drop "indexed" from the NFR.
- **[3-L2]** C — AC24's default "first product by name that has a connected repository" has no answer for a tenant with no such product; say what the view shows (the `no-repository` notice with the connection link, presumably).
- **[3-L3]** D — `product_id` in `applied_settings` and as a column duplicate each other; one source of truth is enough.
- **[3-L4]** C — AC9 is true only until gac-s10c1; say the AC is replaced there so the test is not left asserting a stale value.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS at the threshold (3-M1, 3-M3, size 3-M5) |
| Completeness | 4 | PASS |

Category E: ADR-013 respected (recording only); MC-SEC-01 escaping stated; DESIGN.md track set. Category F, G, H: N/A.

## Readiness for /test-plan

Ready after named edits: 3-M1 (notice table), 3-M2 (names), 3-M4 (view read decision), and the split in 3-M5.

## Summary

0 HIGH, 5 MEDIUM, 4 LOW.
**Outcome:** PASS — all criteria at or above 3; the story is two deliverables and should be split before the test plan.
