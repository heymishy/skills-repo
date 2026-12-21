# Review Report: Check a proposed change to the organisation's rule file before opening a pull request — Runs 2 and 3

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11a.md`
**Date:** 2026-12-22
**Author and reviewer:** the same AI session wrote the story and ran this review; it is not independent (the owner was told the same of the earlier reviews).
**Categories run (all, no questions asked):** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F — Journey route checks (the form and result are routes of the gates view, so the route checks apply) / G, H — N/A
**Checked against:** the built code on master (`src/web-ui/routes/gates.js`, `src/web-ui/middleware/csrf.js`, `src/web-ui/modules/gates-settings.js`, `src/web-ui/modules/tenant-rules.js`, `src/enforcement/tenant-rules.js`), the owner's decisions of 2026-12-22 in `decisions.md`, and the carry-forward points at its end.
**Outcome run 2:** 1 HIGH, 4 MEDIUM, 2 LOW, all applied to the story. **Run 3 (after the fixes): PASS, 0 HIGH, 0 MEDIUM, 2 LOW.**

## Run 2 findings (all applied)

- **[2-H1]** E / D — HIGH. Run 1 (finding 1-M2) said the size of the pasted text is bounded "by the body parser limit". There is no such limit: the router has no body parser, and `csrfGuard` calls `_readBody`, which appends every chunk to a string with no cap. The story's security claim rested on a mechanism that does not exist, so a large post would be read in full before any check. Fixed: the handler reads the body itself, counts bytes, answers 413 at 65536 bytes before the CSRF check, then sets `req.body` so `csrfGuard` uses it (its first line returns an existing `req.body`). AC5 now has the 413 case; the architecture constraint says so; the contract names the order as a test (the 413 comes first, with no CSRF token needed).
- **[2-M1]** C — MEDIUM. The performance NFR said "no network call", but the `in force` column needs the resolved organisation file, which is a cached network read. Fixed: the proposal is read with no network call; the `in force` column reuses the gates view's own resolver call with its 1700 ms limit; when that fails the other two columns are still shown (stated in the constraints and the NFR).
- **[2-M2]** D — MEDIUM. The story named a `POST` only. A person needs a form, and the form needs a CSRF token and a link from the view. Fixed: `GET /gates/rules/check` and AC10 (the link in the settings block and the form's own sentence).
- **[2-M3]** C — MEDIUM. AC4 did not say what a version 1 proposal that carries `addedChecks` shows. The reader lists those keys as not recognised for version 1 (`applyFile`, `v2Key`). Fixed in AC4.
- **[2-M4]** D — MEDIUM. The carry-forward points of 2026-12-22 (escape the setting and given value wherever shown; an empty message is treated like null; a rejection's setting can hold file key text, cut to 100 characters, with control characters not removed) apply to every display of entries. Fixed: one shared module `gates-check-rows.js` holds them, so gac-s11b and gac-s18d inherit the same escaping.
- **[2-L1]** A — LOW. The viewer role: the refresh route refuses a viewer; this route does not, because it changes nothing. Stated in the constraints and put to the owner as a question with a recommendation.
- **[2-L2]** C — LOW. AC7 gains the not signed in case (sent to sign in, nothing read) and the wrong CSRF token (403), which the refresh handler already distinguishes.

## Run 3 (re-read after the fixes)

- Traceability: every one of the 7 criteria of the old gac-s11 is accounted for (table in `review/gac-s11a-review-1.md`); the owner's decisions of 2026-12-22 are applied (no write, own token, display only).
- Scope: out of scope names every write; no story text asks the platform to approve or enforce.
- AC quality: 10 criteria, each testable; AC9 is layout dependent and classified (automated visual test).
- Architecture: ADR-013 (reader only), ADR-012 and CLAUDE.md D37 (no new adapter, so no wiring task), MC-SEC-01, the design system.
- [3-L1] LOW. The 65536 byte limit is the author's choice (about six times the 10240 byte text, to allow form encoding of every character). Put to the owner as a question with a recommendation.
- [3-L2] LOW. A proposal that is only whitespace is `the file is empty` after normalisation only if it has no bytes; the reader's own handling is the authority and the test plan asserts what the reader returns rather than the wording of the story.

## Not settled (owner questions, with recommendations, are in the definition of ready)

Whether a viewer may use the check (recommended: yes); the 65536 byte body limit (recommended: yes).
