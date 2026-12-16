## Test Plan: A story cannot be marked branch complete without an inner loop record

**Story reference:** artefacts/2026-12-17-inner-loop-enforcement/stories/ils-s1.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-17

Tests go in `tests/check-ils-s1-inner-loop-record.js` (plain Node, run by `npm test`), written failing first, each with its own temporary repository folder. Existing branch-complete fixtures in `tests/check-gav-s1-gate-advance-validation.js` and `tests/check-cdg7-gate-advance.js` gain a plan and review file.

## AC Coverage

| AC | Test | Expected |
|----|------|----------|
| AC1 | Record with valid plan and review files | Gate passes |
| AC2 | Each of: no plan, no review, missing file, empty file, path with `..` leaving the repository, file not naming the story | Gate fails naming the step |
| AC3 | Plan recorded as skipped with a decisions file naming the story and step | Passes; output lists the skip |
| AC4 | Skip with no decisions file; with one naming another story | Fails |
| AC5 | Read the definition of ready template and skill | Both name the five steps and the skip rule |
| AC6 | Read the branch complete and implementation review skills | Record fields, gate command and saved review are named |
| AC7 | Run the pipeline state integrity check on the repository | 0 failures |

## Coverage gaps

None.

## Test Data Strategy

**Source:** Synthetic. **PCI/sensitivity in scope:** No.

## NFR Tests

- Security: the path test in AC2.
- Performance: time one gate run; under 2 seconds.

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| An agent can write a plan or review file with nothing real in it | The gate cannot judge content | The files are in the pull request for a person to read |
| Whether other tools write branch-complete records was not checked beyond the gate code | Not traced | Implementation plan searches the web interface before changing the gate |
