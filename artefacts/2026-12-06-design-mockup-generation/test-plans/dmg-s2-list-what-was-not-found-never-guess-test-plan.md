## Test Plan: List what was not found, and never draw a guess

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s2-list-what-was-not-found-never-guess.md`
**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e1-approved-mockup-skeleton.md`
**Test plan author:** Claude (agent)
**Date:** 2026-12-07
**Test runner:** `npm test` (`scripts/run-all-tests.js`)

---

## Approach

Structural checks on `skills/design/SKILL.md` plus two recorded runs added to the dmg-s1 fixtures: one where the chosen option shows something the code did not (`recorded-run/`), and one where the input is too thin (`recorded-run-thin/`).

---

## AC (Acceptance Criterion) Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Unfound items listed before approval | 1 | 1 | — | Scenario 1 | — | 🟢 |
| AC2 | New behaviour flagged as needing a story | 1 | 1 | — | Scenario 1 | Untestable-by-nature | 🟡 |
| AC3 | Too little input: says what is missing and draws nothing | 1 | 1 | — | Scenario 2 | — | 🟢 |
| AC4 | Sample data shaped from artefacts and marked | 1 | 1 | — | Scenario 3 | — | 🟡 |
| AC5 | List saved with the approval, "none" when empty | 1 | 2 | — | Scenario 4 | — | 🟢 |
| AC6 | Supplying the missing part lets it continue | 1 | 1 | — | Scenario 2 | — | 🟢 |

---

## Coverage gaps

| Gap | AC | Gap type | Reason it cannot be fully automated | Handling |
|-----|----|----------|-------------------------------------|----------|
| Whether the list is complete, and whether an item is behaviour or layout | AC1, AC2, AC4 | Untestable-by-nature | Judgement against the code | Manual scenarios 1 and 3; the fixture plants one known invented behaviour that must appear |

---

## Test Data Strategy

**Source:** Fixtures
**PCI (Payment Card Industry)/sensitivity in scope:** No
**Availability:** Created by the coding agent with the dmg-s1 sample feature
**Owner:** Self-contained

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|------------------|-------|
| AC1, AC2 | A screen whose code has no "export" action, and a requested option that adds one | Fixtures | None | The planted item that must be listed and flagged |
| AC3, AC6 | A one-line description with no purpose, fields or action; then the missing answer | Fixtures | None | The answer is labelled scripted test input |
| AC5 | An approval where nothing was invented | Synthetic | None | For the "none" case |

---

## Unit Tests

In `tests/check-dmg-s2-not-found-list.js`. All fail today.

- **List before approval (AC1):** the skill section says to list each item not found in code or artefacts and not to record approval until the list has been shown
- **Flag behaviour (AC2):** it says to flag new behaviour as needing its own story
- **Refuse and ask (AC3):** it names the threshold (purpose, main data fields, main action), says to state what is missing and to draw nothing
- **Sample data (AC4):** it says sample data takes its shape from the user's artefacts, is marked on the list, and is all marked as invented when there are no artefacts to take a shape from
- **Saved with approval (AC5):** it says the list is saved with the approval, with an explicit "none"
- **Continue (AC6):** it says to continue once the missing part is supplied

---

## Integration Tests

- **Planted item is listed and flagged (AC1, AC2, AC4):** in `recorded-run/`, the list contains the export action flagged as needing a story, appears before the approval, and marks invented sample data
- **Thin input draws nothing (AC3):** in `recorded-run-thin/`, the first reply names what is missing, and no option text or `.html` file appears before the answer
- **Continues after the answer (AC6):** in the same run, options follow the answer
- **List saved (AC5):** the approval record in `recorded-run/` contains the list
- **Empty list says none (AC5):** a synthetic approval record with no items must contain "none"; the record checker rejects a record with the section missing or blank

---

## NFR (non-functional requirement) Tests

- **Security:** the saved list contains none of the strings planted as secrets in the fixture screen's code (assert only absence)
- **Audit:** covered by the saved-list test
- **Performance and accessibility:** none identified in the story

---

## Out of Scope for This Test Plan

- Defects found in the existing code (dmg-s12)
- Passing the list to the coding agent (dmg-s4)

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| A model may leave an invented item off the list | Judgement at run time | The person approving checks the list against the mock-up; Metric 3 (built screen matches the approved mock-up) catches what slips through |
