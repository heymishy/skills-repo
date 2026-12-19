# What the owner must decide for the second gac-s10 build group

**Date:** 2026-12-19
**For:** Hamish King, Platform Owner
**Stories covered:** gac-s10b2a, gac-s10b2b, gac-s10c3, gac-s10c4a, gac-s10c4b
**Sources:** the run 6 review reports in `review/` (`gac-s10b2a-review-6.md`, `gac-s10b2b-review-6.md`, `gac-s10c3-review-6.md`, `gac-s10c4a-review-6.md`, `gac-s10c4b-review-6.md`), the merged code on master, and `decisions.md`.

This follows the format of `gac-s10-group-owner-confirmations.md`. Run 6 checked these five stories against what the first group actually built and found acceptance-criteria and scope problems that cannot be repaired without a decision from you (splits, moved criteria, a test seam). Until you decide, the stories gac-s10b2b, gac-s10c3, gac-s10c4a and gac-s10c4b are held at review: no test plan and no definition of ready record has been written for them. You can answer in one reply, for example "accept all recommendations".

How to read the abbreviations: AC is acceptance criterion; DoR is definition of ready; CI is continuous integration; B2 is the CLAUDE.md rule that every layout-dependent criterion is classified at DoR; T46 is test 46 of `tests/check-gac-s10b1c1-confirm-refusal.js`.

---

## Part A. gac-s10b2a (edited; no split needed)

**A1. `appliedToVerdict` is recorded as built, not as the old plan said.** Story: gac-s10b2a (AC9, AC9b). As merged, the flag is true only for the `definition`, `definition-of-ready` and `dor-signed-off` gates (where the settings reach a validator) and false for discovery, benefit-metric and test-plan rows, even though gac-s10c2 applies the organisation's stage mode there; the `mode` column records what was applied. The story now says so. Recommendation: accept (the story matches the merged behaviour). Consequence of no: setting the flag when a mode decides the outcome changes merged gac-s10c2 code and needs its own story.

**A2. What `runAndRecord` does when called without `rules` for a checked stage.** Story: gac-s10b2a (run 6 finding 6-M5). Recommendation: it throws, so a row can never carry null rule columns that look like rows from before rule files existed. Consequence of no: a missing argument silently writes legacy-looking rows. This is a behaviour change on merged code, so it is left for you; the story does not yet say either way.

**A3. The real PostgreSQL gap for the migration (gac-s10b2a AC1 to AC3, AC13).** The fake database treats the column and index statements as no-ops, so the tests prove the migration through the SQL text sent and through the fake's rows; no runnable real-database check covers it. Recommendation: accept the gap for this build, run the optional manual step (verification script scenario 11) against staging after merge. Consequence of no: a new scenario is added to `tests/check-dfp-s1-fake-db-differential.js` first, which needs a real database URL in the build environment.

**A4. Two readings the story is silent on, pinned in the test plan (T33 and T35).** Which unknown keys are stored when there are more than 20 (the first 20 in file order; the dropped count is not recorded), and control characters inside a stored key (kept as escaped JSON text). Recommendation: accept. Consequence of no: a one-sentence story edit and the two tests change. The reviewer's verdict on the contract additions is in `review/gac-s10b2a-contract-additions-judgement.md`.

## Part B. gac-s10b2b (held; needs your decisions before it can be edited)

**B1. Move acceptance criteria 11 and 15 out of gac-s10b2b.** AC11 ("recorded before rule files existed") and AC15 ("No product linked: the platform's own values applied.") describe a list of recorded rows that no story builds; nothing in the web interface lists results today, and a row from before the columns, or with no product, has no product to appear under. Recommendation: remove both from gac-s10b2b, give them to a later story that lists results by feature, and have gac-s10c4a show "No result recorded for this product yet" when no hash exists. Consequence of no: you name the story and the screen that lists rows, and that story is written first.

**B2. Split gac-s10b2b in two.** It has 15 criteria across three surfaces and also edits merged refusal code. Recommendation: gac-s10b2b1 is the view (state notices, product selector, refresh control and outcomes, escaping, a shared wording module); gac-s10b2b2 is the refusal link (the sentence "Or press refresh on the gates view for this product." with a link) plus the live-read time limit and the 10 second memory, and depends on gac-s10b2b1. Consequence of no: one story of about 15 criteria, rating 3, with an edit to merged code and tests.

**B3. The refusal link conflicts with merged tests.** T46 asserts that no refusal mentions refresh, the message is plain JSON text (a link cannot sit inside it), and the refusal carries no product id. Recommendation: for the classes `repository-not-visible`, `fetch-failed`, `timeout`, `not-a-file`, `reader-not-wired`, `provider-unsupported`, `lookup-failed` and malformed, the JSON message ends with the sentence and the body carries a `refreshUrl`; the browser page shows the link; `tenant-mismatch` and `product-not-found` do not mention refresh; T46 and other wording tests are updated in the same story. Consequence of no: drop the refresh sentence from the refusal entirely and keep only the gates-view button.

**B4. A refresh clears the 10 second memory of an unreadable result.** Recommendation: yes, so a person who fixes access and presses refresh is not told "Could not read" for another 10 seconds. Consequence of no: up to 10 seconds of stale notice after a successful refresh.

## Part C. gac-s10c3 (held)

