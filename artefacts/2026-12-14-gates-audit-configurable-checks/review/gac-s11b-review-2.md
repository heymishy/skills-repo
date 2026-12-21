# Review Report: Show proposed changes to the rule file and who approved them, read from GitHub — Runs 2 and 3

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11b.md`
**Date:** 2026-12-22
**Author and reviewer:** the same AI session wrote the story and ran this review; it is not independent.
**Categories run (all, no questions asked):** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F — Journey route checks (extends the gates view route) / G, H — N/A
**Checked against:** the built adapter and cache (`src/web-ui/adapters/tenant-rules-reader.js`, `artefact-fetcher.js`, `src/web-ui/modules/tenant-rules-cache.js`, `tenant-rules-wiring.js`), the gates view handler (`src/web-ui/routes/gates.js`), the sign-in scope (`src/web-ui/auth/oauth-adapter.js`: `repo,read:user`), the owner's decisions of 2026-12-22, and two read only queries run against a public repository's own pull requests to record the real GitHub answer shapes (`reference/gac-s11b-github-response-shapes.md`).
**Outcome run 2:** 2 HIGH, 5 MEDIUM, 2 LOW, all applied to the story. **Run 3 (after the fixes): PASS, 0 HIGH, 0 MEDIUM, 2 LOW.**

## Run 2 findings (all applied)

- **[2-H1]** E — HIGH. The story said the pull requests are read "through the repository path adapter, exactly as the rule file reader". That adapter (`getFetchRepoPath`) reads repository contents only. GitHub's list of pull requests cannot be filtered by changed path, so a REST design needs one request for the list and one more per pull request to see its files and one more for its reviews and one more for its file text: far more than the 1.5 second limit allows. Fixed: one new adapter with an injectable GraphQL transport, two requests in all (the list with files and reviews and the history of the file; then the file text at each listed commit by aliases). The shapes were recorded from the real endpoint, and the tests copy them.
- **[2-H2]** E — HIGH (security). The story said "at most one read per organisation per product every 5 minutes". The rule file cache can be shared between people only because every person is separately vouched for with a reachability check of their own token; a pull request list has no such check, so a list cached for the organisation would show a private repository's titles and logins to a person whose access has ended. Fixed: the cache is per signed-in person and product; a different person makes their own read (AC6 tests it).
- **[2-M1]** C — MEDIUM. The approver rule did not say what `COMMENTED` and `PENDING` reviews do. GitHub's own meaning: they neither grant nor remove an approval. Fixed in the constraints and AC1.
- **[2-M2]** C — MEDIUM. AC3 did not cover a merger or author GitHub no longer names (`null`), nor a change that came by a direct commit with no pull request (the history node has an empty list). Fixed in AC3.
- **[2-M3]** D — MEDIUM. A pull request of more than 100 changed files returns only the first 100; saying no pull request changes the file would then be wrong. Fixed: AC10 and the constraint.
- **[2-M4]** C — MEDIUM. AC4 compared "the file at the merge commit". The history answer names the newest commit that changed the file on the default branch, which is the commit whose file is the file in force; the story now uses that commit, so no further lookup of a merge commit is needed.
- **[2-M5]** D — MEDIUM. The page would make the pull request read after the rule file read, adding the two waits. Fixed: the read starts after the product is chosen and runs beside the rule file read.
- **[2-L1]** A — LOW. Two owner questions (token, writes) were open in run 1; both are answered by the owner's decisions of 2026-12-22 and are now constraints. A new question remains (the cache key, below).
- **[2-L2]** C — LOW. A draft pull request is shown as `draft`, which GitHub's `isDraft` gives; AC1 names it.

## Run 3 (re-read after the fixes)

- Traceability: the seven criteria of the old gac-s11 are accounted for (see `review/gac-s11a-review-1.md`); the owner's decisions are applied as constraints.
- Scope: nothing writes; the view enforces nothing and says so.
- AC quality: 11 criteria, each testable; AC11 layout classified as an automated visual test; AC8 carries the differentiating wiring test.
- Architecture: ADR-012 (adapter), ADR-013 (the reader is the only interpreter), D37 (stub throws, wiring its own criterion and its own task), MC-SEC-01, the mock-shape rule (recorded shapes), ADR-020 (the person's own token).
- [3-L1] LOW. GraphQL is rate limited by cost points per hour per token (5000); a page costs a few points; the per person cache keeps it far below. Not tested against the real limit.
- [3-L2] LOW. The real endpoint has been exercised by the recorded read only queries here, never by the platform's own token; nothing in the plan proves the signed-in person's token has the access (the story states the case where it has not).

## Not settled (owner questions with recommendations are in the definition of ready)

The per person cache key (recommended: yes); whether to read only open pull requests plus the one newest merged change (recommended: yes, bounded); the limits of 30 pull requests read and 10 shown.
