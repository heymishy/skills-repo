## Story: Show proposed changes to the rule file and who approved them, read from GitHub

**Defined 2026-12-22, replacing part of gac-s11 (superseded by gac-s11a and gac-s11b). Story only: reviewed in `review/gac-s11b-review-1.md`; no test plan or definition of ready yet. Not ready to build until the owner answers questions 1 and 3 of the report.**

**Story ID:** gac-s11b
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **see, in the gates view, the open pull requests that change my organisation's rule file, what each would change, and who has approved or merged it, as GitHub records it**,
So that **I can tell a proposed change from one in force, and see who agreed, without a second approval system**.

## Benefit Linkage

**Metric moved:** Metric 5 (tenants use the configurability); Metric 2 (the diagram matches what actually runs)
**How:** With approval held in GitHub, the view's job is to show the proposed change and its approvers faithfully, apart from what is in force.

## Architecture Constraints

- ADR-012: GitHub access sits behind a new injectable adapter, `readRuleFilePullRequests({ owner, repo, token, deadline })`, in `src/web-ui/adapters/`, following `tenant-rules-reader.js`. CLAUDE.md D37: the unwired stub throws; the production wiring in `server.js` is its own task and its own acceptance criterion; the wiring test asserts a differentiating outcome (two pull requests with different approvers come back as two different rows), and mock payloads are shaped like GitHub's real list-pulls and list-reviews responses read from the live wiring.
- Credential: the signed-in person's own token through the repository path adapter, exactly as the rule file reader (ADR-020; the owner's decision of 2026-12-21 to reuse the connected repository access). No new secret. It can see only what that access can see; a private repository and an organisation approval restriction are untested (stated in the view).
- Read only: no write to GitHub. At most one read per organisation per product every 5 minutes, with the rule file cache's deadline pattern; no page waits on a live call beyond the existing 1.5 second deadline.
- The proposed file is read from the pull request's head and interpreted by `interpretTenantRules` (ADR-013) only to show what would change; it is never used for any verdict. Only pull requests that change `governance/tenant-rules.json` are listed, at most 10, newest first.
- The approver is whoever GitHub shows as an approving reviewer of the pull request; the platform decides nothing.
- MC-SEC-01: titles, logins and file text escaped; no value logged.
- Design system: `DESIGN.md` including 768px; `hasDesignSystemTrack: true`; layout classified as an automated visual test.

## Dependencies

- **Upstream:** gac-s11a (the comparison display), gac-s18a, gac-s10b1a (the adapter pattern), gac-s10c4a, gac-s10c4b.
- **Downstream:** gac-s12 (shares the display).

## Acceptance Criteria

**AC1:** Given open pull requests that change the rule file, When the view is opened, Then a block `Proposed changes (not in force)` lists each with its number, title, author, state, the people who approved and the people who asked for changes, as GitHub records them, each marked `proposed, not in force`. A reviewer counts as an approver only when their latest review that is not dismissed is an approval; a later request for changes by the same reviewer removes the approval.

**AC2:** Given a listed pull request, When it is shown, Then the settings it would change are shown beside what is in force, using the reader on the file at the pull request's head, with rejections listed and the sentence that it applies only after the merge.

**AC3:** Given a merged pull request that changed the file, When the view is opened, Then the last merged change is shown with who merged it and who approved it; and Given the person who merged it is also its author with no approval from anyone else, Then the view says `merged by the person who proposed it, with no approval recorded`.

**AC4:** Given the hash now in force, When a merged pull request is shown, Then the view says whether its file hash is the one in force.

**AC5:** Given GitHub cannot be reached, the repository is not readable by this person, or the token has no access, When the view is opened, Then the block says proposed changes could not be read, the rest of the view is unchanged, and no stale list is shown as current.

**AC6:** Given a read less than 5 minutes ago, When the view is opened again, Then no new call is made, and the age of the list is shown.

**AC7:** Given the adapter, When it is unwired, Then it throws; and Given the production server, Then it is wired to the real implementation and a test shows two pull requests with different approvers returned as two different rows.

**AC8:** Given another organisation's product, When its pull requests are requested, Then nothing is read (404) and no organisation sees another's list.

**AC9:** Given hostile text in a title or login, When it is shown, Then it is escaped.

**AC10:** Given widths of 320, 767, 768 and 1024 pixels, When the block is shown with ten long rows, Then nothing overflows and the layout follows `DESIGN.md`.

## Out of Scope

- Approving, merging, commenting or opening a pull request from the platform (no write; the owner's decision).
- Applying a change: the merge does that, and the existing cache refresh picks it up.
- Other repositories, other branches, and platforms other than GitHub.
- Checking a draft before a pull request (gac-s11a).

## NFRs

- **Performance:** no page waits more than the existing deadline; one read per 5 minutes.
- **Security:** read only, the person's own token, never logged; tenant isolation tested.
- **Accessibility:** WCAG 2.1 AA; states are text.
- **Audit:** the record is GitHub's; the view shows the hash in force.

## Complexity Rating

**Rating:** 3
**Scope stability:** Unstable until the owner answers question 1 (which token and what it can see) and question 3 (what "approver" means when the repository has no required reviewers).

## Definition of Ready Pre-check

- [x] ACs are testable without ambiguity
- [x] Out of scope is declared (not "N/A")
- [x] Benefit linkage is written (not a technical dependency description)
- [x] Complexity rated
- [ ] No dependency on an incomplete upstream story (gac-s11a and gac-s18a not built)
- [x] NFRs identified (or explicitly "None")
- [x] Human oversight level confirmed from parent epic
