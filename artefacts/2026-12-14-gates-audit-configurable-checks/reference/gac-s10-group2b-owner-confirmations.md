# What the owner must confirm after the second group was split and repaired

**Date:** 2026-12-19
**For:** Hamish King, engineering lead
**Stories covered:** gac-s10b2b1, gac-s10b2b2, gac-s10c3a, gac-s10c3b, gac-s10c4a, gac-s10c4b
**Sources:** the run 7 and run 8 review reports in `review/`, and `reference/gac-s10-group2-owner-confirmations.md` (whose recommendations you approved on 2026-12-19).

This file holds only what is NEW: things the independent reviewers found that go beyond your approved decisions. Nothing here blocks writing the test plans or the definition of ready records; each item is answered at definition of ready (DoR) sign-off, and the stories carry the recommended answer in the meantime. You can answer in one reply, for example "accept all recommendations".

How to read the abbreviations: AC is acceptance criterion; DoR is definition of ready; CI is continuous integration; B2 is the CLAUDE.md rule that every layout-dependent criterion is classified at DoR.

---

**E1. Six behaviours of the continuous integration report that no recorded decision states (gac-s10c3b, review 7-M7).** (a) When the base branch has no rule file, the platform values judge the story and a file added by the pull request is not applied until merged. (b) A base file that is a folder, a link or a submodule is reported failing, not judged by the head file. (c) In the repair case (base malformed, head valid) the head's rejected settings are printed, one line each. (d) A local run (no base branch) judges the checked-out file. (e) The last report line says `H2 not checked` when the acceptance criteria check was not run. (f) The first report line names the base ref and a hash even when nothing was judged (`judged none origin/<ref> hash <hash or none>`). Recommendation: accept all six as written. Consequence of no: a one sentence edit to the table row or the line for each, no structural change.

**E2. The time on the hash line is the raw ISO 8601 string (gac-s10c4a, review 7-M2).** The gates view has no date formatting today. Recommendation: show the string unchanged, labelled `recorded` (for example `Last recorded hash: <hash>, recorded 2026-12-19T10:00:00.000Z`), because it needs no locale or time zone rule. Consequence of no: you name a format (and a time zone) and the story and its tests change.

**E3. Display words that were proposed by reviewers, not approved word for word (gac-s10c4a, review 7-M6 and 7-M1).** `The rule file changed since the last confirmation.`, `Last recorded hash`, `Hash now in force`, the headings `Rejected` and `Note from your organisation`, the row labels (the setting names such as `modes.discovery`), the longer Given/When/Then notice `Stories need <n> Given/When/Then criteria to pass, and stories with fewer will fail` (the shorter form in review 6 left out the last clause), and the markup choice (a table above 768 pixels, stacked blocks with visually hidden text labels at 768 pixels and below). Recommendation: accept as written. Consequence of no: you amend each string; tests change with them.

**E4. How the visual layout test is judged (gac-s10c4b, review 7-M4 and 7-L4).** (a) At 320 pixels the no-sideways-scroll check is asserted for the settings block's container and the notice blocks, not for the whole page, because the existing diagrams and legend were never tested at 320 and may overflow. Recommendation: accept; the whole page at 320 is a separate later item. Consequence of no: the story also fixes any overflow of the existing diagrams, which enlarges scope. (b) CLAUDE.md B2 names a screenshot comparison; you approved geometry assertions (top edges within 2 pixels, left edges within 2 pixels, no overflow) at widths 320, 767, 768 and 1024. Recommendation: accept geometry assertions as the automated visual test and record that choice in the DoR. Consequence of no: a screenshot baseline is added, which needs a stored image per width. (c) In test mode the page shows both `These are the platform's own values.` and `Rule files are not read in test mode`. Recommendation: accept (the reviewer's recommendation, 8-L1). Consequence of no: only the test mode line is shown.

**E5. The opening words of the `Could not read` notice (gac-s10b2b1, review 7-L2).** Every class starts with "The rule file could not be read with your sign-in.", which is misleading for classes that have nothing to do with the sign-in (`reader-not-wired`, `lookup-failed`, `provider-unsupported`, `product-not-found`, `not-a-file`). You approved the wording word for word, so it is kept. Recommendation: keep it for now and raise a later wording story if people are confused. Consequence of no: change the opener to "The rule file could not be read." and keep "with your sign-in" only in the two classes that name it, in the shared wording module and the view and refusal tests.

**E6. The product selector and the refresh control have no visual test (gac-s10b2b1, review 7-L6).** gac-s10c4b's visual spec covers the settings block, not the selector (a list of links that may be long for a tenant with many products) or the notices. Recommendation: accept; the 768 pixel structural check of the selector is the manual review at DoR. Consequence of no: the selector is added to the gac-s10c4b spec.

**E7. The board relay is edited to carry the refresh address (gac-s10b2b2, review 7-H2).** The relay that passes a refusal to the board builds a new body and drops the `refreshUrl` your decision B3 adds, so `products.js` is edited to carry it through (only when it starts with `/gates?product=`); the board still shows plain text and no link. Recommendation: accept. Consequence of no: the field is dropped from the board's body and only the sentence reaches the board.

**E8. Small mechanical additions judged by the reviewers as not needing your decision (for information).** gac-s10c3a adds exit codes 1, 3 and 4 to a new script (the older script it follows only used 0 and 2) and puts the reader in `src/enforcement/base-rules-reader.js` with `scripts/read-base-rules.js` as a thin command line (the runtime image does not hold `scripts/`); a submodule is detected by tree entry, not `cat-file -e`, which would call it absent. gac-s10b2b1 exports `mayConfirm(req)` from the viewer guard so the refresh button and the route use one role test. The two follow-on stories are numbered `gac-s20` (list recorded results by feature) and `gac-s21` (the `runAndRecord` throw, your item A2) following the repo's `gac-sNN` convention; the descriptive name you used, `gac-s10-runandrecord-requires-rules`, is in the story. These are recorded in `decisions.md` as resting on your standing instruction that mechanical contract additions are decided by an independent reviewer. Tell me if you want any of them taken out.

## Summary of status

| Item | Story | Recommendation | Blocks build? |
|---|---|---|---|
| E1 | gac-s10c3b | accept | no |
| E2 | gac-s10c4a | accept ISO string | no |
| E3 | gac-s10c4a | accept words | no |
| E4 | gac-s10c4b | accept (a) and (b) | no |
| E5 | gac-s10b2b1 | keep wording | no |
| E6 | gac-s10b2b1 | accept | no |
| E7 | gac-s10b2b2 | accept | no |
| E8 | several | for information | no |


---

## Owner decisions, 2026-12-19

Hamish King, as engineering lead, 2026-12-19. Given in conversation as "Sign off all" to "As engineering lead, do you sign off gac-s10b2b1, gac-s10b2b2, gac-s10c3a, gac-s10c3b, gac-s10c4a and gac-s10c4b to be built?", asked together with whether the owner accepts items E1 to E8 of this file as recommended. The "all" is recorded as yes to both parts: the six stories are signed off to be built, and E1 to E8 are accepted as recommended (every item was recommended "accept"). If the owner wants any item answered differently, it is to be raised before the story it belongs to is built.

Build order follows the merges: gac-s10b2b1 before gac-s10b2b2, and gac-s10c3a before gac-s10c3b; gac-s10c4a needs gac-s10b2a, gac-s10b2b1 and gac-s10b2b2 merged first; gac-s10c4b needs gac-s10c4a. The open items listed in the test plans under "Criteria that need a story edit" are not decided by the sign-off: the builder is told to stop and report them.
