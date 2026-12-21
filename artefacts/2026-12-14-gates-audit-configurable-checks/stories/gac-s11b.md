## Story: Show proposed changes to the rule file and who approved them, read from GitHub

**Defined 2026-12-22, replacing part of gac-s11 (superseded by gac-s11a and gac-s11b). Reviewed in `review/gac-s11b-review-1.md` (run 1) and `review/gac-s11b-review-2.md` (run 2, after the owner's decisions of 2026-12-22 answered the two open questions). Test plan, verification script and an unsigned definition of ready written 2026-12-22. Kept as one story (11 criteria, one test file) rather than split; see the definition of ready.**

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

- Owner decisions of 2026-12-22 (`decisions.md`): approval of an organisation's rule edits is a pull request on the organisation's own repository; the platform does not write to that repository in this version (no pull request opened or approved, no required status check); pull requests and approvers are read with the signed-in person's own token, as the rule file reader reads, with a visible message when they cannot be read; the platform only displays approvers and enforces nothing (the organisation's own required-reviewer settings enforce); a merge by the proposer with no approval recorded is shown as `merged by the person who proposed it, with no approval recorded`.
- ADR-012: GitHub access sits behind a new injectable adapter `src/web-ui/adapters/rule-file-pull-requests.js` exporting `readRuleFilePullRequests({ owner, repo, token, deadline })`, following `tenant-rules-reader.js`. The repository path adapter reads only repository contents and GitHub's list of pull requests cannot be filtered by path, so the adapter makes two requests to GitHub's GraphQL endpoint through one injectable transport (`setPostGraphql`, unwired stub throws), with the person's own token (`req.session.accessToken`, the `repo` scope the sign-in already asks for). The recorded shapes of both answers are in `reference/gac-s11b-github-response-shapes.md`; test doubles are copied from it.
- CLAUDE.md D37: the unwired stub throws (`Adapter not wired: ...`); the production wiring in `src/web-ui/modules/tenant-rules-wiring.js` (called by `server.js` outside test mode) is its own task and its own acceptance criterion (AC8); the wiring test asserts a differentiating outcome (two pull requests with different approvers come back as two different rows) through the real parsing code, with mock payloads shaped like the recorded answers.
- Read only: no write to GitHub, no mutation in any query. The path `governance/tenant-rules.json` is a constant of the adapter, never taken from a request; commit ids placed in the second request are checked to be 40 hexadecimal characters.
- Time and cost: one uncached read is one deadline of 1500 ms across both requests; at most one read per person per product every 5 minutes (a cache keyed by tenant, product and signed-in login; it is per person, not per organisation, so a person who has lost access to a private repository cannot be served another person's list). Only a completed read is cached; a failure is never cached and never replaces an entry. The page makes this read in parallel with the rule file read, so a cold page waits for the slower of the two, not the sum.
- What is listed: open pull requests, newest updated first, from the newest 30 open pull requests read; of those, only ones whose changed files include `governance/tenant-rules.json`, at most 10; plus the one newest change to the file on the default branch with the pull requests it came through. A pull request of more than 100 changed files has only its first 100 checked, and the view says so (it never says no pull request changes the file for one it could not fully check).
- The proposed file is the file at the pull request's head commit, read by `interpretTenantRules` (ADR-013) through the shared comparison display of gac-s11a (`gates-proposal.js`) only to show what would change; it is never used for any verdict.
- The approver is whoever GitHub records as an approving reviewer; the platform decides nothing. For each reviewer, only reviews whose state is `APPROVED`, `CHANGES_REQUESTED` or `DISMISSED` count, newest `submittedAt` decides: `APPROVED` makes them an approver, `CHANGES_REQUESTED` makes them a person who asked for changes, `DISMISSED` makes them neither. `COMMENTED` and `PENDING` reviews change nothing.
- MC-SEC-01: titles, logins, branch text, file text and rejection values are untrusted and escaped; no value is logged; no class holds the token or any text.
- New modules: the adapter above, `src/web-ui/modules/rule-file-proposals.js` (shaping, approver rules, the per person cache), `src/web-ui/modules/gates-proposals.js` (the block). The block is added to the settings string of the gates view in `routes/gates.js`.
- Design system: `DESIGN.md` including its 768px rule (stacked at 768 pixels and below, a table above); tokens only; `hasDesignSystemTrack: true`; AC11 classified at definition of ready as an automated visual test.

## Dependencies

- **Upstream:** gac-s11a (the comparison display and the shared row display; merged first), gac-s18a and gac-s18b (merged), gac-s10b1a (the adapter pattern; merged), gac-s10c4a, gac-s10c4b (the settings block; merged).
- **Downstream:** gac-s12 (shares the display).

## Acceptance Criteria

**AC1:** Given open pull requests that change the rule file, When the view is opened, Then a block `Proposed changes (not in force)` lists each with its number, title, author, draft or open state, the people who approved and the people who asked for changes, as GitHub records them, each marked `proposed, not in force`; and a reviewer counts only by the rule in the architecture constraints (the newest of their approving, changes-requested or dismissed reviews decides).

**AC2:** Given a listed pull request, When it is shown, Then the settings it would change are shown beside what is in force (the three columns of gac-s11a, using the file at the pull request's head), with rejections and added checks listed as gac-s11a lists them, and the sentence that it applies only after the merge; and Given a pull request that deletes the file at its head, Then it says `this pull request removes the rule file`.

**AC3:** Given the newest change to the file on the default branch, When the view is opened, Then it shows who merged it and who approved it; Given the person who merged it is also its author with no approval from anyone, Then the view says `merged by the person who proposed it, with no approval recorded`; Given a merger or author GitHub no longer names, Then each is shown as `unknown`; and Given the change came by a direct commit with no pull request, Then it says `changed by a direct commit; no pull request is recorded`.

**AC4:** Given the hash now in force, When the newest merged change is shown, Then the view says whether the hash of the file as that change left it is the hash in force (`this is the file in force` or `this is not the file in force`, with both hashes).

**AC5:** Given GitHub cannot be reached, the repository is not readable by this person, or the token has no access, When the view is opened, Then the block says proposed changes could not be read, with the fixed reason class in words, the rest of the view is unchanged, and no stale list is shown as current.

**AC6:** Given a read less than 5 minutes ago by the same person for the same product, When the view is opened again, Then no new call is made and the age of the list is shown; Given a different person of the same organisation, Then that person's own read is made; and Given a failed read, Then nothing is cached.

**AC7:** Given a product with no connected repository, When the view is opened, Then no read of pull requests is made and no block appears; Given any state of the organisation's rule file (including unreadable or malformed), Then the block is still shown and its in force column says what could not be read; and Given another organisation's product, Then the answer is the view's existing 404 and nothing is read.

**AC8:** Given the adapter, When it is unwired, Then it throws; and Given the production server, Then it is wired to the real implementation in `tenant-rules-wiring.js`, and a test through the real shaping code shows two pull requests with different approvers returned as two different rows.

**AC9:** Given a title, login, file text or rejection value holding markup, When it is shown, Then it is escaped everywhere, nothing from GitHub is logged, a title is shown cut to 120 characters, and no more than 10 rows are listed (with a line saying how many more exist).

**AC10:** Given a pull request that has more than 100 changed files, When none of the first 100 is the rule file, Then the view says that only the first 100 files were checked for it.

**AC11:** Given widths of 320, 767, 768 and 1024 pixels, When the block is shown with ten long rows, Then nothing overflows and the layout follows `DESIGN.md` (stacked at 768 pixels and below, a table above 768 pixels).

## Out of Scope

- Approving, merging, commenting on or opening a pull request from the platform, and setting a required status check (no write; owner decision of 2026-12-22).
- Applying a change: the merge does that, and the existing cache refresh picks it up.
- Other repositories, other branches, and platforms other than GitHub.
- Checking a draft before a pull request (gac-s11a).
- Enforcing that anyone approved: the organisation's own repository settings do that; the view says so.

## NFRs

- **Performance:** no page waits more than the 1500 ms read deadline for this block; one read per person per product per 5 minutes.
- **Security:** read only; the person's own token, never logged or placed in a key; tenant isolation tested; all GitHub text escaped.
- **Accessibility:** WCAG 2.1 AA; states are words.
- **Audit:** the record is GitHub's; the view shows the hash in force and the hash of the merged file.

## Complexity Rating

**Rating:** 3
**Scope stability:** Stable (the owner's decisions of 2026-12-22 answered the questions on the token and on what an approver is).

## Definition of Ready Pre-check

- [x] ACs are testable without ambiguity
- [x] Out of scope is declared (not "N/A")
- [x] Benefit linkage is written (not a technical dependency description)
- [x] Complexity rated
- [ ] No dependency on an incomplete upstream story (gac-s11a must be merged first; gac-s18a and gac-s18b are merged)
- [x] NFRs identified (or explicitly "None")
- [x] Human oversight level confirmed from parent epic
