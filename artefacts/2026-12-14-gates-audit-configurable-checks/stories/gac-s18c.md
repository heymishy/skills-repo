## Story: Run an organisation's added checks when a stage is confirmed on the web, record each result, and refuse the move on when a blocking one fails

**Defined 2026-12-22 from the owner-accepted format of `spikes/gac-s18-spike.md` (sections 4.6, 4.7 and 4.9). Third of five stories that replace gac-s18.**

**Story ID:** gac-s18c
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** false

## User Story

As a **sceptical lead engineer**,
I want to **have my organisation's added checks run with the platform checks when someone confirms a stage, saved with the same record as the platform's, and able to stop the move on when I have set them to block**,
So that **our own standards are enforced and evidenced in the same place as the platform's**.

## Benefit Linkage

**Metric moved:** Metric 5 (tenants use the configurability); Metric 2 (the diagram matches what actually runs)
**How:** It is the first time something the organisation wrote changes what happens at a confirmation, and every such result is recorded with the hash of the file in force.

## Architecture Constraints

- ADR-013: the checks are judged only by `evaluateAddedChecks` of gac-s18b, called from the web confirm path after the platform validator. `src/enforcement/cli-outer-loop.js` is not edited, so the rule version recorded with every result and the frozen verdict fixture of gac-s10a2 do not change.
- ADR-012: results are saved through the existing results store (`gate-check-results.js`, gac-s4) in the same single multi-row insert as the platform's results of that run, so a run is saved whole or not at all. No new table or column: `check_id` holds `org-check:<name>`, `mode` holds the check's own mode, and the four rule file columns of gac-s10b2a are set as for every row of the run.
- Disk canonicity: the artefact judged is the file the platform checks read, `absPath`, read from disk once by the confirm path after the artefact is written; nothing else is read (spike open question 4).
- The resolver (`src/web-ui/modules/tenant-rules.js`) carries `addedChecks` and `ciChecks` from the interpreted file: arrays in state `file`, empty arrays in every other state. A fault in either list never changes another state.
- An added check can only add: a failing added check adds a failure to the run; nothing changes a platform result. A `warn` failure never blocks, whatever the stage's mode is; a `block` failure blocks on the web at every stage (product constraint 2: strictness only). The web is the only surface that blocks; the command line and CI are gac-s18e.
- The existing refusal wording and shape are kept (`validation-failed`, status 422, "The stage is already recorded as complete; this refusal stops the move on to the next stage."), so every caller of the confirm route (the page, the board's Advance relay, scripts) handles it as it does a platform block.
- `src/web-ui/routes/journey.js` is cited line by line by 14 entries of `governance/check-list.json`. The edit to it is kept to one helper call and one refusal block, and the same commit refreshes the cited line numbers so `node scripts/check-gate-list.js` still exits 0 (CLAUDE.md: keep the check list true). An added check's refusal is the organisation's, so it is not itself an entry of the platform list.
- No new injectable adapter. The existing store adapter keeps its unwired throw (CLAUDE.md D37) and its production wiring; the test asserts the real resolver and the real `runAndRecord` together, with only the reader and the store doubled (a differentiating outcome: two organisations with different added checks record different rows).
- MC-SEC-01: names, messages and text are escaped wherever they reach a page (the gate notice); no value from the file is logged.

## Dependencies

- **Upstream:** gac-s18a (the interpreted lists), gac-s18b (the judge), gac-s4, gac-s10b1a, gac-s10b2a, gac-s10b1c1 (the refusal route), gac-s21 (`runAndRecord` needs rules).
- **Downstream:** gac-s18d (shows them), gac-s11 AC6.
- **Merge first:** gac-s18a and gac-s18b.

## Acceptance Criteria

**AC1:** Given the resolved rules of a product, When the resolver returns in any state, Then it carries `addedChecks` and `ciChecks`: the interpreted arrays when the state is `file` and empty arrays otherwise, and a test through the real resolver and cache (reader double) shows two organisations with different files get different arrays.

**AC2:** Given a state `file` with schema version 2 and added checks for the stage being confirmed, When the stage is confirmed, Then the platform checks run as today, each added check of that stage is judged against the confirmed artefact, and all the rows of the run are saved in one insert with the added checks' `check_id` `org-check:<name>`, result `pass`, `fail` or `not-run` (the platform's own word for a check that did not run), the check's own mode, and the same rule file hash, state and applied settings as the platform rows.

