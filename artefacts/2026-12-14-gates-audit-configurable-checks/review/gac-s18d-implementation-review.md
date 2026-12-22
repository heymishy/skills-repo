# Implementation review: gac-s18d an organisation's added checks in the gates view

**Branch:** feature/gac-s18d (builder commits 3f0d3652c artefact amendment, 932afb5e3 red tests, f8222c130 implementation; reviewer additions in the commit that carries this record and in ec3300b52). **Verdict:** PASS WITH FINDINGS. No HIGH or MEDIUM finding. Four LOW findings: one fixed by added tests, three accepted. This review was written by an agent other than the builder, and it is not the owner's sign-off.

## Spec and quality

- Amendment commit 3f0d3652c, diffed line by line against its parent: it changes exactly five places and nothing else. (1) The story's AC1 gains the clause "followed by the fixed sentence ...". (2) The test plan's AC1 line gains T9a and nothing else on it changes. (3) The contract's "What will be built" gains "then, once, under it, <sentence>". (4) The definition of ready's Q4 lists the sentence among the fixed sentences. (5) The definition of ready gains one appended "Owner amendment 2026-12-22" paragraph after the sign-off lines. The `**Proceed:**` and `**Signed off by:**` lines and the signed-off text are byte-identical. The sentence in the story, test plan, contract, definition of ready, module constant and test constant is exactly `A check marked "not judged" did not run when the stage was confirmed, and it does not block, even if its mode is block.` and matches decisions.md (entry "gac-s18d gains one fixed sentence about checks that were not judged"). Minor wording point (L4): Q4 still says the listed sentences are "proposed here and not yet seen by the owner", which is now untrue of the owner's own sentence; the amendment paragraph covers it, so it is accepted.
- Scope matches the contract: new `src/web-ui/modules/gates-org-checks.js`; in `gates-settings.js` one require, `ORG_CHECKS_CSS` in `SETTINGS_CSS`, the `renderRejections` filter and one call in `buildSettingsView`; one capability matrix entry; the plan; the new test and spec. `gates-check-rows.js`, `src/enforcement/*`, routes, server.js and `governance/check-list.json` are not edited (test H6 and the diff stat).
- Every acceptance criterion has an assertion that really checks it (T1 to T34, R1, R2, N1, H1 to H6, C1; E1 to E5 and R1 to R3 in the spec). Headline risks, each checked:
  - (a) Rejected-entries rule: `isAddedChecksRejection` matches exactly `addedChecks` or a setting starting `addedChecks[`; `addedChecksX`, `ciChecks[...]` and every other rejection stay in the old list; a rejected added check appears exactly once (T17 to T21; mutations 1 to 6).
  - (b) Untrusted text: every field goes through the shared row display, which turns control characters into a replacement character, cuts and escapes. The span the module adds holds only the fixed label. The hash is stripped, cut to 100 points and escaped. Empty message shows `no message` (T4). Tests T22 to T24 and, after this review, K5.
  - (c) A name that cannot build an id is shown as escaped text with no prefix and no crash (T26; mutations 14, 15).
  - (d) The two sentences show only when added checks are listed, the not-judged sentence once, escaped as `&quot;not judged&quot;`, directly under the first (T9a; mutations 16 to 20 and 7). Empty list, no file, unreadable, null and version 1 file show neither.
  - (e) The `<!--/org-checks-->` comment, h3 then h4 (N1), caption-free table with `th scope` on every header cell (the shared table has no caption; the heading above it names it, accepted as the other gates tables are the same, see L3), design tokens pass (`scripts/check-design-tokens.js` with `--base origin/master` and H1), one 768 pixel breakpoint (C1). Geometry at 320, 767, 768 and 1024 passes in the browser spec (E2 to E5).
  - (f) Builder deviation 1. The shared row renderer has a `prefix` option but none that adds the label, so the module does not duplicate row logic: it calls the shared renderer and then adds the label span by a regular expression over the shared markup (`<tr data-gcr-row><th scope="row">`). Judged acceptable: no row logic is copied, the contract forbids editing the shared module, and the dependency is loud (T6 and T7 fail if the shared markup changes; mutations 23 and 24 and the mutation of the global flag are killed). It is a coupling to markup, so see L2.
  - (g) The real-route browser cases (R1 to R3) run in test mode, where the resolver answers not-read, so they exercise `buildSettingsView` and the early-return branch of `renderOrgChecks` in the server process, not the rows branch. The rows branch is covered by the Node test (real handler call in R1 and R2 there) and the geometry cases. The coverage ratchet could not be run here; the server-process line coverage of the rows branch is likely not counted. Accepted, L3.
  - (h) No test compares any file with origin/master: grep for `origin/master` and `git diff` in the new test and spec finds nothing (the only child processes are the design token and gate list checks).
  - (i) The spec posts no form and seeds no product id, so the non-UUID product id hazard of the gac-s11a cases does not apply.

## Timings (alone, Windows; the file's own timer where it prints one)

| File | Result |
|---|---|
| `tests/check-gac-s18d-org-checks-view.js` | 44 of 44 as built (0.7 s, 0.9 s wall); 51 of 51 with the added tests (0.6 s) |
| `tests/e2e/gac-s18d-org-checks.spec.js` | 8 passed (9.8 s Playwright, 12 s wall), `NODE_ENV=test` |
| `tests/check-gac-s10c4a-gates-settings.js` | 53 passed, 0 failed (under 1 s) |
| `tests/check-gac-s10c4b-gates-states.js` | 37 passed, 0 failed (0.6 s) |
| `tests/check-gac-s11a-rule-check.js` | 72 passed, 0 failed (2.1 s) |
| `tests/check-gac-s18c-web-added-checks.js` | 63 passed, 0 failed (under 3 s) |

