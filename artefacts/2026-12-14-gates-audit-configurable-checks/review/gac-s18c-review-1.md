# Review Report: Run an organisation's added checks on the web, record each result, and refuse the move on — Run 1 and Run 2

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18c.md`
**Date:** 2026-12-22
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F — Journey route (the story changes the confirm handler in `src/web-ui/routes/journey.js`) / G, H — N/A
**Checked against:** `src/web-ui/modules/gate-check-results.js` (read in full), `src/web-ui/routes/journey.js` lines 2600 to 2935, `src/web-ui/modules/tenant-rules.js` (the resolver `build`), `governance/check-list.json` (citations), `tests/check-gac-s10b1a-resolve-tenant-rules.js` (the `FIELDS` list), `spikes/gac-s18-spike.md` sections 4.6, 4.7 and 4.9.
**Outcome:** Run 1: FAIL-then-fixed (1 HIGH, 3 MEDIUM). Run 2 (the edited story re-read in full): PASS (0 HIGH, 0 MEDIUM, 3 LOW)

## Run 1 HIGH finding (fixed in the story)

- **[1-H1]** E — `src/web-ui/routes/journey.js` is cited line by line by 14 entries of `governance/check-list.json`, and `scripts/check-gate-list.js` fails when a cited line moves. The story edits `journey.js` (a refusal block and a helper call) and did not say so. Fixed: an architecture constraint now requires the edit to be minimal and the same commit to refresh the cited line numbers so `node scripts/check-gate-list.js` exits 0; the contract repeats it and the test plan has a test (T40).

## MEDIUM findings

- **[1-M1]** C — `buildRows` gives every row the run's single `mode`. AC2 needs each added row to carry its own mode. Fixed in the story (AC2 says "the check's own mode") and in the contract (touchpoint `buildRows`: a check's own `mode` overrides the run's).
- **[1-M2]** D — The gate notice (`renderGateNotice`, `noticeData`, the session copy) shows only platform failures and says "This stage only warns". An added failure must have its own line (AC4) without that sentence wrongly attached. Covered by AC4 and a test; `noticeData` gains a bounded `orgFailed` list (name cut to 80, message cut to 500, as the platform's).
- **[1-M3]** D — `FIELDS` in `check-gac-s10b1a-resolve-tenant-rules.js` lists the resolver's fields exactly; AC1 adds two, and gac-s19 adds one more (`text`). Whichever merges second amends the list; noted in the contract.

## LOW findings

- **[2-L1]** B — The definition of ready refusal path of `journey.js` has its own separate validate call after `runAndRecord`; AC5 puts the added check refusal before it so a blocking added failure at definition of ready is refused whatever the platform result (the platform's own refusal text is unchanged when the platform also fails).
- **[2-L2]** C — AC8 stores `null` for the given value of a rejected `.message` or `.description`, as for the note; the stored shape of other rejections is unchanged (the existing gac-s10b2a tests pass unchanged).
- **[2-L3]** A — Matrix cells for the orchestrator, as in gac-s18a.

## Verified claims

- `runAndRecord` already requires a rules object (gac-s21), reads `check.name` for `check_id` and uses one `insert` for all rows, so AC2's single insert and AC10's not-recorded path need no new store method.
- The production wiring of the store is unchanged; there is no new adapter, so the D37 rules need no new wiring task; the wiring test is the real resolver plus real `runAndRecord` with the reader and store doubles.
- `settingsForGate` hands settings only to three gates; added checks do not use it (AC3: unchanged for every case without added checks).
- The board relay reads `req.gateConfirmResult.notice` (inline notice) and the 303/422 refusal, so adding `orgFailed` to the notice data and the same 422 body serves it with no relay edit; the relay test is re-run unchanged.

## Review diff (run 2 against run 1)

| Run 1 finding | Run 2 |
|---|---|
| 1-H1 | Resolved by the constraint, contract line and T40 |
| 1-M1 | Resolved (AC2 text, contract) |
| 1-M2 | Resolved (AC4, T14 to T16) |
| 1-M3 | Resolved (contract) |
