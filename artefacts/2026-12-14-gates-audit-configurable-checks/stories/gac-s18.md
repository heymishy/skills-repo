**Superseded 2026-12-22 by gac-s18a (read version 2 of the rule file), gac-s18b (judge the four check types and reserve the identifier prefix), gac-s18c (run, record and refuse on the web), gac-s18d (show the organisation's added checks in the gates view) and gac-s18e (advisory lines on the command line and in continuous integration). The split follows open question 11 of `spikes/gac-s18-spike.md`, accepted by the owner on 2026-12-21 (decisions.md). The text below is kept for history only and is not to be built.**

## Story: Run a check an organisation has added, alongside the platform checks, labelled as the organisation's

**Placeholder, not ready for a test plan (decision 2026-12-18).**

### What must be decided first

- A version 2 file format decision, owned by a decision story or spike named `gac-s18-spike` (not yet created; it must exist, with the owner's approval step, before this story can be tested or built). It must settle the format of a check described as data, never code from the file.
- The mode of an added check: whether it warns or blocks, who sets that, and how it interacts with the warn then block rule.
- The limits on what a data-described check may do: the fixed, reviewed set of check types, what a check may read, and that it can only add requirements.
- How added checks merge with the static platform check list (`governance/check-list.json`) so the view and the results store show both without an added check shadowing a platform one.

The acceptance criteria below are drafts and are not reviewed.

**Story ID:** gac-s18
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **add a check of my own in my organisation's rule file and see it run with the platform checks**,
So that **our own standards are enforced in the same place, and nobody mistakes them for the platform's**.

## Benefit Linkage

**Metric moved:** Metric 5 (tenants use the configurability); Metric 2 (the diagram matches what actually runs)
**How:** Adding a check is half of the configurability the discovery promises (tighten or add); version 1 of the file only tightens.

## Architecture Constraints

- **Format decision needed first:** version 1 of the rule file (`reference/tenant-rules-format.md`) has no way to describe a check. Before this story can be built, a version 2 of the format must be designed, approved by the owner and recorded in `decisions.md`: what a check may be (data the shared function interprets, never code from the file), how it is named, and how it stays within the platform floors. Until then this story is Unstable and is not ready for a test plan.
- ADR-013 (architecture decision record 13): added checks run only in the shared governance package; no surface runs code from an organisation's repository. A check described by data is interpreted by a fixed, reviewed set of check types.
- ADR-012: the file is read through the gac-s10b1a adapter; results are saved through the gac-s4 results store with a check identifier carrying the organisation's prefix so it cannot shadow a platform check.
- An added check can only add requirements; it never replaces, disables or weakens a platform check (product constraint 2, floors cannot be weakened).
- Product constraint 5: the file hash in force is recorded with each result.
- Design system: the label in the view follows `DESIGN.md`; `hasDesignSystemTrack: true`.
- Tenant isolation, path and input validation and escaping as in gac-s10b1a (MC-SEC-01, the mandatory security constraint on unsanitised text).

## Dependencies

- **Upstream:** gac-s10c1a, gac-s10c4a and gac-s10b1a, and the version 2 format decision recorded in `decisions.md`
- **Downstream:** gac-s11 (acceptance criterion 6, added checks)

## Acceptance Criteria

**AC1:** Given an organisation rule file that adds a check, When a stage is confirmed, Then the added check runs with the platform checks and its result is saved with the organisation's check identifier.

**AC2:** Given the gates view, When an added check is listed, Then it is labelled as the organisation's, separate from the platform's checks.

**AC3:** Given an added check whose name matches a platform check, When the file is read, Then it is rejected and the platform check is unaffected.

**AC4:** Given an added check of a kind the platform does not support, or a malformed one, When the file is read, Then that check alone is rejected with a reason and the rest of the file applies.

**AC5:** Given an added check fails at a stage in warns-only mode, When the stage is confirmed, Then the failure is shown and saved and the person can continue; in blocking mode it is refused.

**AC6:** Given two organisations, When each confirms a stage, Then only its own added checks run and appear.

## Out of Scope

- Defining the version 2 format (a prior decision, not this story).
- Editing or approving an added check from the web interface (gac-s11 AC6).
- Running any code from an organisation's repository.

## NFRs

- **Performance:** Added checks together add under 1 second to stage confirmation.
- **Security:** Checks are data only; tenant isolation tested; text escaped.
- **Accessibility:** The label is text, not colour alone.
- **Audit:** Each added check's result carries the file hash in force.

## Complexity Rating

**Rating:** 3
**Reason:** It needs a new file format version and a safe way to run organisation-described checks.
**Scope stability:** Unstable (the file format needs a version 2 decision recorded before it can be built)

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
