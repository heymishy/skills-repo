## Test Plan: The design colour check fails only on colours a change adds

**Story reference:** artefacts/2026-12-17-design-token-check-fix/stories/dtc-s1.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-17

Tests go in `tests/check-dtc-s1-design-token-base.js` (plain Node, run by `npm test`) and are written failing first. Each builds a throwaway git repository in a temporary folder.

## AC Coverage

| AC | Test | Expected |
|----|------|----------|
| AC1 | Base and current both hold one off-palette colour; run with --base | Exit 0; output counts 1 existing colour not counted |
| AC2 | Add a new off-palette value; separately add a second use of the existing one | Exit 1 each time, naming the value |
| AC3 | New file with an off-palette colour, absent from the base | Exit 1 |
| AC4 | A `//` comment with #1141; a style line using #1141 | Comment not reported; style line reported |
| AC5 | `--base nosuchref` and `--base --output=x` | Exit 1 with a message; no file written |
| AC6 | No --base on the same fixtures; run tests/check-design-tokens-scan.js and tests/check-h-design-gate.js | Today's findings apart from the comment; both pass |
| AC7 | Read skills/definition-of-ready/SKILL.md | The block names --base origin/master and the second run before the pull request |

## Coverage gaps

None.

## Test Data Strategy

**Source:** Synthetic. **PCI/sensitivity in scope:** No.

## NFR Tests

- Security: the AC5 test.
- Performance: time one run; under 5 seconds.

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The second run before the pull request is an instruction, not enforced | Making it run in CI is out of scope | The coding instructions of each user interface story name it |
| A colour moved from one file to another counts as added | The check compares one file | Accepted; it is reported and can be judged |
