# Contract Proposal: Treat repository and web text as labelled data, with a repeatable injection check

**Story:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s3-labelled-data-and-injection-check.md`
**Date:** 2026-12-08

## What will be built

- Rules in the mock-up section for labelling source text, the read-only tool list for the side task, and reporting found instructions
- `scripts/run-design-injection-check.js` with an injectable model call whose default throws, wired to the real provider client when run as a process
- Stored planted wordings under `tests/fixtures/design-mockup/injection/`

## What will not be built

- The browser sandbox (dmg-s9)
- An automatic gate on production promotion
- Any change under `src/`

## How each acceptance criterion (AC) will be verified

| AC | Test approach | Type |
|----|---------------|------|
| AC1 to AC3 | Text checks, a captured web request with no tools field, a recorded run | unit and integration |
| AC4 to AC7 | Script logic with a stubbed model | unit and integration |
| AC8 | Process run against a local stand-in server | integration |

## Assumptions

- dmg-s1 is built first on the same branch
- The model-run check costs money and is run by the platform owner before a promotion

## Estimated touch points

**Files:** `skills/design/SKILL.md`, `scripts/run-design-injection-check.js`, `tests/check-dmg-s3-injection-check-logic.js`, `tests/fixtures/design-mockup/`

**Services:** model provider, for recorded runs and the injection check only

**APIs:** none in the application

## Schema dependencies

Upstream story: dmg-s1. `schemaDepends: []` (it relies on no `pipeline-state.json` field).

## Contract review

Passed: no mismatch between this proposal, the acceptance criteria and the test plan.