## Mutations (source restored with `git checkout -- <file>` and `git status --short` checked empty after each; run of `tests/check-gac-s18d-org-checks-view.js`)

57 mutations were applied (three attempts did not apply because of a line-ending mismatch in my search text and were redone or dropped). In the table "added" means killed only after the tests this review added (K1 to K7).

| Mutation | Result | Killed by |
|---|---|---|
| filter matches the `addedChecks` prefix (so `addedChecksX`) | killed | T20 |
| settings filter drops every rejection | killed | T19, T20, T21 |
| settings filter removed (duplicate display) | killed | T18, T19, T20, T33, R1 |
| exact `addedChecks` not matched | killed | T20 |
| prefix `ciChecks[` instead | killed | T17, T19 to T22, T24, T27, T33, N1 |
| block takes all rejections (no filter) | killed | T19, T20, T21 |
| not-judged sentence unescaped | killed | T9a, R1 |
| hash unescaped | added | K5 |
| hash control characters kept | added | K5 |
| hash cut raised to 1000 | added | K5 |
| hash missing shows the word null | added | K5 |
| hash control characters not stripped (string only) | added | K5 |
| hash tag changed from code | added | K5 |
| label text unescaped | equivalent (constant text; escaping changes only an apostrophe form the tests decode) | none possible |
| heading unescaped | equivalent (same reason) | none possible |
| id prefix missing | killed | T2, T5, T25, T26, T27, R1 |
| id error rethrown (page crash) | killed | T26 |
| id error blanks the name | killed | T26 |
| not-judged sentence shown twice | killed | T9a |
| not-judged sentence shown when the list is empty | killed | T9a |
| not-judged sentence above the first | killed | T9a |
| not-judged sentence missing | killed | T9a, R1 |
| first sentence shown for an empty list | killed | T11 |
| first sentence missing | killed | T9, T9a |
| state check removed | added | K2 |
| settings check removed | added | K3 |
| arrays accepted as the resolver | added | K3 |
| entries not filtered to objects | added | K6 |
| label not added | killed | T6, T7 |
| label as an attribute only | killed | T7 |
| label added to first row only | killed | T6, T7 |
| h4 changed to h5 | killed | N1 |
| h3 changed to h5 | killed | N1 |
| rest-of-file sentence missing | killed | T17 |
| none sentence reworded | killed | T11, T12 |
| end comment missing | killed | 24 tests, first T1 |
| data-gv marker missing | killed | 25 tests, first T1 |
| Rejected entries heading shown with none | killed | T21 |
| CSS missing from SETTINGS_CSS | killed | C1 |
| row CSS missing from the module CSS | added | K7 |
| h4 CSS rule removed | added | K7 |
| paragraph wrap rule removed | added | K7 |
| block call removed | killed | 26 tests, first T1 |
| block after rejections | added | K1 |
| block before the high minimum notices | added | K1 |
| block rendered when the view is not usable | killed | T18, T19, T20, T25, T33, R1 |
| setting type check removed (non-text setting crashes the page) | added | K4 |
| first rejection dropped from the block | killed | T17, T18, T20, T22, T24, T27, R1 |
| list read from ciChecks instead | killed | T1 to T7, T9, T9a, T23, T25 to T27, T29, R1, N1 |
| `withIds` writes into the resolver's entries | killed | T27 |
| hash label missing | killed | T8 |
| judged sentence missing | killed | T9, T9a |
| rejections always empty | killed | T17, T18, T20, T22, T24, T27, R1, N1 |
| isAdded matches any text setting | killed | T19, T20, T21 |

The old Rejected list's own filter and the row cap are not this module's: the cap of 50 rows belongs to the shared module (not edited, tested by gac-s11a) and the module has no cap of its own. Survivors after the added tests: two equivalent mutants only. The working tree was clean after every mutation.

## Findings

- L1 (fixed): fourteen mutations survived the builder's tests: the hash line (escape, control characters, cut, null, tag), the order of the block against the high minimum notices and the old Rejected list, a state other than file with a settings object present, a file state without settings, a rejection with a missing or non-text setting (would have crashed the page), a list of non-objects, and the three module CSS rules. Added K1 to K7 to the new test file (seven tests; 44 became 51 passing); all fourteen are now killed.
- L2 (accepted): the label is added by a regular expression over the shared module's row markup. If gac-s11a's shared module changes that markup the label disappears, but T6 and T7 fail loudly, so there is no silent drift. A future shared `label` option would remove the coupling.
- L3 (accepted): the browser spec's real-route cases cannot show the block (test mode) and so mainly serve the coverage ratchet; they exercise `buildSettingsView` and the early return of `renderOrgChecks` in the server process only. The shared table has no caption; the heading names it and every header cell has a scope.
- L4 (accepted): Q4 of the definition of ready still describes all listed sentences as not yet seen by the owner; the appended amendment paragraph says the not-judged sentence is the owner's.

## What could not be run here

A real organisation file on a real repository (test mode and doubled readers only), the coverage ratchet, a Linux or CI browser run (Windows only; the capability matrix entry says so), and the owner's manual review at 768 pixels. No network and no pull request commands were used.
