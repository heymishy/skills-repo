# Implementation review: gac-s17b list the work in a connected repository's state file and open it on the status page

**Branch:** feature/gac-s17b (builder commits 55e1b6bbe test and db6cd6fe5 feat; reviewer commits ba412adf6 fix and tests, and the commit that carries this record). **Verdict:** PASS WITH FINDINGS. One MEDIUM finding (memory and time used by the shape check on a hostile file), fixed by the reviewer in a separate small commit with tests; no HIGH finding. Five LOW findings, accepted or noted. Independent reviewer: a different agent from the builder, but the same AI model family as the story author, so this is not a human review.

## Spec and quality

- Scope matches the DoR contract: new `modules/repo-work.js`; two handlers `handleGetRepoWork` and `handleGetRepoWorkStatus` and one link `Work in the connected repository` in `routes/gates.js`; `chooseProduct` gained an optional list function (default unchanged); two route lines in `server.js`, each inside `authGuard`. `modules/product-rollup.js` and the adapter file are unchanged (diff checked). No adapter was added, so the injectable adapter rule (D37) does not apply; the page wraps the two wired adapters in the web module and the wiring is not edited.
- Every acceptance criterion (AC1 to AC10) has a test that asserts it: AC1 T1 to T5, AC2 T6 to T8, AC3 T9 to T11, AC4 T14 and T15, AC5 T17 to T22, AC6 T23 and T24, AC7 T25 to T29 and T47, AC8 T30 to T33, AC9 T34 and T35. The builder's AC10 stays a recorded risk with a manual script (owner confirmation C6); the story classification is intact (no automated layout assertion was added for it; the new spec says so in its header).
- The state file is read through the real `fetchPipelineState` with doubles of the two wired adapters in the real response shapes (mock-shape rule), the truncation fallback included.
- gateChecks rules: the web copy and rule C30 of `scripts/check-pipeline-state-integrity.js` were read side by side and agree on every bound, the reserved names, the key sets, the date check and the ruleFile shape. T48 runs the real script on a table of cases and compares each result with the page's `validGateChecks`; it passes. The integrity script is not imported into the web process (grep: no `require` of it under `src/web-ui`; the module requires only `html-shell` and `work-status`). A record with any bad entry shows every stage with evidence as `Results could not be read` (T42, and R5 added); stages with no evidence still read `Not recorded as passed`.
- Token: only `session.accessToken` is passed; no token means no call (mutation M12); the token is never logged (T37, G11). The platform makes no write call (T45, G12). The timeout race uses injectable timer functions and a late answer is ignored with no unhandled rejection (T20, M13 to M16).
- Tenant isolation: another organisation's product, a non-UUID id, a product row that has vanished, an unknown feature or story, and a missing or over-long feature or story parameter are one identical plain 404 `Not found` with the state not read (T25 to T27, R9 to R12).
- No file text in logs: only class names are logged. The wrapper parses a blob answer once and raises its own error so the shared reader's parse error, which quotes the start of the file, is never logged (R8 added; the builder's T37 did not cover this and mutation M58 had survived).
- The unreadable-file alert always carries the sentence that private repositories and organisation restrictions are untested (T24; mutations M46 and M47).
- No cache (C5). No test compares any file with origin/master (T38 reads files only; the design token check is run separately).
- Design: `node scripts/check-design-tokens.js <file> --base origin/master` passes for all five changed source files. Pictures reuse the gac-s5b marks and tokens.

### Builder deviations and items outside the contract list

