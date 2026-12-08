# Contract Proposal: Take a described screen to an approved mock-up with a standalone preview

**Story:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s1-described-screen-to-approved-mockup.md`
**Date:** 2026-12-08

## What will be built

- A mock-up section in `skills/design/SKILL.md` covering AC1 to AC12
- `templates/design-mockup-shell.html`: the one place holding the content security policy and the list of widths
- `scripts/check-mockup-file.js`: checks one saved mock-up for the policy, the declared widths and outside addresses
- A sample feature and one recorded run under `tests/fixtures/design-mockup/`

## What will not be built

- Any change under `src/` (the web UI preview is release two)
- The light run, how the step is offered, passing the mock-up to stories (dmg-s6, dmg-s7, dmg-s4)
- Shipping `templates/` in the web application image; release two must do that before the pane can read the template

## How each acceptance criterion (AC) will be verified

| AC | Test approach | Type |
|----|---------------|------|
| AC1 to AC10 | Text checks on the skill section, plus checks on the recorded run | unit and integration |
| AC6 width views, AC11 no request | `tests/e2e/dmg-s1-standalone-mockup.spec.js` | E2E |
| AC11 file rules | `checkMockupFile` with good and bad inputs | unit |
| AC12 | Text check on the skill section; scenario 10 on staging | unit and manual |

## Assumptions

- The recorded run needs one real full run, about 200,000 tokens
- A person answers the questions in that run; where they do not, the answers are labelled scripted test input and no approval is presented as a person's

## Estimated touch points

**Files:** `skills/design/SKILL.md`, `templates/design-mockup-shell.html`, `scripts/check-mockup-file.js`, `tests/check-dmg-s1-design-mockup-skill.js`, `tests/e2e/dmg-s1-standalone-mockup.spec.js`, `tests/fixtures/design-mockup/`

**Services:** model provider, for recorded runs and the injection check only

**APIs:** none in the application

## Contract review

Passed: no mismatch between this proposal, the acceptance criteria and the test plan.
