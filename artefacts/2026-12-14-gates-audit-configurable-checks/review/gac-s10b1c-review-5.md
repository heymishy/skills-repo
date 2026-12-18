# Review Report: gac-s10b1c (refusal, relay, wiring) — Run 5 (narrow verification)

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1c.md`
**Date:** 2026-12-18
**Outcome:** PASS (0 HIGH, 3 MEDIUM). The run 4 HIGH is resolved.

## Run 4 findings: status

| Run 4 finding | Status | Evidence |
|---|---|---|
| 4-H1 relay buries the message, board shows "Advance failed." | RESOLVED | Verified against code: `products.js` 3983 maps `gcStatus >= 500` to `{ error: 'advance-failed', detail }` and 422 passes the parsed body; `kanban-view.js` 616 shows `detail` only for `validation-failed`, else `reason`. The story sets `reason` for all statuses and AC13 has four rows (422, 502, 504, 503). The board script is testable in plain Node (the `vm` pattern at `tests/check-gac-s4-web-check-results.js` line 792). |
| 4-M1 raw JSON on the journey form | RESOLVED | AC18; the form is a plain POST (`journey.js` 875) and `_wantsPage` precedent exists (2817). |
| 4-M2 existing tests, test mode | RESOLVED | Touchpoints bullet names the eight tests (all exist) and the order rule in gac-s10b1a. |
| 4-M3 accepted-gap text wrong, `handlePostStories` bypass | RESOLVED | Gaps paragraph now correct (lines 3109 to 3194 are inside the handler, which runs 2605 to about 3200); AC19, AC20. Stage condition for the guard is open (5-L2). |
| 4-M4 name what `runAndRecord` receives | RESOLVED | `runAndRecord({ ..., rules })` here, in gac-s10c1a, gac-s10c2 and (as `args.rules`) gac-s10b2a. |

## HIGH

None.

## MEDIUM

- **[5-M1]** C — `not-a-file` has no HTTP status. AC3 lists malformed 422, `repository-not-visible` and `fetch-failed` 502, `timeout` 504, four platform faults 503: that is seven of the eight unreadable classes. The owner's run 4 decision named the same seven groups and did not place `not-a-file` (a folder, link or submodule at the path: the content is wrong, not the platform). Scenario: the builder picks any status; a table-driven AC3 cannot be written. Owner choice: 422 `rule-file-unreadable` (the repository answered; the content is unusable), or 502. Never 403.
- **[5-M2]** C — Which function is called once. AC1 spies on `resolveTenantRules` "exactly once" while the Architecture bullet says "through the cache of gac-s10b1b". See gac-s10b1b 5-M1: name the single exported function the handler, the relay path and `handlePostStories` call, and spy on that.
- **[5-M3]** C — AC15 (`server.js` outside test mode calls `wireTenantRulesReader()`) cannot be run as a plain Node test without starting `server.js` (database and cache wiring; not safe to require twice in one process). Say it is a source scan of `server.js` (the call sits under the `NODE_ENV !== 'test'` branch) or a child process; the behaviour is proven by AC14.

## LOW

- **[5-L1]** C — `kanban-view.js` is named as edited (touchpoints, AC16) but nothing in it changes: the board already shows `body.reason` and the relay sets it. Remove it from the edits or say what changes; the owner approved the file, not a change.
- **[5-L2]** C — The `handlePostStories` guard has no stage condition. State: it applies when the journey has completed `definition` (the only route to it), uses the same cached resolver, and proceeds for `no-product` and for any state that is not refused.
- **[5-L3]** C — AC13 does not cover `not-a-file` (once 5-M1 gives it a status add the row). AC8's "nine rows" is correct (eight classes plus malformed).
- **[5-L4]** C — A tenant mismatch surfaces as `product-not-found`, so a hostile cross-tenant confirm gets "503, tell your platform team" (see gac-s10b1a 5-M1).

## Sizing, readiness

20 ACs across `journey.js` (handler, `handlePostStories`, an HTML page), `products.js`, a wiring module, `server.js`, a fake GitHub server, the check list and an audit of eight tests, with three test techniques (handler spies, `vm` for the board script, a child-process wiring test). I advise a split. Cut line: **handler** (AC1 to AC10, AC16, AC17, AC19, AC20: resolve once, statuses, message, event, `handlePostStories`, check list) against **delivery and wiring** (AC11 to AC15 and AC18: relay without a pool, board, `wireTenantRulesReader`, the two-tenant test, the HTML page). The second half depends on the first. If not split, plan the handler tasks before the relay and wiring tasks.

Ready for /test-plan after 5-M1 to 5-M3.

## Summary

0 HIGH, 3 MEDIUM, 4 LOW. **Outcome:** PASS.
