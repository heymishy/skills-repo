## Story: Make the definition-of-ready check see open HIGH review findings

**Story ID:** rll-s3
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e1.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **have check H7 fail when a HIGH review finding is still open**,
So that **no story passes definition of ready with an open HIGH finding, and a closed one can be recorded**.

## Benefit Linkage

**Metric moved:** Findings with a recorded outcome
**How:** It lets an outcome table hold a HIGH row without failing the check, which rll-s1 needs. It also fixes a present defect: H7 matches only a `| HIGH` table cell, so a HIGH finding written as the review report template writes it passes.

## Architecture Constraints

- ADR-011 (artefact-first): the change to `src/enforcement/cli-outer-loop.js` ships under this story, with tests written first, through a reviewed pull request.
- `governance/check-list.json` cites `cli-outer-loop.js` by line number; its citations are updated in the same change.
- The outcome table format is the one set in rll-s1.

## Dependencies

- **Upstream:** None. Matching by ID across runs relies on reports keeping original IDs, which rll-s1 requires; until then a renumbered finding in a story with an outcome table needs its own row.
- **Downstream:** rll-s1

## Acceptance Criteria

A story's runs are the files `[story-slug]-review-[N].md` in the folder of the review artefact the definition-of-ready names; the latest run is the one with the highest N. A HIGH finding is "listed" when it is a bullet with a bold ID under the HIGH findings heading, or a `| HIGH` table cell outside an outcome table.

**AC1:** Given no run of the story has an outcome table and the latest run lists a HIGH finding, When H7 runs, Then H7 fails and names each one.

**AC2:** Given no run has an outcome table and only an earlier run lists a HIGH finding, When H7 runs, Then that finding does not fail H7.

**AC3:** Given any run of the story has an outcome table, When H7 runs, Then every HIGH finding listed in any run needs a row for its ID, in any run, marked fixed, or declined with a name, date and reason, and H7 names each one that has none.

**AC4:** Given a HIGH finding whose row says deferred, or declined without a name, date or reason, When H7 runs, Then H7 fails.

**AC5:** Given a `| HIGH` table cell outside an outcome table, When H7 runs, Then H7 fails as it does today.

**AC6:** Given no run of the story lists a HIGH finding, or each HIGH section says none, When H7 runs, Then H7 passes.

**AC7:** Given the definition-of-ready names a file that does not match `[story-slug]-review-[N].md`, When H7 runs, Then it judges that file alone.

## Out of Scope

- HIGH findings written in formats other than the template bullet or a table cell.
- Declining a HIGH finding written only as a table cell: it has no ID to match, so it fails until the report is corrected.
- Re-checking stories that have already passed definition of ready.
- Proving that the named person made the decision.

## NFRs

- Audit: a failure message names the file and finding ID.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
