# Review Report: Check a proposed change to the organisation's rule file before opening a pull request — Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11a.md`
**Date:** 2026-12-22
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F — N/A (a gates view route, not a journey route) / G, H — N/A
**Checked against:** the superseded `stories/gac-s11.md` (its seven criteria), `decisions.md` (the approval decision and the spike decision of 2026-12-21), `src/web-ui/routes/gates.js` (`handlePostRulesRefresh`, CSRF and 404 conventions), `src/web-ui/modules/gates-settings.js`, `src/enforcement/tenant-rules.js`, `spikes/gac-s18-spike.md` section 5 (AC6 of gac-s11).
**Outcome:** PASS (0 HIGH, 3 MEDIUM, 2 LOW)

## Coverage of the old gac-s11 criteria

| Old criterion | Where it went |
|---|---|
| AC1 shows as proposed, not applied until the approver signs off | gac-s11a AC1 (nothing changes until the merge) and gac-s11b AC1 (proposed, not in force) |
| AC2 below the floor refused with the floor stated | gac-s11a AC2 |
| AC3 approval writes a new versioned file and names the approver | dropped as a platform action (the merge writes the file; GitHub names the approver, gac-s11b AC3) |
| AC4 a non-approver cannot approve | dropped: the platform has no approve control; GitHub enforces reviewers |
| AC5 warn to block for one tenant only, not back after the platform switches it | gac-s11a AC3 (the reader already rejects a weaker mode) |
| AC6 an added check proposed, approved, runs from the next confirmation | gac-s11a AC4 (validated as a proposal) plus the rule that a branch does not run because the web judges only the default branch |
| AC7 approver is the proposer | gac-s11b AC3 (reworded to merged by the proposer with no approval recorded) |

## MEDIUM findings

- **[1-M1]** D — The route is a new POST. The refresh route (`handlePostRulesRefresh`) shows the pattern: CSRF guard first, product chosen tenant scoped, 404 for another tenant's product. AC7 pins these; the contract must name `routes/gates.js` and the route registration in `server.js` as touchpoints.
- **[1-M2]** C — The size bound (10240 bytes) must be enforced before the text is read, and by the body parser limit, so a large paste is refused with a fixed message; the test plan covers a 10241 byte paste (the reader's own malformed case).
- **[1-M3]** B — "Any signed-in person may check" differs from the old story (only an approver). It is safe because nothing is written or stored; put to the owner as a question.

## LOW findings

- **[1-L1]** A — Metric matrix: gac-s11a and gac-s11b replace gac-s11 in the Metric 5 row (orchestrator).
- **[1-L2]** C — AC1 reuses the three columns of gac-s10c4a; the builder reads the built `buildSettingsView`, not the story.

## Not settled (owner questions in the report)

Whether the platform may ever write to the organisation's repository (this story assumes it never does); recommended: no write in this version.
