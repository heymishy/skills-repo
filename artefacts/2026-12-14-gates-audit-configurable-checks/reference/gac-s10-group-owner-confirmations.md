# What the owner must confirm or decide for the first gac-s10 group

**Date:** 2026-12-18
**For:** Hamish King, Platform Owner
**Stories covered:** gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10c1a, gac-s10c1b, gac-s10c2 (their definition of ready records are in `dor/`, all unsigned)
**Sources:** each story's "Review findings answered" and "not yet accepted" text, `decisions.md` (2026-12-18 entries), the nine test plans, and what writing the definition of ready records found.

This is the one list. Each item has a plain statement, my recommendation, and what happens if you say no. You can answer in one reply, for example "accept all recommendations" or "accept all except A4 and E2, and for E1 do X". Items already decided by you earlier are marked as such; they are listed only where the story still says "for the owner to confirm" or where a detail within them is new.

How to read the abbreviations: DoR is definition of ready; GWT is Given/When/Then; H2 is the definition-of-ready check on the count of acceptance criteria and their Given/When/Then form; CSRF is the cross-site request forgery guard; CI is continuous integration.

---

## Part A. Choices the story author made that you have not yet accepted

**A1. A confirmation posted for another organisation's journey is answered 404 (class `tenant-mismatch`).** Stories: gac-s10b1a (AC18), gac-s10b1c1 (AC3). If the person's session belongs to one organisation and the journey to another, the platform reads nothing and answers "not found", and logs the reason `tenant-mismatch`. Recommendation: accept. Consequence of no: choose another status. 403 is not usable because the board turns 403 into "the security token is missing or expired"; 503 would blame the platform for what is a cross-organisation attempt. Either change edits two acceptance criteria and their tests, a small change.

**A2. A rule file path that holds a folder, a link or a submodule is answered 422 (class `not-a-file`).** Story: gac-s10b1c1 (AC3). The repository answered, but the content at the path is unusable, like a malformed file. Recommendation: accept. Consequence of no: it becomes 502 (blamed on GitHub) or 503 (blamed on the platform); both are less accurate, and the recovery sentence ("replace it with a plain file") stays the same.

**A3. A rejected note is cut to its first 100 characters in the recorded result.** Story: gac-s10a1 (AC4). Without the cut, a rejected 10 KB note would be carried into every recorded row. Recommendation: accept. Consequence of no: the full text (up to 10 KB) is stored with each rejection, which makes recorded rows large and puts file text in more places.

**A4. A threshold passed to a validator that is below the platform floor is raised to the floor, and an invalid value becomes the loader's floor (not the fixed number 3).** Story: gac-s10a2 (AC9). Example: a direct caller passes 4 when the platform has raised its floor to 5, and gets 5. Recommendation: accept. Consequence of no: a direct caller could go below a raised platform floor; the no-weakening guarantee would then live only in the interpretation function, so any future caller that skips it could weaken a rule.

