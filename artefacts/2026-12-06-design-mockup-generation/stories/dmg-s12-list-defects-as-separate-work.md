## Story: List defects found in the existing screen as separate work

**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e4-follow-ups.md`
**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (item 15)
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`

## User Story

As a **platform owner reviewing a design**,
I want **defects the step notices in the existing screen's code to be listed and tracked as separate work, not folded into the design**,
So that **the approved mock-up stays a design and the defects are not lost, which protects Metric 3 (built screen matches the approved mock-up)**.

## Benefit Linkage

**Metric moved:** Metric 3 (built screen matches the approved mock-up).
**How:** the customer journeys trial found a real account-isolation defect while reading the code. Folding such a finding into a mock-up would make the built screen differ from it, or hide the defect. Listing it keeps both honest.

## Architecture Constraints

- ADR-027 and ADR-011 as for dmg-s1.
- The existing deferral mechanism (`scripts/register-deferral.js` and `workspace/incidents.json`) is reused for tracking, rather than a second list (ADR-028).
- A security finding is reported to the platform owner directly and not written into a public artefact until it is fixed.
- Verification of skill behaviour (decision of 2026-12-07 in `decisions.md`): a recorded fixture run of the step against one small sample feature, checked against a short checklist of expected outputs, plus a structural check on the skill text like the existing skill-contract checks.

## Dependencies

- **Upstream:** dmg-s1 and dmg-s2.
- **Downstream:** none.

## Acceptance Criteria

**AC1:** Given the step reads the existing screen's code and notices a defect, When it reports, Then the defect is listed separately from the design, with where it was seen and why it looks wrong.

**AC2:** Given a listed defect, When the person chooses to track it, Then it is recorded through the existing deferral mechanism and linked to the feature.

**AC3:** Given a defect the step judges to be a security matter, When it is found, Then it is reported to the person immediately in chat, it is never recorded through the deferral mechanism, its details go only to a private note outside the repository or a private security advisory, and the saved artefacts hold only an identifier.

**AC4:** Given a mock-up is approved with defects listed and not fixed, When the approval is saved, Then the list is saved with it and the mock-up does not claim to fix them.

**AC5:** Given the platform owner marks a security defect fixed, When it is marked, Then the identifier in the saved artefacts is replaced by the details.

## Out of Scope

- Fixing the defects.
- A scan of the whole codebase. The step reports only what it sees while reading the screen it was asked about.

## NFRs

- **Performance:** None identified.
- **Security:** AC3 is the requirement.
- **Accessibility:** None identified.
- **Audit:** each tracked defect has a record linked to the feature.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable
