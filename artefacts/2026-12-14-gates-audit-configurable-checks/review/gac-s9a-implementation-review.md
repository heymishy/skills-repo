# Implementation review: gac-s9a the gate panel shows each AI check's reliability and whether people checked the judge

**Branch:** feature/gac-s9a (builder commits ee6605588 test and ffd7342f4 feat; reviewer additions in the commits that carry this record). **Verdict:** PASS WITH FINDINGS. No HIGH finding. One MEDIUM finding (an agreement line that contradicts itself was shown as people having checked the judge) fixed in this review, plus one LOW fixed (counts in a rate were not cut at 200 characters). Four further LOW findings accepted or put to the owner.

## Spec and quality

- Scope matches the DoR contract: new `src/web-ui/modules/gates-evidence.js`, edits to `src/web-ui/modules/gates-panel.js`, one line in `src/web-ui/routes/gates.js` (passes `evidence` and `now` from `deps`), one entry in `tests/e2e/capability-matrix.json`, the plan, and the new test and spec files. `src/enforcement/eval-store.js` is not edited.
- (a) Live panel: the real `governance/eval-results.jsonl` and `governance/judge-labels.jsonl` are both zero bytes. I ran the old panel (`git show origin/master:src/web-ui/modules/gates-panel.js`, placed in a temporary scratch module and deleted) and the new one over all 9 real gates: the rendered output is identical for every gate once the style block is ignored, so every gate reads exactly `Not measured` with its existing text and no table. T15b asserts the same and also calls the real route.
- (b) Currency rule: the story states the rule (at most 90 days, and until the model, the cases or the rule change) and says the date, the model and the two hashes are tested; it does not demand one place. `eval-store.js` holds only the two-hash half (`isResultCurrent`) and is outside the contract, so keeping the 90 day and model halves in `gates-evidence.js` (`oldReasons`) is a fair reading; the hashes still go through the one shared function. Boundaries: day 90 is current and day 91 old (T5; M01, M02, M03 killed), the model equal or different (T6, M04), a model missing from the configuration counts as old (R1, M05), each hash alone (T6, M07, M08), an unparseable date is old (R1, M09). The reasons follow into the row (`Old result, not current` with the reason in brackets) and the headline: `Measured` when at least one criterion is current, `Uncovered` when results exist and none is current (T7, M10 to M13). A result dated in the future counts as current (see L3).
- (c) The headline words are exactly `Measured`, `Uncovered` and `Not measured` and stay text; with no result for the gate the panel keeps the original object (P17 killed).
- (d) `not checked against people` is shown unless an agreement line of the same refresh exists (T3, T4, R2: matched by refresh, latest of two wins). When it exists the row shows agreement, sample size, number of skills, labeller names and date and still says the figure is the judge's own score (T4; M17 to M20 killed). The builder reads the labels file with its own small parser, not the labelling module's reader, which the story's architecture constraint and test N2 of gac-s9b forbid in the web process. That parser accepted a line that contradicts itself (see M1 below); fixed.
- (e) The web process requires only `eval-store.js` from the enforcement side (T13b; M37 and M38 killed). Joining the labels file name from parts (`['judge', 'labels.jsonl'].join('-')`) is a fair reading rather than a hack: the gac-s9b hygiene test N2 forbids that file name under `src/web-ui` precisely to stop a require of the labelling module, and this module reads the data file, which is allowed; the cost is a slightly odd line, and its comment says why. The file the module reads is the same one (verified by T13 and T15).
- (f) Everything shown is escaped (`escHtml` in `renderEvidence`) and bounded with `cut` (200 characters, labeller names 80, counts 20). Skill, criterion and check names come from the repository's check list, not from the files. Unreadable lines are skipped and counted in one line (singular and plural both correct). A missing labels file is treated like a missing results file: the notice `The evaluation results could not be read` and `Not measured` even when results exist. That reading is defensible (story AC5 says a missing store reads that way, and it fails closed) but it hides valid results because an optional file is absent; see L2.
- (g) Markup: `<table>` with `<caption>`, `<th scope="col">` and a `<th scope="row">` per criterion, every status a word. Layout: the table sits in its own full-width block after the three columns (`grid-column:1/-1`). DESIGN.md says tables have an uppercase 10.5 pixel muted header, `--line-2` row dividers and no vertical borders, and requires explicit behaviour below 768 pixels with `minmax(0,1fr)` for grids (its own artefact viewer rule uses `minmax(0,1fr)`), so deviation 5 (`1fr` to `minmax(0,1fr)` at 1099 and below, `min-width:0` on grid children) agrees with it; deviation 4 (own full-width block) is a sound choice because nine columns do not fit a third of the panel. The existing gac-s3 panel test (36) and spec (11 passed) and the gac-s2 view test (50) still pass, and the identical-output check in (a) shows the old panel markup is unchanged; the old three column grid rule `repeat(3,1fr)` is untouched, so the old layout is covered. The builder's spec had no assertion at 1100 pixels or wider, where the three column layout (and the reason for deviation 4) actually applies; I added E7 (1280 pixels). One further accessibility note: below 769 pixels the table elements become `display:block`, which drops table semantics in some screen readers (L4, accepted: the story asks for stacked blocks at those widths).
- (h) No per-organisation text can reach the module: its inputs are the repository root, the platform-wide files and the clock; no session or tenant value is passed in.
- Every acceptance criterion has a real assertion: AC1 (T1, T2, R7), AC2 (T3, T4, R2, R4, R14), AC3 (T5, T6, T7, R1, R5, R11), AC4 (T8, T9, T15b, R6), AC5 (T10, T11, T12, R3, R9, R10, R12, R13, R15), AC6 (T2, T13, T13b, T14), AC7 and AC8 (spec E1 to E5, E7), AC9 (T17), AC10 (T18, E6). T14 is a timing test with a 200 millisecond bound (measured far below).

