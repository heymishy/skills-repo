# Review Report: Show an organisation's own rule file text inside the gates view — Run 2

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s19.md`
**Date:** 2026-12-21
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey, skills or journeys route test file is named; the story changes the gates view only)
**Numbering:** run 2, the review of the story as defined on 2026-12-21 after run 1 of the placeholder (`review/gac-s19-review-1.md`: 2 HIGH, 6 MEDIUM, 3 LOW). Checked against merged code on master (`src/web-ui/modules/tenant-rules.js`, `tenant-rules-cache.js`, `gates-settings.js`, `gates-rule-notices.js`, `rule-file-wording.js`, `routes/gates.js`, `src/enforcement/tenant-rules.js`, `gate-check-results.js`), `reference/tenant-rules-format.md`, the stories gac-s10b1b, gac-s10b2b1 and gac-s10c4a with their definition of done files, and `decisions.md` (owner decisions of 2026-12-21).
**Outcome:** PASS (0 HIGH, 3 MEDIUM of which 2 fixed in the story text, 4 LOW)

## Review diff against run 1

| Run 1 finding | Status in run 2 |
|---|---|
| 1-H1 grant mechanism undefined | Resolved. The owner parked gac-s15 and gac-s16 (decisions.md, 2026-12-21); the story drops "people it has granted access" and shows the text only to signed-in people of the organisation, through the existing tenant scoped product choice. Out of scope names the outsider case. |
| 1-H2 text source undefined | Resolved. Verified in code: the resolver `build()` has thirteen fields and no text, while the cache entry holds the reader's `{ outcome: 'text', text }` object; the story adds one field, `text`, with the same normalisation as the hash, and names the per person reachability check (`vouch` in the cache) as the reason a person whose sign-in cannot read the repository gets no cached text. Read time and the existing refresh control cover staleness. |
| 1-M1 malformed text withheld | Resolved (AC3, AC4). |
| 1-M2 404 not 403 | Resolved (AC6), using the existing convention of `chooseProduct`. |
| 1-M3 Tier 3 exposure metric | Resolved (AC6 repeated 20 times; linkage names the Tier 3 metric). The coverage matrix row for that metric lists gac-s15 and gac-s16 only; see 2-L3. |
| 1-M4 Metric 3 claim | Resolved by dropping the claim. The epic table and matrix list gac-s19 under Metric 5 only, which now matches. |
| 1-M5 version and note overlap | Resolved (`Schema version` and hash named; the note stays in its section and in the text through one escaping function). |
| 1-M6 route and focus | Resolved (placement section: a `details` disclosure in the settings block; AC1 names the keyboard focusable `pre`). |
| 1-L1 to 1-L3 | Resolved. |

## Verified claims (read against merged code)

- `resolveTenantRules` returns `build(platform, state, fields)` with thirteen fields; `tests/check-gac-s10b1a-resolve-tenant-rules.js` line 102 lists them, so adding `text` changes that list (named in the story's touchpoints).
- `gate-check-results.js` `appliedSettingsText` and `ruleColumns` store named fields only, so a `text` field on the resolved object is not recorded unless the code is changed (AC8 pins this).
- `handleGetGates` passes the one resolved object to `buildSettingsView({ resolved, platform, hashRow })`; adding a render call inside the builder needs no change to `routes/gates.js` or `server.js`, and the visual spec of gac-s10c4b already shares the builder, so the same seam serves this story.
- A product id of another tenant is a 404 `Not found` in `chooseProduct` before any resolver call, the same answer as a missing product.
- `src/enforcement/tenant-rules.js` `normalise` is internal; the hash is over normalised bytes, so showing normalised text makes AC7 true; the story exports a text normaliser from the same file (ADR-013 respected: no new place interprets rules).
- A product with a connected repository whose person's token cannot read it returns `unreadable` (reachability check), so AC5's colleague cache case is real and testable with two logins and one cache.

## HIGH findings

None.

## MEDIUM findings

- **[2-M1]** C — AC8 first read "the resolved object carries `text` in all of the fourteen fields", which does not say what `text` is in each state. Fixed in the story: fourteen fields in every state, `text` a string only in `file` and in `malformed` within the size limit, `null` otherwise.
- **[2-M2]** D — Existing tests assert no file text on certain outputs (the file text canary of `check-gac-s10b2b2-refresh-link-and-memo.js` N2, which scans confirm refusal and relay outputs, and page scans in the gates view tests). The new block puts file text on the gates page by design, so any scan of the gates view with a resolver double carrying `text` could fail for the right reason. Fixed in the story's architecture constraints (amend and list in the pull request). Checked: the b2b2 N2 scan reads confirm and relay outputs, not the gates page, so no change is expected there.
- **[2-M3]** C — AC9 asserts geometry at 320 only for the container, as gac-s10c4b does; the story says so. Acknowledged, not a defect: the same open owner choice E4(a) of `reference/gac-s10-group2b-owner-confirmations.md` applies, listed as question 3 in the report.

## LOW findings

- **[2-L1]** C — The text is in the page source even while the `details` element is closed. That is the same exposure as an open one (same person, same tenant); noted in the story's placement section as a fact to confirm (question 1 covers placement).
- **[2-L2]** C — The unauthenticated case (401 or redirect) is `authGuard` in `server.js`, which this story does not touch and which has its own tests; AC6 covers the cross organisation case only. Acceptable; stated here.
- **[2-L3]** A — The benefit-metric coverage matrix row for the Tier 3 exposure metric lists gac-s15 and gac-s16 only. Add gac-s19 to that row when the pipeline bookkeeping is applied (a one cell edit for the orchestrator; not made here because the matrix is edited by the owner's other branches).
- **[2-L4]** D — `Read at` uses the resolver's `readAt` (epoch milliseconds) shown as an ISO 8601 UTC string; gac-s10c4a already shows raw ISO strings (owner item E2), so no new format rule arises.
