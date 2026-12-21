## Story: Show an organisation's own rule file text inside the gates view

**Defined 2026-12-21, replacing the placeholder of 2026-12-18.** The access grant question that held this story is closed by the owner's decision of 2026-12-21 (read-only access for outsiders, gac-s15 and gac-s16, is parked): this story shows the text only to signed-in people of the organisation that owns the product, through the access the gates view already enforces. Nothing here lets an outsider see the file.

**Story ID:** gac-s19
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer** of an organisation,
I want to **open my organisation's own rule file text inside the settings block of the gates view, with its schema version and hash**,
So that **I can check the table of settings against the exact file it was read from, without leaving the page**.

## Benefit Linkage

**Metric moved:** Metric 5 (tenants use the configurability); Tier 3 metric "tenant rules or results exposed to the wrong person through the read-only view" (this story shows a tenant's rule file, so it carries an exposure test)
**How:** It lets the person who wrote the file see the exact text, and the hash recorded with every result, beside the settings that were taken from it. The earlier draft also claimed Metric 3 (a person who did not build it can understand the view); that claim is dropped because the story does not change how the view is understood by someone outside the organisation (review run 1, 1-M4).

## What "from a gate" means, and where the text appears (decided in this definition)

The current gates view has no link from a gate to an organisation's file. A gate's panel links only to files the check list cites (`/gates/rule-file?path=...`, repository files such as skills), and the organisation's file is per product, not per gate. The settings block (gac-s10c4a) is the one place on `/gates` that already belongs to one product's file, with the product selector above it. So the text appears as a disclosure (an HTML `details` element, closed by default, with the summary `Rule file text (governance/tenant-rules.json)`) at the bottom of the settings block, above the last recorded hash line. There is no new route, no new link and no new address, so no new path to guard. Recommendation to the owner is in the report (question 1).

## What the text is, and where it comes from

- The reader and cache of gac-s10b1a and gac-s10b1b already hold the file's text for the organisation (the cache entry holds the reader's `{ outcome: 'text', text }` object). The resolver `resolveTenantRules` does not pass it on today. This story adds one field, `text`, to the resolved object: the file's text after the same normalisation the hash uses (a leading byte order mark removed, each CRLF pair turned into LF), so the hash shown is the SHA-256 hash (Secure Hash Algorithm, 256 bit) of exactly the text shown. `text` is a string in two states only: `file`, and `malformed` when the normalised text is at most 10240 bytes (the size limit the format sets). In every other state, and for a file over 10240 bytes, it is `null`.
- No new fetch: the view still makes its one resolver call per page (ADR-012, architecture decision record 12: reads go through the one repository connection). No rule is interpreted here (ADR-013, architecture decision record 13: rules are interpreted only in the shared governance package): the normalisation is a small exported function of `src/enforcement/tenant-rules.js`, next to the one that hashes.
- Whose token: unchanged. The cache never proves that the current person can read the repository, so every person gets their own reachability check with their own token before any cached text is returned (gac-s10b1b). A person of the organisation whose sign-in cannot see the repository gets the existing `Could not read` notice and no text, even when a colleague's read is cached. The text shown can be up to 5 minutes old; the page shows when it was read, and the refresh control of gac-s10b2b2 is already beside it.

## Architecture Constraints