**C1. Split gac-s10c3.** 15 criteria, rating 3, several touchpoints. Recommendation: gac-s10c3a reads the base branch file (the script, the injectable reader, its wiring, the large-file case); gac-s10c3b is the report, the version line, the decision table, the advisory exit code and the check list. Consequence of no: one story of 14 criteria after item C2, rating 3.

**C2. Move the gates view note ("Continuous integration only reports organisation rules on a pull request; it does not block the pull request.") to gac-s10c4a, shown in every state.** The story places it "below c4a's settings", while the build order has c3 before c4a, and the page body is rendered in `renderGatesBody` in `routes/gates.js`, not `gates-panel.js`. Recommendation: accept. Consequence of no: the note goes in `renderGatesBody` directly below the notices block, and c4a's settings go below it.

**C3. A base file over 1 MB is judged as malformed (reason `the file is over 1 MB and cannot be read`), not as `re-run this job`.** Matches the web rule already confirmed (A11 of the first group). Recommendation: accept. Consequence of no: a large file looks like a transient failure forever.

**C4. The report is wrapped so that a fault in it never changes the existing exit code**, printing `ADVISORY (organisation rules): the report could not be produced`. Small mechanical addition; recommendation: accept.

## Part D. gac-s10c4a and gac-s10c4b (held)

**D1. "In force: your organisation" means the effective value differs from the platform value.** The resolver cannot show whether a file set a value equal to the platform's. Recommendation: accept. The Platform column comes from the platform floors loader, the Your organisation column from the resolved settings.

**D2. The high-minimum notice appears when an effective minimum is 10 or more**, with the exact wording `Stories need 10 acceptance criteria to pass, and stories with fewer will fail` (and its Given/When/Then equivalent). Recommendation: accept.

**D3. A recorded hash of `none` is compared (it is a real confirmed absence); a null hash is not compared and is labelled "recorded before rule files existed".** Recommendation: accept.

**D4. Display limits for not recognised keys: at most 20 entries, 100 code points each, then "and N more not shown".** The cap is already in decisions.md; the numbers are the reviewer's. Recommendation: accept (the same numbers as gac-s10b2a AC15).

**D5. Test seam for the layout test (gac-s10c4b).** There is no Playwright start script of its own: one shared server serves more than 80 specs, and in test mode the server deliberately wires no rule reader. Recommendation (option A): follow the existing `gac-s2-gates-view.spec.js` pattern, rendering the real page body with settings built by the real interpreter from the raised fixture, no server change, and make AC6 and AC7 unit tests of the handler in test mode; AC8 and the start script touchpoint are deleted. Option B wires a fixture reader for one named repository in `server.js`, adds `server.js` to the contract and makes it rating 3. Consequence of choosing B: every e2e spec's verdicts must be re-checked.

**D6. B2 classification for gac-s10c4b.** The layout-dependent criteria are AC9 to AC12 (the story says AC10 to AC13 by mistake). Recommendation: automated visual test `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` at widths 320, 767, 768 and 1024 with a 2 pixel tolerance, scoped to block level elements. RISK-ACCEPT is the only alternative.

## Summary of status

| Story | Run 6 outcome | State |
|---|---|---|
| gac-s10b2a | 2 HIGH fixed in the story, run 7 recorded | edited; see its test plan and DoR if present |
| gac-s10b2b | FAIL, 3 HIGH, 8 MEDIUM | held for B1 to B4 |
| gac-s10c3 | PASS, 0 HIGH, 9 MEDIUM | held for C1 to C4 |
| gac-s10c4a | FAIL, 1 HIGH, 8 MEDIUM | held for D1 to D4 and the b2b outcome |
| gac-s10c4b | FAIL, 1 HIGH, 7 MEDIUM | held for D5, D6 |


---

## Owner decisions, 2026-12-19

Hamish King, as engineering lead, 2026-12-19. Given in conversation as "Yes" to "Do you approve the recommendations, and sign off gac-s10b2a to be built?", asked after the decisions above were presented with a recommendation for every item. Every recommendation in this file is approved as written: A1, A2, A3, A4, B1, B2, B3, B4, C1, C2, C3, C4, D1, D2, D3, D4, D5 (option A: render the real page body as `gac-s2-gates-view.spec.js` does, no server change) and D6.

What follows from the approval:
- **gac-s10b2a** is signed off to be built (the DoR record carries the sign-off). Item A2 (`runAndRecord` throws when called without `rules` for a checked stage) is approved as a decision but is a behaviour change on merged code that gac-s10b2a does not specify; it is NOT part of gac-s10b2a and goes into a separate small follow-on story. gac-s10b2a leaves the current behaviour alone and writes no test for it.
- **gac-s10b2b** is split into gac-s10b2b1 (the view) and gac-s10b2b2 (the refusal link plus the live-read memo), with criteria 11 and 15 moved out to a later story that lists results by feature; gac-s10c4a shows "No result recorded for this product yet" meanwhile (B1, B2, B3, B4).
- **gac-s10c3** is split into gac-s10c3a (reading the base file) and gac-s10c3b (the report); the continuous-integration note moves to gac-s10c4a, shown in every state (C1, C2, C3, C4).
- **gac-s10c4a** and **gac-s10c4b** are repaired against the decisions (D1 to D6) and the split outcomes.
- The split and repaired stories are NOT yet signed off: each needs its own review run, test plan, definition of ready and the owner's named sign-off before it is built.
