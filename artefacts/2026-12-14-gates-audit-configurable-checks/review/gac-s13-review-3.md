# Review Report: Declare an organisation's CI checks and show them in the gates view — Run 3

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s13.md`
**Date:** 2026-12-22
**Numbering:** runs 1 and 2 (`review/gac-s13-review-1.md`, `gac-s13-review-2.md`) were of the draft before the format decision. This is run 3 of the story redefined on the `ciChecks` key.
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (the gates view route is not a journey, skills or journeys route; `routes/gates.js` is not edited)
**Checked against:** `spikes/gac-s18-spike.md` sections 4.3 (ciChecks), 4.5 and 5 (gac-s13), `gates-svg.js`, `gates-picture.js`, `gates-settings.js`, `routes/gates.js` (`renderGatesBody`, `stageItem`), `tests/e2e/gac-s10c4b-gates-settings-view.spec.js`, `decisions.md`.
**Outcome:** PASS (0 HIGH, 2 MEDIUM answered in the story and put to the owner, 3 LOW)

## HIGH findings

None.

## MEDIUM findings

- **[3-M1]** B — The old AC3 said a declared check "is not attached to a stage by a drawn line". The diagram (`gates-svg.js`) is a hand-laid drawing with fixed coordinates for a wide and a narrow form; drawing a new line to a stage for each declared check would mean new layout work for both forms and is not needed to meet the aim. The story reads "on the diagram" as the stage list and a separate group, and AC3 attaches a declared check to its stage by a text line `Declared guard: <name>`. Put to the owner as question 1 with a recommendation (accept text association now; draw lines later if asked).
- **[3-M2]** D — The story needs the resolver to carry `ciChecks` (gac-s18c AC1) and the reader (gac-s18a). To avoid a dependency on the whole of gac-s18c, the contract says the builder may take the resolver change from gac-s18c if it is merged first, and otherwise this story's branch waits; the stated merge order is gac-s18a then gac-s18c then this story. Recommended: keep that order (one place changes the resolver).

## LOW findings

- **[3-L1]** C — AC10 (nothing says passed, failed or verified) is checked by scanning the rendered block for a fixed word list (`pass`, `fail`, `verified`, `ok`, `running`) and by the absence of any status class; a word list is an approximation, acknowledged in the test plan.
- **[3-L2]** D — Both the settings block and `stageItem` change, and `stageItem` is also used by existing tests (`check-gac-s2-gates-view.js`, the gac-s2 visual snapshots). AC8 and the "re-run unchanged" list in the contract cover them; the gac-s2 snapshot spec is not run with a declared check, so the stored images stay valid.
- **[3-L3]** A — Matrix cells (Metric 2 and Metric 5 rows already list gac-s13) need no change.

## Verified claims

- The format table in the spike gives the declared check exactly `name`, `workflowFile`, `job`, `guards`, `description`, and the rule for the repeated pair; gac-s18a AC6 implements it, so this story does not restate the rejection rules, it shows them (AC4).
- A version 1 file's `ciChecks` key is listed by the reader as not recognised (gac-s18a AC3), so AC2 holds without code here.
- In states without a usable file the settings block shows the platform's own values and says the organisation's file is not in force (gac-s10c4b); AC5 adds that no declared block or guard line appears then, which is new behaviour of this story and is tested.

## Review diff

Runs 1 and 2 raised the format dependency; that is now resolved by the accepted spike. No finding of those runs remains open.