- ADR-012 and ADR-013 as above. Product constraint 2 (nothing here changes a setting) and product constraint 5 (files versioned and hashed): the schema version and the hash are shown.
- MC-SEC-01 (the mandatory security constraint on unsanitised text): the text, and every value around it, goes through `escHtml` from `src/web-ui/utils/html-shell.js` and is shown as plain text inside a `pre` element, never as markup. The token never appears in a page.
- Access: the view is behind `authGuard`; the product is chosen only from the signed-in person's own tenant (`chooseProduct`), and a product id of another tenant is a 404 with the body `Not found`, the same as a product that does not exist (the convention of the existing view). No grant mechanism is used or created.
- Recording and logging: the text is never written to a recorded result (`gate-check-results.js` already stores named fields only), never logged, and never put in the view memo (which holds a class and a time only).
- Design system: `DESIGN.md` (`artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md`) including its single 768px breakpoint; `hasDesignSystemTrack: true`; the page is server rendered through `renderShellWithNav` (unchanged). The new styles use existing design tokens only (`var(--surface-2)`, `var(--line)`, `var(--ink)`, `var(--mono)`, `var(--warn)`) and add no colour, so `node scripts/check-design-tokens.js` is run on the changed view files at definition of ready as a check, not as a criterion.
- AC9 depends on CSS layout and is classified now (CLAUDE.md B2): an automated visual test, `tests/e2e/gac-s19-rule-text-view.spec.js`, using the seam of `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` (the page body rendered with `renderShell` and `renderGatesBody`, served through `page.route('**/gates-fixture', ...)`, no server change), with geometry assertions as the owner approved for gac-s10c4b.
- **Files it must touch:** `src/enforcement/tenant-rules.js` (export the normaliser); `src/web-ui/modules/tenant-rules.js` (carry `text`); `src/web-ui/modules/gates-rule-text.js` (new: the render function and its styles); `src/web-ui/modules/gates-settings.js` (call the render function inside `buildSettingsView` and add its styles); `tests/check-gac-s10b1a-resolve-tenant-rules.js` (the list of fields gains `text`); `tests/check-gac-s19-rule-text.js` (new); `tests/e2e/gac-s19-rule-text-view.spec.js` (new). `src/web-ui/routes/gates.js` and `src/web-ui/server.js` are not changed: the route already hands the one resolved object to `buildSettingsView`.
- **Existing tests that assert no file text on a page** (the `no file text` checks of `tests/check-gac-s10b2b2-refresh-link-and-memo.js` N2, which scans confirm refusal and relay outputs, and any page scan with a canary file text in the gates view tests) must still hold for every output except the one new block; any that scan the gates view with a resolver double carrying `text` are amended at build and listed in the pull request.

## Dependencies

