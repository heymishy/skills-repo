# Contract Proposal: List what was not found, and never draw a guess

**Story:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s2-list-what-was-not-found-never-guess.md`
**Date:** 2026-12-08

## What will be built

- Rules in the mock-up section of `skills/design/SKILL.md` for the not-found list, the refusal when input is too thin, and sample-data marking
- A second recorded run for thin input, and one planted invented behaviour in the first

## What will not be built

- Listing defects in existing code (dmg-s12)
- An automatic check that the list is complete

## How each acceptance criterion (AC) will be verified

| AC | Test approach | Type |
|----|---------------|------|
| AC1 to AC6 | Text checks on the skill section | unit |
| AC1 to AC6 | Checks on `recorded-run/`, `recorded-run-thin/` and a synthetic empty record | integration |

## Assumptions

- dmg-s1 is built first on the same branch

## Estimated touch points

**Files:** `skills/design/SKILL.md`, `tests/check-dmg-s2-not-found-list.js`, `tests/fixtures/design-mockup/`

**Services:** model provider, for recorded runs and the injection check only

**APIs:** none in the application

## Schema dependencies

Upstream story: dmg-s1. `schemaDepends: []` (it relies on no `pipeline-state.json` field).

## Contract review

Passed: no mismatch between this proposal, the acceptance criteria and the test plan.
