# Implementation review: gac-s18c the web runs an organisation's added checks after the platform validator and records them

**Branch:** feature/gac-s18c (builder commits b1917d37a test, 72feb5c9a feat, 0409e6619 test amendment; reviewer additions in 853c3fa1a and the commit that carries this record). **Verdict:** PASS WITH FINDINGS. No HIGH finding. One MEDIUM finding (the fail-open behaviour of an unjudged block check, which is what the story specifies but the owner must understand), four LOW findings. Six reviewer tests were added and killed every non-equivalent surviving mutant.

## Spec and quality

- Scope matches the DoR contract. Changed: the resolver (`src/web-ui/modules/tenant-rules.js`, two new fields), the results module (`gate-check-results.js`, the added-check path and the refusal exports), one 5-line block in `src/web-ui/routes/journey.js`, the 14 check-list citations refreshed from line 2904 to 2909 (`tests/check-gac-s1-check-list.js` and `scripts/check-gate-list.js` both pass, 124 entries match), the new test file, the plan, and the field list of `tests/check-gac-s10b1a-resolve-tenant-rules.js`. `cli-outer-loop.js` and `src/web-ui/routes/products.js` are not touched (T55 also checks the validator against origin/master).
- The outside-contract amendment to `tests/check-gac-s19-rule-text.js` (the key list gains `addedChecks` and `ciChecks`, title says sixteen) is justified and necessary: that file asserts the exact key set of the resolver result, so any story that adds a resolver field has to amend it (the contract already said so in assumption 5). It is a four-line mechanical change with no loosening of any assertion.
- (a) Only adds strictness. Platform checks are validated first and their results are not touched; added rows are appended after the platform rows in the same insert; `failed` (the platform list) never includes an added failure; a refusal for an added check is a separate branch. Mutations M03 and M04 (an added result overriding a platform pass or fail) are killed.
- (b) The judge is called exactly once per stage with all entries, after the platform validator (new test T58 spies on the judge and the order; the builder's tests did not check either, mutations M01 and M02 survived until T58).
- (c) A block-mode check that fails refuses at all five stages (T29 to T33), a warn failure never refuses, at any stage (T25 to T28, T39).
- (d) Not-run never blocks (story AC7): an artefact over 1 MB, an unreadable artefact, a judge that throws, and an unknown check type are all saved as `not-run` with the check's own mode (so a block check keeps the word block in its row), the notice says `was not judged` with the reason, and `orgBlocking` is built only from results that are `fail`. The code matches the story. FAIL-OPEN, plainly for the owner: if the artefact cannot be read, is over 1 MB, or the judge faults, a check the organisation set to block does NOT stop the move on, and the only trace is a `not-run` row and a line in the notice. The same holds when the platform validator itself errors or reports no per-check results (the added checks are then not judged at all, and nothing is saved for them). This is the story's stated choice (not-run never blocks), recorded here so that the owner knows an organisation cannot rely on a block check as the only control over very large or unreadable artefacts.
- (e) Refusal ordering at definition of ready: when platform checks also failed, only the platform refusal text is sent; the added failure is saved but not shown to the person (builder deviation 1). This matches the plan's T37 and the story's AC6 (a platform failure's refusal is exactly what it was). It cannot let a bad artefact through, since the platform refusal already stops the move on. The person could be misled only in that after fixing the platform failure they meet the organisation's refusal on the next confirm (LOW finding L1). New test T63 pins the behaviour (the platform refusal shape, no added text in the body, the added failure still saved); mutations M14 and M37 survived until it.
- (f) The page refusal is available at all five stages (builder deviation 2). The text is escaped (`escHtml` on every line, T35; mutation M12 killed), and a caller that does not ask for HTML gets the same JSON as before (M27 killed by the JSON tests T29 to T33). The board relay passes no `Accept: text/html`, so it is unchanged.
- (g) Name, message, setting and given value are escaped in the notice and the refusal page, and bounded (name 80, message 500) in the notice, the refusal line and the refusal JSON. The stored text of a rejection ending `.message` or `.description` is null (T45; M10 killed). The default sentence is used when the message is empty (the judge supplies it; `orgMessage` returns the judge's detail). The reader caps names at 40 and messages at 200 characters, so the bounds in the results module are defence in depth; T62 tests the message bound with synthetic rules.
- (h) Rows: `check_id` is `org-check:<name>` (M09 killed), `mode` is the check's own mode (M08, M41 killed), one single insert (M17 killed, T34), tenant isolation unchanged (T46 to T48, M16 killed).
- (i) The resolver returns arrays only in state `file` and empty arrays in every other state (M32 to M35 killed; T3, T4). The artefact is read from disk once, after the write, inside `judgeAddedChecks` (stat then one read); nothing from `session.artefactContent` is used. Disk canonicity holds.
- (j) The 14 check-list citations are exactly right (both scripts pass).
- Acceptance criteria AC1 to AC11 each have a test that really asserts them. T43b's title claims to cover "a judge that throws" but only tested an invalid name; new T59 covers the throwing judge. AC11 (under 1 second added for ten checks and a 1 MB artefact) is asserted in a time test that passed.

## Findings

- **MEDIUM M1 (owner awareness, no code change):** fail-open of an unjudged block check, described under (d). Recommend the gac-s18d view says that a block check can be `not judged` and the notice wording stays prominent.
- **LOW L1:** at definition of ready with both kinds of failure, the person sees only the platform refusal; after fixing it they meet the organisation's refusal. Accepted (matches T37 and AC6); the saved row lets the gates view show it later.
- **LOW L2:** `outcome.orgSkipped` (entries whose name cannot make an identifier) is counted but shown nowhere. The reader never lets such an entry through, so it is unreachable in production; accepted.
- **LOW L3:** the judge filters by stage itself, and the size limit is also checked in the judge, so the stage filter and the 1 MB test in the results module are partly redundant (see equivalent mutants). Harmless.
- **LOW L4:** the results module's stage filter matters only on the not-run path (T60 now pins it).

## Timings (seconds, wall time alone, with Node start-up, Windows)

| File | Time |
|---|---|
| `tests/check-gac-s18c-web-added-checks.js` (63 passed, 0 failed, including the six added) | 1.5 to 1.6 |
| `tests/check-gac-s19-rule-text.js` (45 passed) | 0.4 (its own timer) |
| `tests/check-gac-s10b1a-resolve-tenant-rules.js` (56 passed) | not timed separately, a few seconds |
| `tests/check-gac-s4-web-check-results.js` (76 passed), `tests/check-gac-s10b1c1-confirm-refusal.js` (69 passed), `tests/check-gac-s1-check-list.js` (56 passed) | each a few seconds |
| `tests/check-gac-s10b2a-rule-columns.js` (58 passed) | 33 |

## Mutations (file restored with `git checkout -- <file>` and `git status --short` checked empty after each; run of `tests/check-gac-s18c-web-added-checks.js`)

| # | Mutation | Result | Killed by |
|---|---|---|---|
| M01 | judge called once per entry | survived the builder's tests; killed by added T58 | T58 |
| M02 | judge run before the platform validator | survived; killed by T58 | T58 |
| M03 | an added failure turns platform passes into failures | killed | T28, T39, T39b |
| M04 | any added row turns platform failures into passes | killed | T39b |
| M05 | block failure not refusing | killed | T29 to T34 |
| M06 | warn failure refusing | killed | T25 to T28, T39, T49 |
| M07 | not-run block check refusing | killed | T40, T41, T41b |
| M08 | added rows saved with the stage's mode | killed | T10, T29 to T32 |
| M09 | check_id without the prefix | killed | T7, T8, T10 to T13 |
| M10 | rejected message stored | killed | T45 |
| M11 | notice not escaped | killed | T26 |
| M12 | refusal page not escaped | killed | T35 |
| M13 | refusal missing at test-plan | killed | T32 |
| M14 | org refusal overrides platform refusal at definition of ready | survived; killed by T63 | T63 |
| M15 | orgSkipped not counted | killed | T43b |
| M16 | artefact not read (empty text) | killed | T8, T36, T38, T48 |
| M17 | second insert for the added rows | killed | T7, T11, T34 |
| M18 | 1 MB test in the results module loosened tenfold | equivalent mutant (the judge applies the same limit and sentence) | none possible |
| M19 | read error judged as empty text | killed | T40, T43 |
| M20 | throwing judge gives failures | survived; killed by T59 | T59 |
| M21 | stage filter dropped in the results module | survived; killed by T60 | T60 |
| M22 | state check dropped | survived; killed by T61 | T61 |
| M23 | entry with no mode defaults to block | survived; killed by T62 | T62 |
| M24 | needsNotice ignores added results | killed | T25, T26, T41, T49 |
| M25 | noticeData drops the added list | killed | T26, T27, T49, T50 |
| M26 | refusal source changed | killed | T29 to T33, T51 |
| M27 | JSON caller gets the page | killed | T29 to T33, T51 |
| M28 | refusal status 400 | killed | T29 to T34 |
| M29 | refusal line message unbounded | survived; killed by T62 | T62 |
| M30 | refusal JSON message unbounded | survived; killed by T62 | T62 |
| M31 | notice name unbounded | equivalent mutant (a name is at most 40 characters through the reader) | none possible |
| M32 | resolver drops addedChecks | killed | T1, T5 to T8, T10 |
| M33 | resolver swaps the two lists | killed | T1, T5 to T8, T10 |
| M34 | null instead of empty array in non-file states | killed | T3, T4 |
| M35 | ciChecks undefined in non-file states | killed | T3, T4 |
| M36 | journey block removed | killed | T29 to T34 |
| M37 | journey passes the wrong stage name to the refusal test | survived; killed by T63 | T63 |
| M38 | message always empty | killed | T26, T27, T29 to T32 |
| M39 | added rows saved before platform rows | killed | T11 |
| M40 | not-run saved as fail | killed | T40, T41 |
| M41 | not-run rows lose their own mode | survived; killed by T59, T60 | T59, T60 |
| M42 | refusal test ignores `ran` | equivalent mutant (an outcome that did not run has no `orgBlocking` list) | none possible |

42 mutations: 39 killed (11 of them only after the reviewer's tests were added), 3 equivalent, 0 surviving. The tree was clean after every mutation.

## Added by the reviewer (all in `tests/check-gac-s18c-web-added-checks.js`)

T58 (one judge call with all entries, after the validator), T59 (a throwing judge gives not-run rows, never a refusal, notice says not judged), T60 (an unreadable artefact: not-run only for this stage's entries, each with its own mode), T61 (rules not in state file never run a check), T62 (no mode means warn; a 2000-character message is cut to 500 in the notice, refusal line and refusal JSON), T63 (definition of ready with both failures: the platform refusal is sent, the added text is not in it, the added failure is saved).

## What could not be run

No real PostgreSQL (the store is a recording double and the fake test database), and no staging. The real results table, its migration and a real GitHub read of the rule file are therefore untested here; the real browser rendering of the notice was not looked at (text only, no layout criterion). The full `npm test` was not run, by instruction.