- **Upstream:** gac-s10b1a, gac-s10b1b, gac-s10b2b1, gac-s10b2b2, gac-s10c4a and gac-s10c4b (all merged and signed off; the gates view and the resolved object exist on master)
- **Downstream:** None. gac-s11 and gac-s12 (editing, by a pull request to the organisation's own repository) may later link to this text; they do not depend on it.

## Acceptance Criteria

**AC1:** Given a signed-in person of the organisation whose own sign-in can read the repository, and a rule file in state `file`, When they open `/gates` for that product, Then the settings block holds a closed `details` element with the summary `Rule file text (governance/tenant-rules.json)` that contains the normalised text as plain text in a `pre` element (focusable with the keyboard, with an accessible name that names the file), and, in the block, the lines `Schema version: 1`, `Hash (SHA-256 of this text): <64 hex characters>` and `Read at: <UTC time in ISO 8601>`, once each.

**AC2:** Given a file whose text contains markup, script, a closing `pre` tag, an attribute with quotes and the characters `&` and `<`, in state `file` and in state `malformed`, When the block is shown, Then every such character appears as its escaped form, the page has no element or script that the file's text introduced, and the visible text equals the file's text.

**AC3:** Given a file in state `malformed` whose normalised text is at most 10240 bytes (not valid JSON, a duplicate key, a missing or wrong `schemaVersion`, or invalid UTF-8), When the block is shown, Then the text is shown as in AC1 with its hash and read time, the line `Schema version:` is not shown, and the reason is not repeated (the `Malformed:` notice of gac-s10b2b1 already gives it).

**AC4:** Given a file over 10240 bytes (state `malformed`, text `null`) and a file over 1 MB (reader outcome `too-large`), When the block is shown, Then no file text is in the page, a line reads `The file text is not shown: the file is over the 10 KB limit.`, the hash is shown only when the resolver computed one, and an empty file is not mistaken for either case (an empty file is `malformed` with its text shown as an empty block).

**AC5:** Given the states `no-file`, `no-repository`, `unreadable` (including a person of the organisation whose own token cannot read the repository while a colleague's read of the file is cached), `not-read-test-mode`, a tenant with no product with a repository, a resolver that throws and a resolver that returns an unknown state, When `/gates` is opened, Then there is no rule file text block and none of the file's text is anywhere in the page (the existing notice for each state is the only explanation).

**AC6:** Given a product id of another organisation and a product id that does not exist, When `/gates?product=<id>` is requested, Then both answers are the same 404 with the body `Not found`, no resolver call is made, and no text is returned; this is repeated 20 times with two organisations whose files differ, and the text of one organisation never appears in a page served to a person of the other (the Tier 3 exposure measure).

**AC7:** Given a file with a byte order mark and CRLF line endings, When the block is shown, Then the hash shown equals the SHA-256 hash of the text shown (computed again in the test from the visible text) and equals the `hash` that the resolver returned and that the recorded result stores for that file.

**AC8:** Given any state, When a page is served and a result is recorded, Then the resolved object has fourteen fields in every state (the thirteen of gac-s10b1a plus `text`), `text` is a string only in `file` and in `malformed` within the size limit and `null` otherwise, the recorded result and every log line hold no file text, the view memo holds no file text, and the page makes one resolver call and no extra read of the repository.

**AC9:** Given the settings block with the text open at widths 320, 767, 768 and 1024 pixels, When it is rendered with a long unbroken line of text, Then the text wraps or scrolls inside its own block (no part of the block is wider than the container) and the page does not scroll sideways at 1024, 768 and 767; at 320 the same is asserted for the block's container, as for gac-s10c4b (the whole page at 320 stays a separate later item).

## Out of Scope

- Editing the file (gac-s11, gac-s12); showing a proposed change or an approver (gac-s11, gac-s12).
- Showing the text to anyone outside the organisation, including a named outsider such as an auditor (gac-s15 and gac-s16 are parked by the owner's decision of 2026-12-21; nothing here depends on them). The earlier draft's "people it has granted access" is removed.
- Highlighting, formatting or interpreting the text; showing a difference between versions; a download or copy control.
- A link from a gate's panel to the organisation's file, and a separate page for the text.
- Showing the text on the confirm refusal page, the relay or the command line.
- A change to `src/web-ui/routes/gates.js` or `server.js`.

## NFRs

- **Performance:** no extra repository read: the text comes from the one resolver call the page already makes (the cache is read at most as often as today). At most 10 KB is added to the page.
- **Security:** escaped plain text (MC-SEC-01); tenant isolation tested 20 times (AC6); no token, no file text outside the new block, none in a record or a log (AC8).
- **Accessibility:** the disclosure works with the keyboard natively; the text block is focusable and has an accessible name; no colour-only state.
- **Audit:** not applicable as a new write: it only reads. The hash shown is the one recorded with results (AC7).

## Complexity Rating

**Rating:** 2
**Reason:** Display only, but one field is added to the resolver's result, and an escaping and an isolation rule must be proved.
**Scope stability:** Stable

## Review findings answered (run 1 of the placeholder, run 2 of this definition)

1-H1 (grant mechanism): removed; the owner parked gac-s15 and gac-s16, people of the organisation only. 1-H2 (text source): the `text` field, the normalisation, the read time and the existing refresh. 1-M1 (malformed text withheld): AC3 shows it; AC4 shows the over size case. 1-M2 (404 not 403): AC6. 1-M3 (exposure metric): AC6 repeated 20 times and Tier 3 linkage. 1-M4 (Metric 3 claim): dropped. 1-M5 (version and overlap with the note): `Schema version` and the hash are named; the note stays in its own section and in the text, both through the same escaping. 1-M6 (route and keyboard focus): the placement section and AC1. 1-L1 (AC9 smoke step): the classification and the verification script. 1-L2 (abbreviations): expanded. 1-L3 (out of scope wording): reworded.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