## Timings (wall time alone, with Node start-up, Windows)

| File | Result |
|---|---|
| `tests/check-gac-s9a-gate-reliability.js` | 34 passed, 0 failed, 2.1 s |
| `tests/e2e/gac-s9a-gate-reliability.spec.js` (Playwright, NODE_ENV=test) | 9 passed (builder 7, E7 and E8 added), 7.3 s |
| `tests/e2e/gac-s3-gate-panel.spec.js` | 11 passed, 19 s |
| `tests/check-gac-s3-gate-panel.js` | 36 passed |
| `tests/check-gac-s2-gates-view.js` | 50 passed |
| `tests/check-gac-s9b-judge-labels.js` | 27 passed |
| `tests/check-gac-s8a-eval-refresh.js` | 34 passed (4.9 s by its own timer) |
| `tests/check-gac-s7-eval-coverage.js` | 37 passed |
| `tests/check-gac-s19-rule-text.js` | 45 passed (0.3 s) |
| `tests/check-gac-s20-results-list.js` | 50 passed (1.3 s) |
| `tests/check-gac-s10c4b-gates-states.js` | 37 passed (0.6 s) |
| `tests/check-gac-s1-check-list.js` | 56 passed |
| `scripts/check-gate-list.js` | OK, 124 entries |
| `scripts/check-design-tokens.js --base origin/master` on gates-panel.js, gates-evidence.js, routes/gates.js | H-DESIGN PASS on all three |

## Mutations (file restored with `git checkout -- <file>` and `git status --short` checked after each)

Node file runs are of `tests/check-gac-s9a-gate-reliability.js`; CSS runs are of the Playwright spec. 82 mutations ran. "Builder tests" means the builder's 19 tests (T1 to T18, T15b); R and E7/E8 are my additions. Note: my first harness run restored `gates-evidence.js` over my uncommitted fixes; I re-applied them, committed, and re-ran every mutation that depended on them, so the results below are from the committed tree.

