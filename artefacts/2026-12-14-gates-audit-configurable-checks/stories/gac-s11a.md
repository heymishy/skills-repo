## Story: Check a proposed change to the organisation's rule file before opening a pull request

**Defined 2026-12-22, replacing part of gac-s11 (superseded by gac-s11a and gac-s11b). Story only: reviewed in `review/gac-s11a-review-1.md`; no test plan or definition of ready yet.**

**Story ID:** gac-s11a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **paste the rule file I intend to propose and see what the platform would make of it (what would be in force, what would be rejected and why), before I open a pull request on my organisation's repository**,
So that **my organisation's approver reviews a change that already reads correctly and never one that is silently below a floor**.

## Benefit Linkage

**Metric moved:** Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** The owner's decision of 2026-12-21 makes a pull request on the organisation's own repository the approval. This story is the platform's part: it checks the proposal with the one shared reader, before the pull request, and says plainly that nothing takes effect until the merge.

## Architecture Constraints

- ADR-013: the proposal is read only by `interpretTenantRules` (gac-s18a for version 2). The page adds no interpretation.
- Read only. The platform writes nothing to the organisation's repository, opens no pull request, stores no proposal and records nothing (open question 2 in the report: whether the platform may ever write; recommendation, not in this story).
- Takes effect only after the merge to the default branch and the rule file cache refresh (at most 5 minutes, or the refresh control of gac-s10b2b2), because the web judges only the default branch (decisions of 2026-12-18); the page says so. Before the merge nothing runs, which is why the old "before approval it does not run" criterion holds with no code.
- Route: `POST /gates/rules/check`, behind `authGuard` and the CSRF guard; any signed-in person of the organisation who may open the gates view may use it (it changes nothing). The text is bounded to 10240 bytes before reading. The product is chosen as the gates view chooses it (tenant scoped; another tenant's product is 404).
- MC-SEC-01: the pasted text and every value from it are escaped; nothing from the proposal is logged.
- Design system: `DESIGN.md` including its 768px rule; server-rendered through `renderShellWithNav`; `hasDesignSystemTrack: true`. Layout criterion classified at definition of ready as an automated visual test.

## Dependencies

- **Upstream:** gac-s18a (version 2 reading), gac-s10c4a and gac-s10c4b (the settings block it sits beside), gac-s10b2b1 (the product choice).
- **Downstream:** gac-s11b, gac-s12.

## Acceptance Criteria

**AC1:** Given a pasted proposal, When it is checked, Then the page shows, in the same three columns as the settings block (platform, proposed, in force), every setting the proposal would change, and says `Nothing has changed. This takes effect only after a pull request with this file is merged to your repository's default branch and the rule file is refreshed.`

**AC2:** Given a proposed value below a platform floor or a proposed mode weaker than the platform's, When it is checked, Then it is shown as rejected with the floor stated (the same reasons as the reader gives) and the page says the platform value would apply.

**AC3:** Given a warns-only mode proposed to be switched to blocking, When it is checked, Then it is shown as a raise for this organisation only; and Given a proposal that sets a mode the platform has already made `block` back to `warn`, Then it is rejected as weaker than the platform.

**AC4:** Given a version 2 proposal with added checks or declared CI checks, When it is checked, Then each valid entry is listed as it would be read, each rejected entry with its setting, value and reason, and the page says that `schemaVersion` 2 is needed and that an older command line refuses a version 2 file.

**AC5:** Given a proposal that is malformed (not valid JSON, over 10240 bytes, a bad `schemaVersion`, a duplicate key), When it is checked, Then the page says it would be refused, with the reader's reason, and that the stage would be refused if it were merged.

**AC6:** Given a proposal that is valid, When it is checked, Then the page shows its hash (the same SHA-256 the results record) so the person can see it match the hash shown after the merge.

**AC7:** Given a person of another organisation or a product that is not the organisation's, When they post a check, Then the answer is 404 and nothing is read; and Given a missing CSRF token, Then the post is refused.

**AC8:** Given pasted text with markup or a script, When it is checked, Then it appears only as escaped text, and nothing is stored or logged.

**AC9:** Given widths of 320, 767, 768 and 1024 pixels, When the form and the result are shown, Then no part overflows the container and the layout follows `DESIGN.md`.

## Out of Scope

- Opening, merging or approving a pull request, and any write to the organisation's repository.
- Showing existing pull requests and approvers (gac-s11b).
- Editing AI criteria (gac-s12).
- Storing, versioning or sharing a proposal.

## NFRs

- **Performance:** answers within the reader's own time (no network call).
- **Security:** read only; CSRF guard; tenant isolation; escaped; size bounded.
- **Accessibility:** WCAG 2.1 AA; the form has a label and the result is reachable by keyboard.
- **Audit:** none by the platform (the pull request is the record, and every result records the file hash in force).

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable once owner question 2 (write access) is answered as recommended.

## Definition of Ready Pre-check

- [x] ACs are testable without ambiguity
- [x] Out of scope is declared (not "N/A")
- [x] Benefit linkage is written (not a technical dependency description)
- [x] Complexity rated
- [ ] No dependency on an incomplete upstream story (gac-s18a not built)
- [x] NFRs identified (or explicitly "None")
- [x] Human oversight level confirmed from parent epic
