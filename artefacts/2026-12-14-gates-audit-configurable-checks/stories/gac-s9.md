**Superseded 2026-12-21 by gac-s9a and gac-s9b (re-read against what is built, split, and the real model run moved to its own owner-approved step; owner decision of 2026-12-21).**

## Story: Show each AI check's reliability and whether people have checked the judge

**Story ID:** gac-s9
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e3-current-evidence.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **see a check's detection rate, pass mark, date, model and number of runs, and whether the judge has been compared with people**,
So that **I can weigh the number instead of taking it on trust**.

## Benefit Linkage

**Metric moved:** Metric 3 (a person who did not build it can understand the view); Meta Metric 1 (the judge's scores can be cited)
**How:** It supplies the evidence and labels its limits.

## Architecture Constraints

- Design system: follows `DESIGN.md` including its 768px rule; the story sets `hasDesignSystemTrack: true`. Server-rendered through `renderShellWithNav`.
- MC-SEC-01 (mandatory security constraint): no user or tenant supplied text reaches the page unsanitised.
- MC-A11Y-01 and MC-A11Y-02: keyboard reachable; colour is never the only signal.

## Dependencies

- **Upstream:** gac-s8, gac-s3
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given a current result, When its panel is opened, Then detection rate, pass mark, run count, model and date are shown.

**AC2:** Given no human comparison exists, When a judge score is shown, Then it is labelled "not checked against people".

**AC3:** Given a labelled sample of at least 30 outputs, When agreement is computed, Then the agreement, sample size, labeller and date are saved and shown.

**AC4:** Given a result older than 90 days, or produced before the current model, test cases or rule changed, When it is shown after release, Then it is labelled old and the gate reads "uncovered".

**AC5:** Given outputs sampled from at least 5 skills, When the labeller records pass or fail for each, Then the judge's score is not shown until that label is saved.

## Out of Scope

- Choosing how to show run-to-run variation beyond run counts.
- Changing the judge model.

## NFRs

- **Performance:** Figures are read from the store, never computed on page open.
- **Security:** No prompt or output content with tenant data is shown.
- **Accessibility:** Figures are readable by a screen reader.
- **Audit:** Labelling records who and when.

## Complexity Rating

**Rating:** 2
**Scope stability:** Unstable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