- (i) Three `markShape` cases in `modules/gates-svg.js` (`open-square`, `slash`, `bar`): needed, because a test walks VOCABULARY against MARKS and requires one distinct shape per phrase. Judged acceptable and minimal; each is tokens only. It should be named in the definition of done as an edit outside the contract's list.
- (ii) A browser spec (`tests/e2e/gac-s17b-repo-work.spec.js`, four cases) and one capability matrix entry, which supersede the contract's "no browser spec" line. Judged acceptable: the spec tests only refusals, the shell and the unreadable notice (what the test server can really do), it passes (4 passed, 5.4 s), the matrix entry is lane `extended`, and it adds no layout assertion. The contract wording should be corrected by an amendment note. The coverage ratchet itself could not be run here.
- (iii) The third phrase `No code check at this stage`: it is in the story's evidence table (the row for Branch and plan, Build, Release, Measure and learn); only the story's touchpoint line lists two. The builder is right.
- Deviation 3, `Current` shown as a separate line and not as the state phrase: this is the only reading under which AC2 and AC3 both hold. AC3 says a stage whose evidence is missing reads `Not recorded as passed` "even if the story's stage is that stage", so the state phrase cannot be `Current`; the story's own table says `Current` is a pointer, "never evidence of passing", shown as `Current`. The builder shows it as a `Current` line on the stage (T6 asserts it). The `Current` mark (shape `play`) is not drawn on the picture because the picture takes the state phrase only. I judge this not an AC failure (AC2 asks for `Current` for the story's stage, which the list gives, and the picture is described as showing the state phrase) but record it as L1: a person looking only at the picture cannot see which stage is current.
- Deviation 4, `Passed with failed checks (warns only)` inferred from the gate having passed: sound under owner confirmation C1 (only a passing advance records, so a recorded entry with a `fail` means the gate passed with a check that warns). It could mislabel a hand-edited file or an entry whose evidence field was set by hand, because the entry holds no mode; the phrase asserts "warns only" which the record does not state. L2, accepted: the wording is the existing vocabulary of gac-s5a and the evidence field is still required.
- Deviation 5, the extra blob pre-parse on the large-file fallback: measured on a scratch copy of this repository's own `.github/pipeline-state.json` (2,457,237 bytes, 419 features, 943 stories): pre-parse 27 to 31 ms, shared-reader parse plus shape check 38 to 51 ms (21 ms after the fix below), listing 5 to 7 ms. Well inside the 8 second race and the page; the file is parsed three times in all on the fallback path, still about 100 ms of CPU. Accepted. The 2 second staging target (C5) cannot be judged here (network and GitHub time).

### The evidence table (headline risk e): cells I think are doubtful

