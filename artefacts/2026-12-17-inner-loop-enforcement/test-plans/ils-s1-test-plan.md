## Test Plan: A story cannot be marked branch complete without its inner loop artefacts

**Story reference:** artefacts/2026-12-17-inner-loop-enforcement/stories/ils-s1.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-17

Tests go in `tests/check-ils-s1-inner-loop-record.js` (plain Node, run by `npm test`), written failing first, each with its own temporary repository folder. Existing branch-complete fixtures in `tests/check-gav-s1-gate-advance-validation.js` and `tests/check-cdg7-gate-advance.js` gain the artefact files.

## AC Coverage

| AC | Test | Expected |
|----|------|----------|
| AC1 | Fixture list of two artefacts; record with a valid file for each | Gate passes |
| AC2 | Each of: an artefact absent from the record, missing file, empty file, path with `..` leaving the repository, file not naming the story | Gate fails naming the artefact |
| AC3 | One artefact recorded as skipped with a decisions file naming the story and artefact | Passes; output lists the skip |
| AC4 | Skip with no decisions file; with one naming another story | Fails |
| AC5 | Read the definition of ready template and skill | Both refer to the inner loop, the list and the skip rule |
| AC6 | Read the branch complete skill and each skill the list names as producing an artefact | Record, gate command and saved file are named |
| AC7 | Run the pipeline state integrity check on the repository | 0 failures |
| AC8 | Add a third artefact to the fixture list and run the same record | Fails naming it |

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
| An agent can write an artefact file with nothing real in it | The gate cannot judge content | The files are in the pull request for a person to read |
| Whether other tools write branch-complete records was not checked beyond the gate code | Not traced | Implementation plan searches the web interface before changing the gate |
