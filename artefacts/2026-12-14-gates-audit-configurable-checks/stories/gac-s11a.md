## Story: Check a proposed change to the organisation's rule file before opening a pull request

**Defined 2026-12-22, replacing part of gac-s11 (superseded by gac-s11a and gac-s11b). Reviewed in `review/gac-s11a-review-1.md` (run 1) and `review/gac-s11a-review-2.md` (run 2, after the readiness refresh of 2026-12-22 that applied the owner's decisions of that date). Test plan, verification script and an unsigned definition of ready written 2026-12-22.**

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
**How:** The owner's decision of 2026-12-22 makes a pull request on the organisation's own repository the approval, and the platform writes nothing to that repository. This story is the platform's part: it checks the proposal with the one shared reader, before the pull request, and says plainly that nothing takes effect until the merge.

## Architecture Constraints

- ADR-013: the proposal is read only by `interpretTenantRules` (`src/enforcement/tenant-rules.js`, version 1 and 2 reading, merged). The page adds no interpretation: it passes the pasted text and the platform floors (`loadPlatformFloors`) to it and displays what comes back (`settings`, `rejections`, `notRecognised`, `addedChecks`, `ciChecks`, `schemaVersion`, `note`, `hash`, `state`).
- Read only (owner decision of 2026-12-22). The platform writes nothing to the organisation's repository, opens or approves no pull request, sets no required status check, stores no proposal and records nothing. The text is held only for the length of the request.
- Takes effect only after the merge to the default branch and the rule file cache refresh (at most 5 minutes, or the refresh control of gac-s10b2b2), because the web judges only the default branch (decisions of 2026-12-18); the page says so. Before the merge nothing runs.
- Routes: `GET /gates/rules/check` (the form, with a CSRF token) and `POST /gates/rules/check` (the result), both behind `authGuard`; the POST also behind the CSRF guard. Any signed-in person of the organisation who may open the gates view may use them, the viewer role included (it changes nothing and stores nothing). The product is chosen tenant scoped as the gates view chooses it (a value that is not a product of the person's own organisation is the same 404). A link from the settings block of the gates view leads to the form.
- The body is bounded: the shared `csrfGuard` reads a body without any size limit, so the POST handler reads the body itself first, counting bytes, and answers 413 with a fixed message once it passes 65536 bytes, before the CSRF check and before any parsing; it then places the parsed body on `req.body` so `csrfGuard` takes it from there. The pasted text is further bounded by the reader itself (10240 bytes, reason `the file is over 10240 bytes`).
- The column `in force` comes from the same resolver call the gates view makes (`readRulesForView`, the person's own token, the 1700 ms limit, the 5 minute cache); the page makes no other network call. When that read fails, the column says what could not be read and the other two columns are still shown.
- MC-SEC-01: the pasted text and every value from it (setting names, given values, check names, text, messages) are escaped; nothing from the proposal is logged or stored; the page sets `Cache-Control: no-store`.
- New modules: `src/web-ui/routes/gates-rules-check.js` (the two handlers), `src/web-ui/modules/gates-proposal.js` (the comparison display), `src/web-ui/modules/gates-check-rows.js` (the rows of added checks and of rejected entries, shared by gac-s11b and gac-s18d; every setting, given value, name, text and message passes through `escHtml`, an empty `message` is shown like `null`, and a rejection's `setting` may hold the file's own key text and is cut and escaped).
- Design system: `DESIGN.md` including its 768px rule; tokens only; server-rendered through `renderShellWithNav` (via the shell options of the gates view); `hasDesignSystemTrack: true`. The layout criterion (AC9) is classified at definition of ready as an automated visual test (geometry at 320, 767, 768 and 1024 pixels), as for gac-s19.

## Dependencies

- **Upstream:** gac-s18a (version 2 reading; merged), gac-s18b (the shared check type words, merged), gac-s10c4a and gac-s10c4b (the settings block and its spec seam; merged), gac-s10b2b1 (the product choice; merged).
- **Downstream:** gac-s11b (reuses the comparison display), gac-s18d (reuses the row display), gac-s12.

## Acceptance Criteria

**AC1:** Given a pasted proposal, When it is checked, Then the page shows, in three columns (platform, proposed, in force), every setting the proposal would change, and says `Nothing has changed. This takes effect only after a pull request with this file is merged to your repository's default branch and the rule file is refreshed.`

**AC2:** Given a proposed value below a platform floor or a proposed mode weaker than the platform's, When it is checked, Then it is shown as rejected with the floor stated (the same reasons as the reader gives) and the page says the platform value would apply.

**AC3:** Given a warns-only mode proposed to be switched to blocking, When it is checked, Then it is shown as a raise for this organisation only; and Given a proposal that sets a mode the platform has already made `block` back to `warn`, Then it is rejected as weaker than the platform.

**AC4:** Given a version 2 proposal with added checks or declared continuous integration checks, When it is checked, Then each valid added check is listed as it would be read (name, stage, check type in words, the text it looks for, mode, message), each rejected entry with its setting, value and reason, and the page says that `schemaVersion` 2 is needed and that an older command line refuses a version 2 file; and Given a version 1 proposal that carries those keys, Then they are shown as not recognised and not as checks.

**AC5:** Given a proposal that is malformed (not valid JSON, over 10240 bytes, empty, a bad `schemaVersion`, a duplicate key), When it is checked, Then the page says it would be refused, with the reader's reason, and that the stage would be refused if it were merged; and Given a body over 65536 bytes, Then the answer is 413 with a fixed message and nothing was read as a proposal.

**AC6:** Given a proposal that is valid, When it is checked, Then the page shows its hash (the same SHA-256 the results record) so the person can see it match the hash shown after the merge.

**AC7:** Given a person of another organisation or a product that is not the organisation's, When they post a check, Then the answer is 404 and nothing is read; and Given a missing or wrong CSRF token, Then the post is refused with 403; and Given a person who is not signed in, Then they are sent to sign in and nothing is read.

**AC8:** Given pasted text with markup or a script, When it is checked, Then it appears only as escaped text, nothing is stored or logged, and the response says it is not to be cached.

**AC9:** Given widths of 320, 767, 768 and 1024 pixels, When the form and the result are shown, Then no part overflows the container and the layout follows `DESIGN.md` (stacked at 768 pixels and below, a table above 768 pixels, exactly as the built settings block does).

**AC10:** Given the gates view with a product chosen, When the settings block is shown, Then it holds a link to the check form for that product, and the form (`GET /gates/rules/check?product=<id>`) shows a labelled text area, the CSRF token and the sentence that nothing is saved or sent to the repository.

## Out of Scope

- Opening, merging or approving a pull request, setting a required status check, and any write to the organisation's repository (owner decision of 2026-12-22; a later story may add writing).
- Showing existing pull requests and approvers (gac-s11b).
- Editing AI criteria (gac-s12).
- Storing, versioning, sharing or logging a proposal.

## NFRs

- **Performance:** the proposal is read with no network call; the in force column reuses the gates view's own resolver call, within its 1700 ms limit.
- **Security:** read only; CSRF guard; tenant isolation; escaped; body and text size bounded; `no-store`.
- **Accessibility:** WCAG 2.1 AA; the text area has a label; the result is reachable by keyboard; states are words, not colour alone.
- **Audit:** none by the platform (the pull request is the record, and every result records the file hash in force).

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable (the owner's decisions of 2026-12-22 settle the earlier questions on writing and approval).

## Definition of Ready Pre-check

- [x] ACs are testable without ambiguity
- [x] Out of scope is declared (not "N/A")
- [x] Benefit linkage is written (not a technical dependency description)
- [x] Complexity rated
- [x] No dependency on an incomplete upstream story (gac-s18a and gac-s18b are merged)
- [x] NFRs identified (or explicitly "None")
- [x] Human oversight level confirmed from parent epic
