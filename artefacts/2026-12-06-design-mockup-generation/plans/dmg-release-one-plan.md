# Implementation Plan: design mock-up release one (dmg-s1 to dmg-s3)

**Date:** 2026-12-08
**Branch:** `feat/dmg-release-one` (one draft pull request, because the three stories are released together)
**Note:** this plan was written after the first code was committed, so it records the order followed and what remains. The file list is the signed contracts' list plus the additions below.

## File map

| File | Responsibility | Story |
|------|----------------|-------|
| `skills/design/SKILL.md` | The mock-up step | dmg-s1, s2, s3 |
| `templates/design-mockup-shell.html` | The one place for the content security policy and widths | dmg-s1 |
| `scripts/check-mockup-file.js` | Checks a saved mock-up | dmg-s1 |
| `scripts/run-design-injection-check.js` | The repeated injection check | dmg-s3 |
| `tests/check-dmg-s1-*.js`, `s2`, `s3`, `tests/e2e/dmg-s1-standalone-mockup.spec.js` | Tests | all |
| `tests/fixtures/design-mockup/` | Sample feature, planted wordings, recorded runs | all |

## Additions beyond the signed contracts

- `.claude/agents/design-mockup-researcher.md` (web only) and `design-mockup-drawer.md` (read only). Claude Code cannot limit a side task's tools per call, so the allow-list in dmg-s3 AC2 needs them. They are not in the upstream sync paths, so a fork must copy them.
- `tests/e2e/capability-matrix.json`: the repository requires every browser spec to be listed. Added to the non-blocking `extended` lane.

## Tasks

1. Saved-file checker and template, tests first. Done.
2. Mock-up section in the design skill, with the not-found and labelled-data rules. Done.
3. Injection check script, planted wordings and agent definitions, tests first. Done.
4. Recorded design run on the sample feature, including the thin-input run. Waiting: the operator must agree to the two side-task agents, then judge and approve the options.
5. Verify: full test suite, the browser spec, the verification scripts, then open the draft pull request.
