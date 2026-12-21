# Review Report: Show the checks an organisation has added in the gates view, labelled as the organisation's and apart from the platform's — Runs 1 and 2

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18d.md`
**Date:** 2026-12-22
**Author and reviewer:** the same AI session wrote the story and ran this review; it is not independent.
**Categories run (all, no questions asked):** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F — N/A (no new route; the gates view route is unchanged) / G, H — N/A
**Checked against:** `src/web-ui/modules/gates-settings.js` as built (`renderRejections`, `buildSettingsView`, the 768 pixel rule), `src/web-ui/modules/tenant-rules.js` (the resolver fields), `src/enforcement/tenant-rules.js` (`readEntries`, the rejection settings), `src/enforcement/added-checks.js` (`buildOrgCheckId`), `stories/gac-s18c.md`, `stories/gac-s13.md` and `dor/gac-s13-dor-contract.md`, the carry-forward points at the end of `decisions.md`.
**Outcome run 1:** 1 HIGH, 4 MEDIUM, 2 LOW, all applied to the story. **Run 2 (after the fixes): PASS, 0 HIGH, 0 MEDIUM, 2 LOW.**

## Run 1 findings (all applied)

- **[1-H1]** E / C — HIGH. AC4 said rejected entries are listed under `Rejected entries` in the new block. The built settings block already lists every rejection the reader returns under `Rejected` (`renderRejections` filters nothing), and the reader already returns `addedChecks[i].…` rejections for a version 2 file. As written, each rejected added entry would appear twice with different wording, and AC8 (the platform parts unchanged) could not hold. Fixed: `renderRejections` is amended to leave out settings that start `addedChecks` (a one function edit, named in the contract, with the existing settings tests re-run), and AC4 now asserts an entry appears once. Rejections of `ciChecks` stay in the old list until gac-s13 takes them (its contract does not yet say so: see the report's note for the orchestrator).
- **[1-M1]** D — MEDIUM. The pre-check ticked "no dependency on an incomplete upstream story", but the resolver fields come from gac-s18c (not built) and the row display from gac-s11a (not built). Fixed: the box is unticked and both are named as merge first.
- **[1-M2]** C — MEDIUM. AC7 said stacked below 768 pixels and a table at and above it; the built settings block is stacked at 768 pixels and below (`max-width:768px`) and a table above (`min-width:769px`). Fixed in AC7 and the constraint (the browser spec must assert 768 as stacked).
- **[1-M3]** D — MEDIUM. The carry-forward points of 2026-12-22 (escape the setting and the given value; an empty message is treated like `null`; a rejection's setting can hold the file's own key text and control characters) were not in the story. Fixed: AC1 (`no message`), AC5 (setting and value), and the shared row display that holds the escaping.
- **[1-M4]** C — MEDIUM. AC8 said the diagram, the stage list and the check list are byte for byte the same, which is true for everything `renderGatesBody` makes outside the settings block, but the settings block itself necessarily changes. Fixed: AC8 names what is compared (outside the settings block, and the settings block outside the new block and the filtered rejection list).
- **[1-L1]** A — LOW. AC5's "a name that looks like a platform check" is made testable by showing the id with the reserved prefix (`org-check:<name>`), which is how the results record it. Applied.
- **[1-L2]** C — LOW. AC1's "the file's hash in force" is the resolved object's `hash` (the hash of the file read), not the last recorded hash that the settings block's own hash line shows. Stated in AC1.

## Run 2 (re-read after the fixes)

- Traceability: the view criteria of the superseded gac-s18 (its AC2 labelled as the organisation's and separate, AC3 a platform name is rejected and the platform check unaffected, AC4 a rejected entry is shown with a reason, AC6 two organisations apart) are carried by AC1, AC5, AC4 and AC6; its AC1 and AC5 (running, refusing) belong to gac-s18c.
- Scope: no new route; declared CI checks and results lists are out of scope and named.
- AC quality: 8 criteria, each testable; AC7 is layout dependent and classified (automated visual test).
- Architecture: ADR-013 (display only), MC-SEC-01, the design system. No adapter, so no wiring criterion.
- [2-L1] LOW. A resolver that returns `addedChecks` undefined (gac-s18c not yet merged in a test double) is treated as an empty list; the test plan covers it so the view never throws.
- [2-L2] LOW. The settings block grows with ten rows plus rejections on a narrow screen; no limit is placed on the block (the reader already caps entries at ten).

## Not settled

Nothing needs an owner decision beyond the definition of ready's questions.
