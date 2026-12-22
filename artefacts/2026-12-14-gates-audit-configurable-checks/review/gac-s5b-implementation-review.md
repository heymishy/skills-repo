# Implementation review: gac-s5b mark a piece of work's status on the diagram, select a gate on it, and link it from every stage screen

**Branch:** feature/gac-s5b (builder commits 3117005d7 test, 25f61fcf6 marks, 00e6b8682 link; reviewer additions in the commit that carries this record). **Verdict:** PASS WITH FINDINGS. No HIGH or MEDIUM finding. Four LOW findings: one cosmetic (marks crossing dashed lines in the dense wide picture, accepted for the owner's 768 pixel review), one fixed by added tests (several mutants survived the builder's 31 tests), and two accepted as unobservable. The return address of the Escape script cannot leave the site.

## Spec and quality

- Branch base is 97bdc1af2, which is also the current origin/master, so merging origin/master changes nothing. A scratch merge (`git merge --no-commit` of the branch into a detached origin/master worktree, removed afterwards) merged cleanly with no conflict.
- Scope matches the DoR contract: `modules/work-status.js` (MARKS, `statusLink`, `renderStageResults`, optional view argument), `modules/gates-svg.js` (optional status argument, `drawMarkKey`, `MARK_CSS`), `routes/gates.js` (`renderWorkBody`, `?gate=` on the work page, `panelScript(back)`), the three navigator bars (`journey.js` twice, `skills.js` once), the notice page (`modules/gate-check-results.js`, `handleGetGateNotice`), one capability matrix entry, the plan, the new test file and the spec. Nothing in the exclusion list was edited.
- No-status output is byte-identical. I rendered `drawWide` and `drawNarrow` from the origin/master copy of `gates-svg.js` and from the branch copy for two pictures (with and without the real artefact names) and four no-status values (absent, null, `{}`, `{stages: []}`): all 16 comparisons are equal. `DIAGRAM_CSS` is untouched (marks use a separate `MARK_CSS` used only by the work page). The builder's own test cannot see this (it compares the function with itself, correctly, because a test must not compare files with origin/master); added T33 pins the plain size (1150 by 950; narrow gains exactly 13 rows of 30 pixels only when marked) so a change to the plain picture is caught.
- Return address (headline risk b). The address is never read from a request. `panelScript(back)` is called with `'/gates/work/' + encodeURIComponent(view.journeyId)` where the journey id has already passed `workJourneyId` (letters, digits, underscore, hyphen only, 100 characters at most) and the journey lookup. Inside the script builder the value must also match `^\/[A-Za-z0-9_%\/-]*$` or the default `/gates` is used, so a quote, backslash, colon, dot, space, line break or `<` can never reach the string literal. The prefix is fixed, so `//evil.example`, `https://evil.example` and `javascript:` cannot be produced. The `?gate=` value is only matched against the picture's own gate list and never echoed. Added T38 feeds ten hostile ids straight to `renderWorkBody` (including `//evil.example`, `https://evil.example`, `javascript:alert(1)`, backslashes, a quote break-out, CRLF, `%2F%2F`, `</script>`, `../`) and asserts the address in the script is a single plain literal that is `/gates` or `/gates/work/<encoded>` with no colon, backslash or double slash; added T39 sends ten hostile `gate` values through the real handler and asserts nothing is selected, nothing is echoed and Escape still returns to the work address. No open redirect or script break-out found.
- Tenant check (c). The 404 check in `handleGetWorkStatus` runs before anything is read and the new gate and marks code sits after it, so they cannot show another organisation's data. Added T37 proves another organisation's journey, an ownerless journey and an unknown id give one and the same 404 body on `?gate=` and show no slug, panel or mark. Mutation M27 (check bypassed) is killed by that test and by the gac-s5a file.
- Recorded results only (ADR-002, d). Marks come from `buildWorkStatus` states (the gac-s5a vocabulary), through `MARKS`, one shape per phrase (nine phrases, nine shapes; T4 walks the exported vocabulary and asserts distinct shapes and that MARKS holds exactly the vocabulary). The phrase is drawn as text next to a shape, so colour is never the only signal. The picture never computes a state.
- Escaping (e). The mark text, `data-state`, `data-mark-stage`, the stage name in the results block and the Close address are escaped; the journey id in `statusLink` is encoded. `statusLink` returns an empty string, without throwing, for anything that is not a non-empty string, so a page with no journey id has no link. The skills page only builds its bar when it has a journey, so no link appears there without one.
- Navigator markup and citations (e). All 60 neighbour test files that drive the stage review, stage view, notice, live session, gates view and gac-s5a pages (found by search) pass. The three journey.js edits are one-line in-place edits at lines 835, 1114 and 3327, so no line moved: `tests/check-gac-s1-check-list.js` (56 of 56) and `scripts/check-gate-list.js` (124 entries match) pass.
- Work page now builds its picture with the real artefact names (builder deviation 6). They are read from the repository's own governance file, so there is no tenant data. No output of the work page depends on them (the names appear only in the stage notes of the plain gates list, which the work page does not show), so the change is harmless and unobservable (finding L4).
- Layout (g). I rendered the page at 390, 768, 1100 and 1400 pixels with real and with every-phrase states and looked at the pictures. The track is clean: every mark sits under its stage and no text meets other text. The wide picture is readable and no two texts touch (checked by a bounding box test of mark text against every other text at all four widths: none), but several marks sit across dashed connectors or the edge of the Verify and Branch and plan boxes in the dense inner loop (finding L1). The 768 pixel rule: below 1100 the track shows and the wide picture is hidden, so 767, 768 and 769 all show the track; the list details move beside the name from 769. The spec pins this: mutation M12 (the 769 breakpoint moved to 770) fails E5 at 769, and M13 (the 1099 breakpoint moved to 999) fails E2. This closes gac-s5a finding L5.
- Design tokens: `scripts/check-design-tokens.js --base origin/master` passes for all six edited source files (H-DESIGN PASS each).
- No test compares any file with origin/master (h): confirmed by reading the file; T28 is correctly a hand-run command. (i): no case posts a form, so no product id is seeded; the spec's real-route cases only read pages.
- Test quality. The builder's 31 tests really assert their criteria for AC1, AC2 (partly, see L2), AC3, AC4, AC5, AC6, AC7 and AC8. Weak spots found by mutation are listed under L2 and are fixed by added tests T32 to T40.