| # | Mutation | Result | Killed by |
|---|---|---|---|
| M01 | day 90 counted as old (`>=`) | killed | T5 |
| M02 | limit 89 days | killed | T5 |
| M03 | limit 91 days | killed | T5 |
| M04 | model compare removed | killed | T6 |
| M05 | missing configured model counts as current | survived builder tests; killed by added R1 | R1 |
| M06 | both hash checks removed | killed | T6 |
| M07 | case hash check removed | killed | T6 |
| M08 | rule hash check removed | killed | T6 |
| M09 | unparseable date counts as current | survived; killed by R1 | R1 |
| M10 | headline Measured and Uncovered swapped | killed | T1, T7 |
| M11 | no result reads Uncovered | killed | T9, T14, T15b |
| M12 | Measured needs all current | killed | T1, T7 |
| M13 | Measured needs two current | killed | T1, T7 |
| M14 | agreement not matched on refresh | survived; killed by R2 | R2 |
| M15 | not-checked words dropped | killed | T3 |
| M16 | unchecked shown even with an agreement | killed | T4, T12 |
| M17 | sample size dropped from agreement line | killed | T4 |
| M18 | labeller names dropped | killed | T4, T12 |
| M19 | agreement date dropped | killed | T4 |
| M20 | skills count dropped | killed | T4 |
| M21 | first agreement wins instead of latest | survived; killed by R2 | R2 |
| M22 | cut limit 2000 | killed | T12 |
| M23 | cut without visible `...` | killed | T12 |
| M24 | skipped count ignores labels file lines | survived; killed by R3 | R3 |
| M25 | skipped count ignores store lines | killed | T11 |
| M26 | skipped count off by one | killed | T9, T11, T15b |
| M27 | unknown label kind not counted | survived; killed by R3 | R3 |
| M28 | agreement missing fields not skipped | survived; killed by R14 (after fix; subsumed by consistency for some fields) | R14 |
| M29 | hash cache key ignores the root | survived; killed by R5 | R5 |
| M30 | reset does not clear the cache | survived; killed by R5 | R5 |
| M31 | read error rethrown (panel fails) | killed | T10 |
| M32 | oldest refresh line used for not-run reasons | survived; killed by R6 | R6 |
| M33 | uncovered mapping status ignored | killed | T8 |
| M34 | rate rounded down | survived; killed by R7 | R7 |
| M35 | agreement rounded down | survived; killed by R7 | R7 |
| M36 | null rate not `no runs` | survived; killed by R7 | R7 |
| M37 | evaluation engine required by the web module | killed | T13b |
| M38 | labelling module required by the web module | killed | T13b |
| M39 | byte order mark kept in configuration | survived; killed by R8 | R8 |
| M40 | CRLF in labels file not normalised | equivalent mutant (`JSON.parse` tolerates a trailing carriage return and blank lines are skipped) | none possible |
| M41 | criterion name not cut | survived; killed by R15 | R15 |
| M42 | model not cut | survived; killed by R9 | R9 |
| M43 | judge model not cut | survived; killed by R9 | R9 |
| M44 | date not cut | survived; killed by R9 | R9 |
| M45 | labeller not cut | survived; killed by R9 | R9 |
| M46 | not-run reason not cut | killed | T12 |
| M47 | pass mark and runs not cut | survived; killed by R9 | R9 |
| M48 | detection counts not cut | killed (after the L1 fix) | R9 |
| M49 | agreement consistency check removed | killed | R4 |
| M50 | agreement divided-by check removed | killed | R4 |
| M51 | agreed range check removed | killed | R4 |
| M52 | empty labellers allowed | killed | R4 |
| M53 | missing labels file read as no labels | killed (pins the current reading, L2) | R12 |
| P01 | rule gates read evidence (`gate.kind === 'ai'` replaced by true) | equivalent mutant (a rule gate has no `evaluations`, so no row or headline can change) | none possible |
| P02 | `th scope="row"` removed | killed | T18 |
| P03 | `th scope="col"` removed | killed | T18 |
| P04 | caption removed | killed | T18 |
| P05 | criterion name unescaped | survived; killed by R13 | R13 |
| P06 | status and reason unescaped | survived; killed by R13 | R13 |
| P07 | model unescaped | killed | T12 |
| P08 | judge text unescaped | killed | T12 |
| P09 | date unescaped | survived; killed by R9 | R9 |
| P10 | pass mark and runs unescaped | survived; killed by R9 | R9 |
| P11 | detection unescaped | survived; killed by R9 | R9 |
| P12 | row id attribute unescaped | survived; killed by R13 | R13 |
| P13 | could-not-be-read notice removed | killed | T10 |
| P14 | skipped-lines notice removed | killed | T11 |
| P15 | `1 lines` instead of `1 line` | survived; killed by R10 | R10 |
| P16 | notice not shown when only skipped lines | survived; killed by R10 | R10 |
| P17 | Not measured not kept (status always from evidence) | killed | T9, T10, T15b |
| P18 | Measured text counts wrongly | survived; killed by R11 | R11 |
| P19 | Uncovered text dropped | survived; killed by R11 | R11 |
| P20 | table block missing | killed | T1 to T4 and more |
| P22 | rows shown with no result at all | survived; killed by R10 | R10 |
| C01 | `grid-column:1/-1` removed | killed | spec E7 (and E1) |
| C02 | `min-width:0` on grid children removed | equivalent in practice (`overflow-wrap:anywhere` already makes the children shrink); survives | none |
| C03 | `minmax(0,1fr)` back to `1fr` | equivalent in practice (same reason); survives | none |
| C04 | table stacking at 768 removed | killed | E2/E3 |
| C05 | `overflow-wrap` on cells removed | equivalent in practice (inherited from `.gp-ev`); survives | none |
| C06 | table placed in column 3 (`grid-column:3`) | killed | E7 |
| C07 | per-cell labels shown above 768 pixels | survived the builder's spec; killed by added E8 | E8 |
| C08 | stacking breakpoint 767 instead of 768 | killed | E2/E3 at 768 |