**A5. The wording when a readiness file has no story reference header and an organisation has raised its minimum.** Stories: gac-s10a2 (AC17), gac-s10c1a (AC13). The sentence is: `H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked`. The rule itself (fail only when the organisation's effective minimum is above the platform floor) is your option (b) decision of 2026-12-18; only the words are new. Recommendation: accept. Consequence of no: new words; the check list quotes may need re-quoting.

**A6. The command line's names for an unreadable rule file are `read-failed` and `not-a-file`, with the message `Rule file governance/tenant-rules.json could not be read: <name>.`** Story: gac-s10c1b (AC9). Recommendation: accept. Consequence of no: other names or sentence; the tests change, behaviour does not.

**A7. The board's Advance notice does not carry the sentence `Set by your organisation's rule file; the platform minimum is 3.`** Story: gac-s10c1a (stated as accepted but not yet confirmed). The sentence appears on the web warning page and in the refusal for definition of ready, not on the board. Recommendation: accept for this group. Consequence of no: the board view and the relay must change to carry it, which adds `src/web-ui/views/kanban-view.js` to the contract and needs your approval for that file again.

**A8. HTTP 503 for `lookup-failed` (and the other platform faults: reader not wired, product not found, provider unsupported).** Stories: gac-s10b1a (AC17), gac-s10b1c1 (AC3). Your review run 4 decision of 2026-12-18 already approved 503 for the platform faults, so this appears already settled; it is listed because the story still carries it as author-chosen detail. Recommendation: accept. Consequence of no: another status for the four classes; tests change.

**A9. A per-person reachability check, valid for 60 seconds.** Story: gac-s10b1b (AC7 to AC9, AC16 to AC18). A colleague's cached rule file is never shown to a person whose own sign-in cannot read the repository: on a cached read that person triggers one listing of the repository root with their own token, at most once a minute per person and product. Recommendation: accept; it is the way your rule "an unreadable repository is refused for the person who cannot read it" survives a shared cache. Consequence of no: either the cache shows a colleague's text to people without access (it breaks your rule), or every confirmation makes an extra GitHub request (slower, more rate-limit use). The story notes a conditional request (an "has it changed" check that does not count against GitHub's rate limit) as the likely later replacement.

**A10. A product row with a connected owner and repository but no recorded provider is treated as GitHub.** Story: gac-s10b1a (AC5). Rows created before the provider column was filled have it empty, and the connection flow supports only GitHub. Recommendation: accept. Consequence of no: those older products are refused with `provider-unsupported` for every checked confirmation, which stops work on them.

**A11. A rule file over 1 MB is reported as malformed, with the reason `the file is over 1 MB and cannot be read`.** Story: gac-s10b1a (AC12). GitHub returns such a file as empty text, which would otherwise be reported as "the file is empty". It needs one small change to the folder listing in `artefact-fetcher.js` (the entry gains `size`), which is in the contract. Recommendation: accept. Consequence of no: the person sees "the file is empty", which is wrong and unhelpful, or you choose another class (unreadable) and the story is edited.

**A12. The time budgets: 1500 milliseconds for one uncached read across all its requests, tests allow up to 2000 milliseconds, and a stage confirmation can take up to 2 seconds longer for the rule checks.** Stories: gac-s10b1a (AC11), the NFR profile. Recommendation: accept. Consequence of no: other numbers; the tests take the numbers as constants, so it is a small edit. A slow response body can still exceed the 1500 milliseconds (accepted in the story).

**A13. One refresh per product every 30 seconds; a failed refresh does not start the 30 seconds.** Story: gac-s10b1b (AC11, AC19). Recommendation: accept. Consequence of no: another window; a longer one slows people who fixed their file, a shorter one allows more GitHub reads.

**A14. The fixture floors of 40 and 5.** Story: gac-s10a2 (AC13). The frozen record of old verdicts fails (does not skip) when fewer than 40 entries still match, or fewer than 5 matching entries fail H2; you regenerate it in a reviewed pull request when the count falls within 10 of a floor. Recommendation: accept. Consequence of no: other numbers, or a different upkeep rule; without a floor the proof of "no verdict changed" erodes silently as files drift.

**A15. The sampling rule for the web replay.** Story: gac-s10c1a (AC10). Recorded verdicts are replayed for every entry at the first web call site and for a sample of 20 full confirms at the second (up to 8 failing entries and never fewer than 5 when the fixture has them, the rest passing), because each second-site run is a full confirm of about 570 entries otherwise. Recommendation: accept. Consequence of no: replay all of them at the second site, which makes that test run for minutes.

**A16. The size and length limits as measured.** Story: gac-s10a1. 10240 bytes of the normalised text (bytes, not characters, checked before parsing), a note of at most 500 characters (counted as Unicode code points), and a file hash that ignores a leading byte order mark and treats Windows and Unix line endings as the same. These are the format's own 10 KB and 500 characters, made exact. Recommendation: accept. Consequence of no: different limits or hash rule; the hash rule in particular must stay one function because the recorded hash and the command line's printed hash must agree.

**A17. The refusal on the journey form is a titled page sent with the refusal's own status.** Story: gac-s10b1c2 (AC5). Recommendation: accept. Consequence of no: raw JSON would show in the browser on the main journey form.

**A18. The stories route guard acts only after the definition stage has completed, and otherwise behaves as today.** Stories: gac-s10b1c1 (AC12). Recommendation: accept. Consequence of no: the guard would act earlier and could refuse requests the platform serves today.

---

## Part B. Clarifications beyond the three you accepted

You accepted exactly three on 2026-12-18 (the schema version is required, duplicate and prototype-pollution keys reject the file, a Given/When/Then minimum above the criteria minimum is rejected) plus the change that a malformed file is refused. The story still lists these as proposed by the author:

**B1. A note with a control character (a newline, a tab, anything from U+0000 to U+001F, or U+007F) is rejected on its own; the rest of the file is still used.** Story: gac-s10a1 (AC4). Recommendation: accept; it keeps the note a single plain line. Consequence of no: notes may contain line breaks, which then need escaping wherever the note is shown (gac-s19).

**B2. A threshold written `4.0` or `1e1` is accepted as 4 and 10.** Story: gac-s10a1 (AC5). JSON has no separate integer type. A string, a boolean, `null`, a fraction (4.5) or a value above 20 is rejected for that setting alone. Recommendation: accept. Consequence of no: `4.0` would be rejected as not a whole number, which surprises people whose editors write it that way.

**B3. A `thresholds` or `modes` section that is not an object is rejected as a whole section, and valid JSON that is not an object is malformed.** Story: gac-s10a1 (AC6, AC8). Recommendation: accept. Consequence of no: a stricter rule (the whole file refused) or a looser one (the section ignored); tests change.

---

## Part C. Stated limits (true as built, not bugs)

**C1. On the web, the definition stage counts acceptance criteria across the whole consolidated definition file, so a raised criteria minimum rarely fails there for a feature with several stories.** Story: gac-s10c1a (AC6, AC7). The per-story minimum bites at definition of ready, where one story is read. Recommendation: accept as a recorded risk. Consequence of no: a separate story is needed to count per story at the definition stage; it is not part of this group.

**C2. The command line is advisory for an organisation's own rules, and nothing outside the web enforces an organisation's minimum for `definition-complete`.** Story: gac-s10c1b. The command line judges the working copy file, so deleting or reverting the file locally gives the platform values; CI reports only the definition-of-ready checks. Failing closed on an unreadable or malformed file is still done (your rule). Recommendation: accept. Consequence of no: a decision on making CI or the command line enforce it, which is larger than this group (see C4).

**C3. The cache is per server process, so two machines can serve different versions of a rule file for up to 5 minutes, and a confirmation can use a copy up to 5 minutes old in either direction.** Story: gac-s10b1b. The recorded hash says which version was used; a refresh reaches one machine only. A real two-machine deployment cannot be tested here. Recommendation: accept (already in `decisions.md`). Consequence of no: a shared cache, which is out of scope.

**C4. CI is advisory for organisation rules.** You decided this on 2026-12-18 (option b). Listed for completeness; gac-s10c3 is outside this group. Recommendation: no change.

---

## Part D. Accepted gaps and follow-ons

**D1. A journey created without a product gets the `no-product` state: the platform values apply, no read is made, and it is recorded and shown, not refused.** Decided by you on 2026-12-18. A follow-on story, `gac-s10-require-product` (make a product required for a new journey when the tenant has a connected product), is named but not written. Recommendation: write it after this group. Consequence of not writing it: an organisation's rule file never applies to journeys created without a product.

**D2. The behaviour of header-less readiness files for the platform's own checks is unchanged.** Decided by you (option b). For an organisation with no file, or no raised value, checks H2 to H9 are still skipped for about 217 of 786 existing readiness files exactly as today. Recommendation: accept. Consequence of no: a separate change to the platform's own behaviour, which could newly fail old stories.

**D3. Smaller accepted gaps already in the stories:** a slow response body can exceed the 1500 millisecond timer; an empty repository (no commits) shows as `repository-not-visible`; no last known good copy and no stored product-level credential. Recommendation: accept.

---

## Part E. New items found while writing the definition of ready records

**E1. Release order: gac-s10b1c1 must not reach production without gac-s10b1c2.** Once b1c1 merges, every checked confirmation for a product with a connected repository calls the resolver; until b1c2 wires the real reader, production answers 503 `reader-not-wired` to every such confirmation. Recommendation: merge b1c1 and b1c2 before the next production deploy that contains b1c1, and ideally gac-s10c1a too (the story already says it ships with that story or that story follows promptly). Consequence of no: a window in which confirmations are refused for every product with a connected repository.

**E2. Approval to edit five existing tests, one line each.** Story: gac-s10b1c1. `tests/check-acdg-s1-commit-guard.js`, `check-acdg-s2-durability-signal.js`, `check-das-s1-commit-artefact-git-fallback.js`, `check-jrf-s2-register-product-feature-journeys.js` and `check-s3.3-advisory-wip-limits.js` drive the gate confirm with a product id and set no test mode, so they would start refusing once the handler reads the rule file. The same kind of one-line edit was approved for four tests in gac-s4. The two test plans each pointed at the other story to do it; I decided gac-s10b1c1 owns it. Recommendation: approve. Consequence of no: the builder must instead wire a reader and a database pool that answers the new query inside each of the five tests, which is a larger edit of old tests.

**E3. gac-s10a2 edits `src/web-ui/modules/gate-check-results.js` (small).** `readCheckModes` calls the shared `readModesFile` and `setModesPath` is re-exported. The story text puts `readCheckModes` under gac-s10c2, but its own tests need it now. Recommendation: approve. Consequence of no: those tests (T30, T76, T77) cannot pass and the edit moves to c2, leaving a2 incomplete.

**E4. The command line's loader goes in a new file, `src/enforcement/working-copy-rules.js`.** Story: gac-s10c1b names a loader "beside `platform-floors.js`" without a file. Recommendation: accept. Consequence of no: it goes inside `platform-floors.js`, which then reads both the platform's files and a working copy file.

**E5. Mark gac-s10b1c2 as a story with a design system track (`hasDesignSystemTrack: true`).** It adds an HTML refusal page in `src/web-ui/`; the flag is absent from every gac-s10 entry today, so the automatic colour check is skipped. I ran the check on the touched existing files and they pass. Recommendation: set the flag when the pipeline state is next updated (I did not touch the state file). Consequence of no: the colour check is manual only for this story.

**E6. Two optional manual aids in gac-s10b1c2's test file (`--write-samples` and `--serve-fake-github`).** The test plan proposes them so a non-engineer can see the refusal page and the board alert locally. Not acceptance criteria. Recommendation: allow them inside the same test file only. Consequence of no: the verification script's manual steps rely on its fallback method.

**E7. gac-s10c2 has an undeclared dependency on gac-s10c1b** (it reuses that story's fixture folder). Recommendation: build c1b before c2, which the stated build order already does; no change to the stories needed beyond a note. Consequence of no: c2's command line guard test has no fixture.

**E8. Wording to fix in the stories (no behaviour change).** gac-s10b1a says its adapter wiring criteria are in gac-s10b1c1; they are in gac-s10b1c2 (AC6, AC7). gac-s10c2 says its 422 is "not the 502 refusal of gac-s10b1c1" though that story uses several statuses. The nine stories' own "Definition of Ready Pre-check" boxes are unticked. Recommendation: a short wording pass after sign-off, or accept as is. Consequence of no: a builder reading only the story text could go to the wrong story for the wiring, which the DoR records already point correctly.

**E9. gac-s10b1c1 and gac-s10b1c2 were reviewed only as the pre-split story gac-s10b1c.** The test plans then pinned their names and sentences, and the DoR checks found no gap. Recommendation: accept. Consequence of no: a short extra review pass on the two halves before sign-off.

**E10. The sign-off itself.** Each of the nine records ends "Signed off by: Awaiting the owner's sign-off" and Proceed is "Yes, once the owner signs off". Oversight is High (the epic's own level). One reply such as "As engineering lead, I sign off gac-s10a1, a2, b1a, b1b, b1c1, b1c2, c1a, c1b and c2 to be built" is enough, with any exceptions from the items above.

---

## What happens next if you accept everything

The builder follows the order in each record's "Merge first" line: gac-s10a1, then gac-s10a2 (with the frozen fixture committed before any validator edit), then gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, then gac-s10c1a, gac-s10c1b, gac-s10c2. The recording and view stories (gac-s10b2a, gac-s10b2b, gac-s10c3, gac-s10c4a, gac-s10c4b) come after and are not covered here.

---

## Done since this list was written

E5 is done (the design system flag is set on gac-s10b1c2 in the pipeline state), E7 is done (gac-s10c2 now lists gac-s10c1b as upstream) and the first part of E8 is done (gac-s10b1a now points to gac-s10b1c2 for the wiring criteria). The unticked pre-check boxes and the c2 wording remain.