## Timings (seconds, wall time alone, with Node start-up, Windows)

| File | Runs |
|---|---|
| `tests/check-gac-s5b-work-picture.js` (38 passed, 0 failed after additions; 29 before) | 0.7, 0.7 (the file's own timer: 0.7) |
| `tests/e2e/gac-s5b-work-picture.spec.js` (11 passed) | 15 (wall 16) |
| 60 neighbour files, one at a time | 0 to 44 each; slowest `check-gac-s10b2b1-gates-view-notices.js` 44, `check-gac-s10b2a-rule-columns.js` 28, `check-gac-s10b1c2-relay-wiring.js` 22, `check-gac-s10c3a-base-rules-reader.js` 19, `check-gac-s10c1b-cli-thresholds.js` 14; all exit 0 |

## Mutations (source restored with `git checkout -- <file>` and `git status --short` checked after each; first run of `tests/check-gac-s5b-work-picture.js`, spec for the two layout rows)

| # | Mutation | Result | Killed by |
|---|---|---|---|
| M1 | two phrases share a shape (Passed uses play) | killed | T4, T6 |
| M2 | MARKS entry removed for Still to come | killed | T4 |
| M3 | Blocked given the warning shape | killed | T4, T6 |
| M4 | `statusLink` gives a link for an empty id | killed | T23 |
| M5 | id not encoded in the link | killed | T22 |
| M6 | link text changed | killed | T16 to T21 |
| M7 | link address changed to `/gates/<id>` | killed | T16, T22, T17 to T21 |
| M8 | `statusLink` accepts numbers | killed | T23, T24, T20 |
| M9 | stage name in the results block not escaped | survived; killed by added T35 | T35 |
| M10 | results block drops the state phrase | killed | T7, T8 |
| M11 | results block drops the story blocks | killed | T7 |
| M12 | 769 pixel breakpoint moved to 770 | killed (spec) | E5 |
| M13 | 1099 pixel breakpoint moved to 999 | killed (spec) | E2 |
| M14 | `beforeList` ignored by `renderWorkStatus` | killed | T3, T7 to T11 |
| M15 | `shapeOf` always returns one shape | killed | T4, T6 |
| M16 | mark drawn without its shape (box and text only) | survived (T4 accepted the label box as a shape); killed by added T32 | T32 |
| M17 | mark text not escaped | killed | T27 |
| M18 | `data-state` attribute not escaped | killed | T27 |
| M19 | `data-mark-stage` not escaped | survived; equivalent in practice (stage keys come from the fixed check list, not from a person) | none possible |
| M20 | plain wide picture always the marked height | survived; killed by added T33 | T33 |
| M21 | plain track always has the taller rows | survived; killed by added T33 | T33 |
| M22 | `WIDE_MARK_AT` removed | killed | T1, T3 to T5, T7 to T12 |
| M23 | no mark for Blocked | killed | T1, T2, T4, T5 |
| M24 | key drops the first phrase | killed | T6 |
| M25 | track draws no mark for stages without a gate | killed | T2, T3, T5 |
| M26 | clamp of the mark inside the picture removed | survived; equivalent for the current vocabulary (longest phrase is 38 characters, and no phrase could overflow even without it; a phrase wider than the picture could not fit anyway), so dead code | none possible |
| M27 | `stateOf` ignores the stage key | killed | T1 to T5 |
| M28 | tenant check bypassed on the work page | survived the new file; killed by the gac-s5a file; killed by added T37 | gac-s5a tests, T37 |
| M29 | unknown gate does not give the notice | killed | T10 |
| M30 | `?gate=` ignored | killed | T7 to T10 |
| M31 | selected gate id taken from the request text | survived; equivalent mutant (the panel is built only when the text equals a real gate id) | none possible |
| M32 | return address not validated | survived; killed by added T38 | T38 |
| M33 | Escape always returns to `/gates` | killed | T11 |
| M34 | Close link not rewritten to the work page | killed | T9 |
| M35 | work base address not encoded | survived; killed by added T38 | T38 |
| M36 | gate links keep pointing at `/gates` | killed | T9 |
| M37 | selected gate not marked | killed | T7 |
| M38 | results block of the stage omitted | killed | T7, T8 |
| M39 | results block of the wrong stage | killed | T7, T8 |
| M40 | work page builds the picture without the real artefact names | survived; equivalent (nothing the work page shows depends on them, see L4) | none possible |
| M41 | work page draws the plain pictures (no status) | killed | T3 |
| M42 | key not shown on the work page | survived; killed by added T35 | T35 |
| M43 | stage review bar without the link | killed | T17 |
| M44 | stage view bar without the link | killed | T18 |
| M45 | stage view link names the feature slug, not the journey | killed | T18, T41 |
| M46 | notice route does not pass the journey id | killed | T21 |
| M47 | live session bar without the link | killed | T19 |
| M48 | live session link built from the session id | killed | T19 |
| M49 | live session link shown without a journey id | survived; equivalent (the bar is only built when the session has a journey id) | none possible |
| M50 | notice page link omitted | killed | T20, T21 |
| M51 | notice page link shown without a journey id | killed | T20 |

51 mutations ran. 38 killed by the builder's tests (including the two layout rows by the spec), 8 survived and are killed by tests added here (M9, M16, M20, M21, M28 by T37, M32, M35, M42), 5 are equivalent or unobservable and cannot be killed (M19, M26, M31, M40, M49). After the additions the file has 38 tests and all pass. The survivors were re-run against the new file and are killed as shown.

## Findings

- L1 (accepted, for the owner's manual 768 pixel and wide screen review): in the dense inner loop of the wide picture a few marks sit across a dashed connector or touch the edge of a stage box (for example "Passed, checks not recorded" under Verify, "Not part of the web journey" under Build, test first, and "Passed with failed checks (warns only)" under Branch and plan). Each mark has its own filled label box, so the words and shape stay readable and no mark text overlaps other text (checked at 390, 768, 1100 and 1400 pixels); it is a polish matter. The spec checks that each phrase is non-empty and inside the picture, not that it is clear of lines, so this is not caught automatically. The builder's note that a long phrase can still cross a line is correct.
- L2 (fixed): the builder's tests let through mutants M9, M16, M20, M21, M28 (the new file alone), M32, M35 and M42. Added T32 to T35 and T37 to T41 (T36 was dropped: its subject, M40, is unobservable): a shape element besides the label box (T32); plain picture size and the marked growth of exactly 13 rows by 30 pixels (T33); a long phrase stays inside both pictures (T34); the key and an escaped stage name on the work page (T35); tenant refusals on the gate path for another organisation, an ownerless journey and an unknown id, all the same body (T37); the Escape address for ten hostile ids (T38); ten hostile and repeated `gate` values through the real handler (T39); no link for a session without a journey id (T40); both bars name their own journey (T41 is listed as T41 in the file's section header text only; the file holds T32 to T40, with the review and view bars covered by T41 inside it, 38 tests in total counting T15 and T28 as absent by design).
- L3 (accepted): M19, M26, M31, M40 and M49 are unobservable. M26 shows the clamp guard in `markLabel` is dead for the current vocabulary; it is harmless and protects a longer phrase added later.
- L4 (accepted): builder deviation 6 (the work page passes the real artefact names to `buildPicture`) changes nothing the page shows today; it keeps the picture identical to the one the gates view builds, which is the stated reason. No regression and no tenant data.

## Controls

`tests/check-gac-s1-check-list.js` 56 of 56 and `scripts/check-gate-list.js` pass. `scripts/check-design-tokens.js --base origin/master` passes for the six edited sources. The new file 38 of 38; the spec 11 of 11; 60 neighbour files exit 0. The working tree was clean after every mutation. The test runs create `workspace/journeys/` folders; I removed them (they were created by my own runs).

## What could not be run

The owner's manual 768 pixel review of the layout; a screen reader pass; a Linux or CI browser run (the spec ran on Windows only, which the capability matrix entry already says); staging.