The builder's tests alone left 32 mutants alive (the rows above marked "survived"). Added tests R1 to R15 and E7 and E8 kill all of them. Five survivors remain and are all equivalent mutants with no observable difference: M40, P01, C02, C03 and C05. The tree was never left mutated: `git status --short` was empty after every mutation.

## Findings

- M1 (MEDIUM, fixed): the builder's labels parser showed any `agreement` line that had the eight fields, however inconsistent: `agreement: 0.99` with `agreed: 3` of 30, an `agreement` of text (shown as `NaN%`), an `agreed` above the sample size, or no labellers, all appeared as `Checked against people`. The story's whole point is not to overstate human checking, and the gac-s9b reader rejects exactly these. Added `agreementIsConsistent` to `gates-evidence.js` (sample size and agreed are integers, agreed within 0 and the sample size, agreement equals agreed divided by sample size within 1e-9, labellers a non-empty list); such a line is skipped, counted in the one unreadable-lines notice, and the row reads `not checked against people`. Tests R4 and R14. The module does not repeat the gac-s9b rules that need the earlier sample lines (30 outputs, 5 skills), because reading those would mean parsing the whole file the way the labelling module does; see L5.
- L1 (LOW, fixed): the counts inside a rate (`5 of 6 runs`) were shown uncut, so a stored count of 300 characters showed in full. Now cut at 20 characters; test R9 (M48).
- L2 (LOW, owner question): a missing `judge-labels.jsonl` makes the panel say the results could not be read and hide valid results (fail closed). The story's AC5 speaks of "a store file" missing, so the builder's reading is defensible; the alternative (treat a missing labels file as no agreements, so every row reads `not checked against people`) is arguably more useful and equally honest. Pinned the current behaviour with R12; change it if the owner prefers the alternative (one line, `try/catch` around the labels read, mutant M53 shows it).
- L3 (LOW, accepted, reported): a result dated in the future counts as current for as long as the date is not 90 days behind. The story states the rule as "no more than 90 days before now" so this is literal, and the store is written by the platform's own refresh; no test pins it.
- L4 (LOW, accepted): below 769 pixels the table cells are `display:block` (the story asks for stacked blocks), which removes table semantics for some screen readers; the labels are repeated as text in every cell so nothing is lost for a reader. A manual screen reader check is the owner's.
- L5 (LOW, accepted): a partial last line of the labels file with no line feed is counted as unreadable, whereas the results store ignores such a partial tail (eval-store's rule). The gac-s9b reader is stricter still, so this is consistent with its append-only guarantee.
- N1 (note): the story lists `Not scored: not a judge dimension` as a status; the builder shows only the three statuses of AC4, which is correct for the rubric criteria the panel shows (every one is a judge dimension). The test plan's gate name `definition-ai` does not exist in the check list; the builder used `review-ai` and recorded it.
- N2 (note): the spec has a 1024 pixel table test, but the panel is still one column at that width; the three column layout applies at 1100 pixels and above. E7 (1280 pixels) now covers it.

## Added by the reviewer

- Tests R1 to R15 in `tests/check-gac-s9a-gate-reliability.js` (15 new tests, file now 34), and E7 and E8 in `tests/e2e/gac-s9a-gate-reliability.spec.js` (spec now 9).
- Two small code fixes in `src/web-ui/modules/gates-evidence.js` (M1 and L1 above).

## Could not be run

- Real results: the real store and labels files are empty, so no real figure has been shown; all figures come from made-up files.
- The Playwright spec was run on Windows only, not on Linux or in CI (the capability matrix entry says so and is in the extended, non-blocking lane).
- The owner's manual review of the 768 pixel rule (the story's structural-compliance statement) and a screen reader pass are not done.
- The full `npm test` was not run (rules); only the files named above.

## Controls

`scripts/check-gate-list.js` OK; design token check passes; new file 34 of 34; spec 9 of 9; neighbours as in the timings table. The working tree was clean after every mutation.
