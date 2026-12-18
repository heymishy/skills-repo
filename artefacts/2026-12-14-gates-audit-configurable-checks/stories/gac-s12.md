## Story: Edit an AI check's criteria only with passing test cases and an approver

**Story ID:** gac-s12
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **change what an AI verdict is asked to check, and have it take effect only if it scores at least as well as the default**,
So that **our edit cannot quietly weaken a check**.

## Benefit Linkage

**Metric moved:** Metric 5 (tenants use the configurability); Meta Metric 3 (a tenant's edit can be scored fairly); Tier 3 metric (no model-judged edit takes effect without an approver and passing test cases)
**How:** It tests whether an edit can be scored fairly and blocks those that fail.

## Architecture Constraints

- Product constraints 3 and 4: no automated agent applies an edit; a named human approves.
- Constraint 15: criteria are written as outcomes.
- Model keys from the secrets store (constraint 12).
- MC-SEC-01: tenant criteria text is untrusted input, both on the page and in the model prompt.

## Dependencies

- **Upstream:** gac-s11, gac-s7, gac-s8, gac-s10b1a and gac-s10b1b (the shared rule file reader and cache; an editor reads the raw text so a malformed file cannot block its own repair)
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given an edited criterion, When its test cases score below the default on the same cases, Then it does not take effect and the scores are shown.

**AC2:** Given an edit that passes and is approved by the named approver, When applied, Then it is versioned with its test result and hash.

**AC3:** Given an edit to a check with no test cases, When it is submitted, Then it cannot take effect and says why.

**AC4:** Given five prepared edits, three that tighten and two that weaken, When they are scored against a stand-in model in tests, Then both weakening edits are rejected.

**AC5:** Given an edit to AI criteria, When it arrives by any route other than the signed-in approval action of the named approver, including a programmatic or token request, Then it is not applied, and the attempt is recorded.

**AC6:** Given criteria text containing markup or instructions to the judge to pass, When it is scored or shown, Then it is displayed as plain text, is passed to the model as labelled data, and cannot change the scoring instructions.

**AC7:** Given the story is otherwise complete, When the platform owner runs the five prepared edits on a real model, Then the dated scores are saved and recorded at definition of done, and Meta Metric 3 is not claimed from stand-in results.

**AC8:** Given the named approver is also the person who proposed the change, When they approve it, Then it takes effect and both the record and the view show "approved by the person who proposed it".

## Out of Scope

- Writing new test cases from the web interface.
- Editing criteria on the command line.

## NFRs

- **Performance:** Scoring runs outside the web request.
- **Security:** Approver identity verified; no keys in logs.
- **Accessibility:** WCAG 2.1 AA.
- **Audit:** Each attempt and outcome is recorded.

## Complexity Rating

**Rating:** 3
**Scope stability:** Unstable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