The owner was asked to check two cells and did not answer; I report these for the owner's decision, none blocks:
- Discovery `complete`: the real file holds `approved`, `complete`, `not-required` and `clarified`. Counting `complete` is reasonable (it is the finished state); `clarified` and `not-required` read `Not recorded as passed`, which is honest but may surprise.
- Branch complete `draft`: a draft pull request means the branch step ran (the skill's exit is "draft PR opened") but nothing is merged or reviewed; `open` is similar. Counting `draft` is defensible only because the stage is "branch complete", not "merged". The owner decides.
- Test plan `written`: the plan is written with tests failing; "passed" for this stage means "recorded as written", not "tests pass". Consistent with the gate name `test-plan-complete`.
- Definition `storyCount >= 1`: a count set by hand reads passed; no check ties it to the stories.
- Verify and Definition of done fields exist in the file but the picture carries no gate for them; no problem found.

## Hostile file probes (module level, through the real shared reader with doubled adapters)

Deep nesting (100,000 and 1,000,000 levels, and 41 levels): `not a pipeline state file`, no stack failure. A list of 1.5 million values inside the features list, 6,000 features: `too large`. Reported size 20,000,001: refused before decode; exactly 20,000,000: read. A 10 MB string field: read, cut at 200 characters when shown. `features` an object, version the number 1, version "2", top level an array, a string or null: refused with the right class. A feature with own keys `__proto__` and `constructor`, a story id of `__proto__`, `constructor` and `prototype`, numbers or objects where text is expected, duplicate story ids (the first is kept), duplicate feature slugs (the first with the story wins): all read without error, `Object.prototype` unchanged, no markup or control character in the list page. ANSI escape bytes are removed (the visible leftover `[31m` is plain text). Markup in every field is escaped (T30, R6).

## Findings

- **M1 (MEDIUM, fixed by the reviewer):** the bounds walk (`withinBounds`) pushed a pair onto its stack for every value of a list before checking the count. A 19.8 MB file of zeros inside a feature (under the 20,000,000 byte limit) needed about 981 MB of memory and 2.6 seconds of blocked event loop, and crashed a process started with a 512 MB heap limit. Any connected repository's author could do this to the platform web process. Fix (commit ba412adf6): the walk now counts the values of a container before visiting any, and holds only containers; the same file now takes 136 MB (the parse itself) and 0.27 s. Tests R1 to R3 (R2 runs the file inside a 300 MB heap in a child process; the old walk fails R2, checked). The JSON parse of a 20 MB file itself still holds the file's own memory; that bound is the 20,000,000 byte limit.
- L1 (LOW, accepted): the `Current` mark is not on the picture (see deviation 3). Suggest a later story or a one-line owner note.
- L2 (LOW, accepted): `(warns only)` is inferred (deviation 4).
- L3 (LOW, noted): `listWork` computes `tooMany` and `MAX_STORIES` but nothing uses them; the story count is bounded only by the node bound (5 million values). A file of that many stories lists 200 and says how many more; it costs memory but not correctness. Dead code can be removed later.
- L4 (LOW, noted): two mutants are equivalent: the forbidden key check in `field()` (the module never asks for those names) and the required-key check in the web copy of rule C30 (a missing required field already fails its own type test).
- L5 (LOW, noted): `tests/check-gac-s17b-repo-work.js` T46 checks `authGuard` on the routes by reading `server.js` text (mutations S01 to S05 are killed by text, not by a request). The browser spec reaches both routes through the real server; neither asserts a 302 for a signed-out request. Accepted as the pattern of earlier stories.
- The builder's first run had no test for the depth, node and feature count bounds, reading by own property, a null `gateChecks` entry, the escaping of the recorded run line, exact id matching, the missing repository row, and the lookup failure logging. These are the survivors listed below, all now killed.

## Timings (seconds, wall time alone, with Node start-up, Windows)

| File | Result | Time |
|---|---|---|
| `tests/check-gac-s17b-repo-work.js` (builder, 48 tests) | 48 passed | 0.6 |
| `tests/check-gac-s17b-repo-work.js` (with reviewer additions, 64 tests) | 64 passed | 1.4 |
| `tests/e2e/gac-s17b-repo-work.spec.js` | 4 passed | 5.4 (7 with start-up) |
| `tests/check-gac-s5a-work-status.js` | 50 passed | 1 |
| `tests/check-gac-s5b-work-picture.js` | 38 passed | 1 |
| `tests/check-gac-s2-gates-view.js` | 50 passed | 2 |
| `tests/check-gac-s10b2b1-gates-view-notices.js` | 51 passed | 44 |
| `tests/check-gac-s10c4a-gates-settings.js` | 53 passed | 1 |
| `tests/check-gac-s10c4b-gates-states.js` | 37 passed | 1 |
| `tests/check-gac-s17a-record-checks.js` | 43 passed | 4 |
| `tests/check-gac-s22-state-integrity-gatechecks.js` | 94 passed | 2 |
| `scripts/check-pipeline-state-integrity.js` | 943 stories, 0 fail | 1 |

## Mutations (each applied alone; only the changed file restored with `git checkout -- <file>`; `git status --short` was empty after each; run of `tests/check-gac-s17b-repo-work.js`)

Round 1 ran against the builder's 48 tests; survivors were then addressed by the added tests R1 to R16 and re-run (round 2). M names are in the reviewer's scratch lists; the mutated line is described.

| # | Mutation | Round 1 | Killed by |
|---|---|---|---|
| M01, M02 | size limit raised to 200 MB; size guard removed | killed | T18 |
| M03 | depth bound 40 raised to 4000 | survived | R1 |
| M04 | depth check removed | survived | R1 |
| M05, M05b | node count check removed; limit raised ten times | survived | R2 |
| M06, M06b | feature count check removed; limit raised | survived | R3 |
| M07 | own-property check dropped (prototype read) | survived | R4 |
| M08 | forbidden key check dropped | survived | equivalent mutant (L4) |
| M09 | Map replaced by a plain object | killed | T33 |
| M10, M11 | version compared loosely; version check removed | killed | T17 |
| M12 | token check removed (call made without a token) | killed | T28 |
| M13 | no timeout race (read awaited alone) | hung, killed by the run's time limit | T20 |
| M14, M15, M16 | timeout class changed; limit 80 s; timer never cleared | killed | T20 |
| M17 to M23 | each C30 bound raised in turn (entries 8, name 64, version 64, actor 100, hash 128, checks 50, check name 100) | killed | T48 (T42 for actor) |
| M24 | reserved gate names allowed | killed | T48 |
| M25 | result `not-run` rejected | killed | T43 and T48 |
| M26, M27 | ruleFile source unchecked; extra entry keys allowed | killed | T48 |
| M28 | required keys unchecked | survived | equivalent mutant (L4) |
| M29 | ranAt only checked as text | killed | T48 |
| M30, M31 | check and ruleFile key counts unchecked | killed | T48 |
| M32 | a bad gateChecks record partly trusted | killed | T41 and T42 |
| M33 | a stage passed without evidence | killed | T6 (8 failures) |
| M34 | failed shown as passed | killed | T41 and T43 |
| M35 | short track not applied | killed | T14 |
| M36, M37 | control characters kept; cut removed | killed | T31 |
| M38 | state phrase unescaped | survived | equivalent (fixed vocabulary only) |
| M39 | check names unescaped | survived | R6 |
| M40, M41, M42 | story name, feature name, heading unescaped | killed | T30 |
| M43 | recorded run line (actor, version, hash) unescaped | survived | R6 |
| M44, M44b | product id and story id not encoded in addresses | survived (M44b killed by T4) | R7 |
| M45 | feature slug not encoded | killed | T4 |
| M46, M47 | untested sentence missing on unreadable page and on list | killed | T24 |
| M48 to M51 | evidence table cells widened (discovery, branch complete, definition, review) | killed | T11 |
| M53 | link under a feature with no slug | survived | R9 |
| M54, M55 | listed-story limit 500; text limit 400 | killed | T3 and T31 |
| M56 | entry not required to be an object (a null entry throws) | survived | R5 |
| M57 | newest entry not chosen | killed | T8 |
| M58 | blob pre-parse removed (file text reaches the log) | survived | R8 |
| M59, M60 | feature slug and story id matched by prefix | survived | R9 |
| G01 | token read from `session.token` | killed | T4 |
| G02 | link shown for a product with no repository | killed | T35 |
| G03 | link text changed | killed | T34 |
| G04 | a vanished repository row not a 404 | survived | R10 |
| G05 | tenant scoping dropped (other tenant passed) | killed | T4 |
| G06 | unknown story gives a different 404 | killed | T26 |
| G07 | missing feature or story on an unreadable file shows the alert | survived | R11 |
| G08 | provider check removed | killed | T47 |
| G09 | repeated parameter accepted | killed | T26 |
| G10 | id length limit raised | survived | R12 |
| G11 | token added to the log line | killed | T37 |
| G12 | a file write added to the handler | killed | T45 |
| G13 | picture stage attribute not renamed | survived | R15 |
| G14, G14b | owner and repository taken from the address | killed | T29 |
| G15 | pictures not shown | killed | T44 |
| G16 | read failure branch disabled | killed | T19 |
| G17 | lookup failure message removed | survived | R13 |
| G18 | error text added to the repository lookup log | survived | R16 |
| S01, S02 | `authGuard` removed from each route | killed | T46 (text check) |
| S03, S04, S05 | route path changed; method changed; handler given a stub | killed | T46 |

About 75 mutations ran. Survivors of round 1: M03 to M08, M13 (counted as killed, see above), M28, M38, M39, M43, M44, M53, M56, M58, M59, M60, G04, G07, G10, G13, G14 (a first form of it did not read the right parameter; the second form was killed), G17, G18. After the added tests, all are killed except three equivalent mutants (M08, M28, M38). The old walk (before the M1 fix) fails R2, checked by restoring the builder's file once and then `git checkout`.

## What I added

`tests/check-gac-s17b-repo-work.js`: R1 to R16 (64 tests in all, 1.4 s): depth bound, node bound (with the 300 MB heap child process), feature bound, own-property reading with a polluted prototype, null and non-object gateChecks entries, escaping of the recorded run line and check names, address encoding, blob text not logged, feature with no slug and exact id matching, vanished repository row, missing parameters on an unreadable file, over-long id and repeated parameter, lookup failure words and logging, address owner and repository ignored, picture attribute not duplicated. One source change in a separate commit: `withinBounds` in `modules/repo-work.js` (finding M1).

## What could not be run

A real connected repository, a real private repository or one behind an organisation or single sign-on restriction; the real token against GitHub (all reads used doubled adapters); a staging timing of the 2.4 MB file (C5, the 2 second target); the browser coverage ratchet; a Linux or CI browser run of the new spec; the owner's manual review at 768 and 390 pixels (AC10, C6); a signed-out request check against a running server for the two routes (text check only). I did not compare any file with origin/master in a test. No network, `gh` or real token was used.