**AC3:** Given any other situation (no file, a version 1 file, a file with no added checks, a different stage, an unreadable or malformed file, a product with no repository, test mode, or a stage with no code check), When a stage is confirmed, Then no added check is judged and the rows, the notice, the refusal and the recorded rule version are exactly those of before this story (a regression test compares a run on the unchanged code with a run on the new code for each case).

**AC4:** Given an added check in `warn` mode fails, When the stage is confirmed, Then the move is not refused, the failure is saved, and the gate notice lists it under its own line `Your organisation's check <name> did not pass: <message>` apart from the platform's failures, with the name and message escaped; a stage whose platform mode is `block` still blocks only for platform failures.

**AC5:** Given an added check in `block` mode fails, When the stage is confirmed at any of the five stages including definition of ready, Then the results are saved first and the move is refused with status 422 and error `validation-failed`, the mode `block`, the existing sentence, the failing check's name and message, and `source` `organisation-check`; a page request gets the same refusal page style as the platform's; the stage stays recorded as complete.

**AC6:** Given a platform check fails and every added check passes, When the stage is confirmed, Then the platform failure's warning or refusal is exactly what it was; and Given an added check fails in `warn` mode on a stage whose platform checks all pass, Then the stage is not refused.

**AC7:** Given the artefact file cannot be read or is over 1 MB, When added checks are judged, Then each is saved as `not-run` with its reason, shown in the notice as `not judged`, and never blocks or fails; a validator error of the platform's own is unchanged.

**AC8:** Given rejected entries in the file, When the results are saved, Then the stored applied settings hold each rejection's setting, reason and given value (cut to 100 characters), except that the given value of a rejection whose setting ends `.message` or `.description` is stored as null (as for the note), and no entry's `message`, `text` or `description` is stored anywhere else.

**AC9:** Given two organisations, When each confirms a stage, Then only its own added checks run, are saved and appear in its notice and refusal.

**AC10:** Given a store that cannot save, When added checks were judged, Then the existing `Not recorded` notice appears, nothing is lost silently, and a `block` failure still refuses the move.

**AC11:** Given ten added checks and an artefact of 1 MB, When a stage is confirmed, Then the added checks add under 1 second to the confirmation.

## Out of Scope

- Reading the file (gac-s18a); the four types (gac-s18b); the gates view (gac-s18d); command line and CI lines (gac-s18e).
- Proposing or approving a change to the file (gac-s11).
- Showing declared CI checks (gac-s13) or comparing them with GitHub (gac-s14).
- Any new table, column or migration; any change to `cli-outer-loop.js`.

## NFRs

- **Performance:** AC11.
- **Security:** nothing from the file is run; tenant isolation tested; text escaped; no value logged.
- **Accessibility:** the added check line in the notice is text, not colour alone.
- **Audit:** each result carries the file hash in force and the check's own mode.

## Complexity Rating

**Rating:** 3
**Reason:** It changes the confirm path, the store row building and the notice, and the refusal must hold at all five stages including definition of ready, which has its own separate refusal route.
**Scope stability:** Stable

## Definition of Ready Pre-check

- [x] ACs are testable without ambiguity
- [x] Out of scope is declared (not "N/A")
- [x] Benefit linkage is written (not a technical dependency description)
- [x] Complexity rated
- [x] No dependency on an incomplete upstream story
- [x] NFRs identified (or explicitly "None")
- [x] Human oversight level confirmed from parent epic
