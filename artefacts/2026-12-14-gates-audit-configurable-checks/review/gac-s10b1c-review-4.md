# Review Report: Refuse the move on when the rule file cannot be read or is malformed, and wire the reader for two tenants — Run 4

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1c.md`
**Date:** 2026-12-18
**Categories run:** A, B, C, D, E / F — applies at /test-plan (the story edits `journey.js`; run `node scripts/check-journey-fixture-usage.js` on any journey.js test) / G, H — N/A
**Outcome:** FAIL (one HIGH)

## Review diff against runs 1 to 3 (checked against the real code)

| Earlier finding | Status in run 4 |
|---|---|
| 2-H1 read sits in a block production skips | Resolved on placement. Verified: `handlePostGateConfirm` starts at line 2605, the `_stageDone` block at 2680, `runAndRecord` at 2788, the DoR call at 2807. |
| 3-H1 relay has no pool | Resolved for the resolver (`getDbPool()`); NOT resolved for what the board shows (4-H1). |
| 3-M2 uncovered routes | Stated, but the statement is partly wrong (4-M3). |
| 3-M3 every confirm refused | Resolved (five checked stages, AC2). |
| 3-M5 button and recovery per class | Resolved in text (eight recovery rows, AC8, AC9). Delivery of the text is not (4-H1, 4-M1). |
| 3-M6 compound ACs | Mostly resolved; AC10 and AC15 still bundle (4-L1). |
| 3-M7 403 recovery | Resolved (`fetch-failed` row). |

Claimed but not resolved: 3-M5 (the message cannot be seen on the board or, in the main journey, as anything but raw JSON).

## HIGH findings — must resolve before /test-plan

- **[4-H1]** C / E — AC13 ("the board shows the refusal message") fails against the real relay, and the story says `products.js` needs no change. In `products.js` the relay maps 422 to the response body, but any status of 500 or above (`gcStatus >= 500`, about line 3983) to `{ error: 'advance-failed', detail: <raw body text> }`. The board script (`kanban-view.js`, `_kbAdvanceErrorMessage`, about line 616) shows `body.detail` only for `validation-failed` and otherwise `body.reason`, else the words "Advance failed." Scenario: a person presses Advance on the board for a product whose rule file is malformed; the handler answers 502 with the recovery sentence, the relay buries it in `detail`, the board shows "Advance failed." and the person has no stated recovery, which is the blocked-with-no-recovery case this story exists to prevent. The existing `artefact-commit-failed` 502 has the same flaw; copying it does not make AC13 true. Fix: name `products.js` and `kanban-view.js` as touchpoints (the owner approved those two files for gac-s4 only, so ask again), map `rule-file-unreadable` and `rule-file-malformed` to a body with `reason` set to the message, and add the board test to AC13.

## MEDIUM findings

- **[4-M1]** C — In the main journey path the refusal is raw JSON. The journey page confirms with a plain HTML form POST (`journey.js` line 875), so a browser lands on `{"error":"rule-file-unreadable",...}`. The definition-of-ready 422 in the same handler already has an HTML branch (`_wantsPage`, line about 2813). Add the same branch for both refusals (a titled page with the message and a back link) and an AC.
- **[4-M2]** E — Existing tests and test mode. Eight existing tests drive this handler with a `productId` and hand-rolled pools that do not answer the new products SQL; several set no `NODE_ENV` (see gac-s10b1a 4-M3). The contract names only the check-list tests and the fixture script. Name them, and check which use a checked stage.
- **[4-M3]** B / E — The accepted-gap paragraph and Out of Scope are inaccurate. The "more stories" branches (lines 3109 to 3194, `advanceToNextStory` and the next `test-plan` session) are inside `handlePostGateConfirm` (which runs from 2605 to 3203), after the read; they are covered and the refusal precedes them. `handlePostStories` (line 3402) is a real bypass for the definition stage only: the 502 happens before `runAndRecord`, so after a refusal at definition the person can post to `/api/journey/:id/stories` and reach review with the definition checks never run or recorded. Every later checked stage still reads. Correct the text; closing the stories route is one guard call and one AC (see the accepted gaps answer in the summary reply).
- **[4-M4]** C — AC1 says "the same `resolvedRules` object is handed on" without naming who receives it. gac-s10c1a and gac-s10c2 call the parameter of `runAndRecord` `args.rules` (c2 only). Name it here: `runAndRecord({ ..., rules })`.

## LOW findings

- **[4-L1]** C — AC10 holds two rows and AC15 two outcomes (the wiring call and the check-list pass); split or label as tables.
- **[4-L2]** C — Status codes. 502 for all classes was not chosen by the owner. 502 suits an upstream failure (`fetch-failed`, `timeout`) but not `malformed` (GitHub answered correctly; the content is invalid), a permission case (403 would collide with the relay's "security token" message) or platform faults (`reader-not-wired`, `product-not-found`, `provider-unsupported`). See the summary reply; at minimum use 422 with the distinct `rule-file-malformed` error for the malformed file, which the relay already passes through.
- **[4-L3]** D — AC12 ("no pool at all") reproduces the fail-open in gac-s10b1a 4-M2 for production; reword to local mode.
- **[4-L4]** C — The malformed sentence promises the file is "read again automatically within 5 minutes" but the person must also confirm again; say so.
- **[4-L5]** D — ADR-020 and ADR-025 not named.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 3 | PASS at the threshold (4-M3 wrong gap statement) |
| AC quality | 2 | FAIL (4-H1: AC13 cannot pass as specified) |
| Completeness | 3 | PASS at the threshold |

## Feasibility, sizing, isolation

Line numbers verified (2605, 2680, 2788, 2807, 516, 3402; relay about 3936). The wiring design (`wireTenantRulesReader`, fake GitHub server, `GITHUB_API_BASE_URL` set before first require) is feasible. 15 ACs, one pass, but the HTML branch, relay and kanban edits add work (4-H1, 4-M1). The refusal is state-free: it is a response to one request, so it protects only the routes that go through it (4-M3).

## Readiness for /test-plan

Not ready. After 4-H1 (and 4-M1 to 4-M4) it can be ready.

## Summary

1 HIGH, 4 MEDIUM, 5 LOW. **Outcome:** FAIL — AC quality 2: the board AC contradicts the real relay and kanban code.
