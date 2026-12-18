# Apply an organisation's raised thresholds to the definition checks on the web — Implementation Plan

> **For agent execution:** single session, test first, in one pull request. No injectable adapter is introduced (the reader seams already exist from gac-s10b1a and are wired by gac-s10b1c2), so there is no wiring task in this story.

**Goal:** Make every test in the gac-s10c1a test plan pass with no scope beyond the story's 16 ACs (Acceptance Criteria).
**Branch:** `feature/gac-s10c1a`
**Worktree:** `.worktrees/gac-s10c1a`
**Test command:** `node tests/check-gac-s10c1a-web-thresholds.js`. The full suite is not run in this worktree (it makes git commits). Also run the suites that read what changes: `tests/check-gac-s1-check-list.js`, `tests/check-gac-s4-web-check-results.js`, `tests/check-gac-s10a2-platform-floors-and-validator-settings.js`, `tests/check-gac-s10b1a-resolve-tenant-rules.js`, `tests/check-gac-s10b1c1-confirm-refusal.js`, `tests/check-gac-s10b1c2-relay-wiring.js`, `tests/check-gac-s2-gates-view.js`, `tests/check-gac-s3-gate-panel.js`, `tests/check-gac-s7-eval-coverage.js`, `node scripts/check-gate-list.js`, `node scripts/check-journey-fixture-usage.js tests/check-gac-s10c1a-web-thresholds.js` and `node scripts/check-design-tokens.js <file> --base origin/master` on both changed source files.

## File map

```
Create:
  tests/check-gac-s10c1a-web-thresholds.js - the story's tests (requests built with tests/helpers/journey-fixture.js)
  tests/fixtures/gac-s10c-tenant-rules-raised.json - the organisation file, both minimums 4 (shared with gac-s10c1b)
  tests/fixtures/gac-s10c1a/ - story-a, story-b, definition-two-stories, definition-one-story, dor-story-a, dor-story-b, dor-no-header, test-plan-a, test-plan-b, review
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s10c1a-plan.md - this plan
Edit:
  src/web-ui/modules/gate-check-results.js - settingsForGate, thresholdSentence, the validate call, the notice sentence
  src/web-ui/routes/journey.js - the definition of ready refusal call passes the settings; the 422 page and JSON detail carry the sentence; the org_thresholds_not_applied event
  governance/check-list.json - 14 entries citing the changed journey.js line; the web notes of the definition and definition of ready gates
  tests/check-gac-s1-check-list.js - one pinned line (the expected text of the journey.js validator call) re-pointed
Read only: cli-outer-loop.js (validate with settings), platform-floors.js, tenant-rules.js, the frozen verdict fixture.
```

## Tasks

1. Write the fixtures and the test file; run it and see it fail (settings not handed over, no sentence, no event).
2. `gate-check-results.js`: `settingsForGate(gate, rules)` returns the one `rules.settings` object only for the definition and definition of ready gates and sets `rules.appliedToVerdict`; `runAndRecord` passes it as the fifth `validate` parameter (never `context`); `thresholdSentence(text, rules)` builds the sentence from the validator's own anchored failure texts and `rules.floors`; the outcome carries `orgSentence`, the session notice keeps it, `renderGateNotice` shows it inside the alert block. The board Advance path (`noticeData` without the session fields) does not carry it.
3. `journey.js` site 2: pass the same settings; append the sentence to the failure text used by both the 422 page and the JSON `detail`; log the event once when the validator's failure is the header-less H2 text.
4. Re-point the check list quotes and update the two web notes; re-point the one pinned line in the check list test.
5. Run the story file and the sibling suites; run the design token check; independent review with mutation checks.

## Decisions made while planning (not stated in the story)

- Settings are passed only for the two threshold gates (the story's "which gates" bullet); other stages are handed `undefined`, and `appliedToVerdict` stays false for them.
- The event is logged where the failure is seen at site 2, once per confirmation, by recognising the validator's header-less H2 text (which the validator emits only when the effective minimum is above the floor). It goes to the console as one JSON line through the existing rule file event logger.
- The sentence and the failure text are joined with a newline in the 422 page (inside the preformatted block) and in the JSON `detail`.
- `check-gac-s1-check-list.js` pins the journey.js validator call by a regular expression that stops at the first closing bracket; its expected string was re-pointed to the new call text (mechanical).
