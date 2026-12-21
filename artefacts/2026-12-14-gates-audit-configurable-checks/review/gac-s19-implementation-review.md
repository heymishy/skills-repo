# Implementation review: gac-s19 show an organisation's own rule file text inside the gates view

**Branch:** feature/gac-s19 (builder commits a7e1e6dad test and c84bdb525 feat; reviewer additions in 3183a20bc and the commit that carries this record). **Reviewer:** an independent session that did not build it. **Verdict:** PASS WITH FINDINGS. No HIGH or MEDIUM finding. Three LOW findings (one fixed by added tests, two accepted) and one equivalent mutant.

## Spec and quality

- Scope matches the DoR (definition of ready) contract. Changed files: `src/enforcement/tenant-rules.js` (exports `normaliseRuleText` and `MAX_RULE_TEXT_BYTES`, no rule interpreted), `src/web-ui/modules/tenant-rules.js` (fourteenth field `text`), new `src/web-ui/modules/gates-rule-text.js`, `src/web-ui/modules/gates-settings.js` (one call and the styles), the one named existing-test edit (`FIELDS` in `tests/check-gac-s10b1a-resolve-tenant-rules.js`, one token), the new unit file, the new Playwright spec, one capability matrix entry (listed once, lane extended), and the plan. `routes/gates.js`, `server.js`, `playwright.config.js` and `governance/check-list.json` are untouched (test H3 also asserts the first two do not mention the module).
- The hash shown is the hash of exactly the text shown: the display uses the same `normalise` function the hash uses (byte order mark removed, CRLF turned into LF); a mutation that hashes the raw bytes, and one that displays the raw bytes, are both killed (T25 to T27). One byte order mark only is removed (a second stays, as the hash expects); added R2.
- Text appears only for a person whose own sign-in can read the repository: the text rides the one resolved object and the cache still runs the per person reachability check first. T20 (real resolver and cache, colleague cached) proves no text for the person who cannot read; removing the check in the cache is killed. Tenant isolation: T22 to T24 (404 identical for another organisation and a missing product, no resolver call, 20 repeats, two organisations with different files).
- Size limits: 10240 bytes shown, 10241 not, counted on normalised bytes not characters (R3 added), over 1 MB (`too-large`) gives the sentence and no hash. Every state in the story is covered: valid, malformed within limit, over limit, empty file, no file, no repository, unreadable (with a cached colleague), test mode, no product, resolver throws, unknown state, non-object resolved value (T9 to T21).
- Escaping: everything shown goes through `escHtml` and sits in a `pre`; the aria-label and the summary are escaped too. Hostile text (closing pre, script, img, quotes, ampersands) is checked in `file` and `malformed`. A lone surrogate is turned into the replacement character by encoding, so it cannot break markup; a long unbroken line wraps or scrolls inside the box (spec).
- The details element is closed by default (T1), the summary is native and keyboard operable (E5 presses Enter on the focused summary), the pre has `tabindex="0"` and an accessible name naming the file (T2). Styles use tokens only; `node scripts/check-design-tokens.js src/web-ui/modules/gates-rule-text.js src/web-ui/modules/gates-settings.js --base origin/master` passes (H-DESIGN PASS) and H2 asserts no colour literal.
- Capability matrix entry exists once; `tests/check-lpw-s2-capability-matrix.js` passes 8 of 8.
- Every acceptance criterion (AC1 to AC9) has an assertion that really checks it; the browser spec asserts geometry only (as the owner accepted), with the container only at 320 pixels.

## Timings (seconds, wall time alone, Windows)

| File | Result | Time |
|---|---|---|
| `tests/check-gac-s19-rule-text.js` | 40 of 40 as built; 45 of 45 with the added tests | 0.5 (own timer), about 0.7 with start-up |
| `tests/e2e/gac-s19-rule-text-view.spec.js` (Playwright, NODE_ENV=test, main node_modules CLI, worktree) | 5 passed, twice | 5.4 and 6.9 (with start-up) |
| `tests/check-gac-s10b1a-resolve-tenant-rules.js` | 56 of 56 | 7.9 |
| neighbours run one after another | all pass, 0 failed | s10a1 0, s10b1b 1, s10b1c1 9, s10b1c2 22, s10b2a 31, s10b2b1 63, s10b2b2 5, s10c1a 16, s10c1b 16, s10c2 11, s10c3a 20, s10c3b 6, s10c4a 1, s10c4b 1, gac-s1 5, gac-s2 1, gac-s3 1, gac-s21 4, lpw-s2 capability matrix 0, `scripts/check-gate-list.js` 0 |

## Mutations (source restored with `git checkout -- <file>` and `git status --short` checked after each; runner reads each result, unit file run after each; browser spec run for the rendering ones)

| # | Mutation | Result | Killed by |
|---|---|---|---|
| 1 | size count plus one (10240 hidden) | killed | T15 |
| 2 | size count minus one (10241 shown) | killed | T15, T29 |
| 3 | display text not normalised (BOM and CRLF kept) | killed | T25, T26, T27 |
| 4 | decoder fatal (invalid byte throws) | survived the builder's tests; killed by added R1 | R1 |
| 5 | decoder ignoreBOM false | survived; killed by added R2 | R2 |
| 6 | limit constant 1 MB | killed | T15, T29 |
| 7 | limit constant 10239 | killed | T15 |
| 8 | hash over the raw bytes in the interpreter | killed | T25, T26, T27 |
| 9 | resolver limit strict less than | killed | T15 |
| 10 | resolver limit plus one | killed | T15, T29 |
| 11 | limit applied to characters, not bytes | survived; killed by added R3 | R3 |
| 12 | over-limit text still shown | killed | T15, T29 |
| 13 | `text` always null | killed | 9 tests (T5, T12, T15, T16, T20, T24 and more) |
| 14 | malformed state drops its text | killed | T12, T16, T29 |
| 15 | file state drops its text | killed | 7 tests (T5, T15, T20, T24, T26, T27 and more) |
| 16 | no-file returns text | killed | T29 |
| 17 | unreadable returns text | killed | T29 |
| 18 | too-large returns text | killed | T16 |
| 19 | cache skips the per person reachability check (colleague cache served) | killed | T20 |
| 20 | pre text not escaped | killed | T6, T7, T8, N1 |
| 21 | pre text escapes angle brackets only | killed | T8 |
| 22 | pre text does not escape ampersand | killed | T8 |
| 23 | pre text does not escape quotes | survived: equivalent mutant (quotes in element content are harmless and display the same) | none possible |
| 24 | details open by default | killed | T1 |
| 25 | hash line dropped | killed | T3, T9, T13, T24, T25, T26 |
| 26 | hash `none` shown | killed | T14 |
| 27 | schema version shown for malformed | survived (the resolver never carries one for malformed); killed by added R4 | R4 |
| 28 | read time line dropped | killed | T3, T9 |
| 29 | block shown for any state with text | killed | T17, T18 |
| 30 | block shown for unreadable | killed | T17, T20 |
| 31 | over limit shown as an empty pre instead of the sentence | killed | T13, T14, T15, T16 |
| 32 | pre not focusable | killed | T2, N2 |
| 33 | pre without accessible name | killed | T2 |
| 34 | non-object guard removed | killed | T18, T19 |
| 35 | colour literal in styles | killed | H2 |
| 36 | pre neither wraps nor scrolls (spec) | killed | browser spec (3 of 5 fail) |
| 37 | pre unconstrained, no max width (spec) | killed | browser spec (3 of 5 fail) |
| 38 | block outside the settings block | survived; killed by added R5 | R5 |
| 39 | block only when the settings are usable (malformed not shown) | killed | T7 to T14 |
| 40 | styles not included in the settings styles | killed | H2 |
| 41 | block placed below the last recorded hash line | survived; killed by added R5 | R5 |
| 42 | summary not the first child of details (spec) | killed | browser spec (1 of 5 fails) |
| 43 | summary made unfocusable (tabindex -1) | killed by the unit file | N2 (the spec alone passes, because a script can still focus it) |

No separate mutation was made for test mode or a throwing resolver: those rest on the state tests (T17, T18, T21) and on mutations 29 and 30, which show the block for states it must not appear in.

## Findings

- L1 (fixed): the builder's tests did not cover the decoder's behaviour for an invalid byte, a doubled byte order mark, the limit counted on characters, a schema version on a malformed object, or where the block sits in the settings block. Added R1 to R5 to `tests/check-gac-s19-rule-text.js` (5 tests; 40 became 45 passing).
- L2 (accepted): a control character such as NUL (U+0000) inside a file is written into the page as is. A browser drops NUL inside a `pre`, so the visible text then lacks it while the hash is of the text with it. A raw NUL makes the file malformed anyway, and the block is still escaped and safe. Not fixed (the story asks only for escaping); the owner may want a later note.
- L3 (accepted): `normaliseRuleText` given raw bytes with an invalid byte replaces it with U+FFFD, so the hash of the shown text then differs from the hash of the bytes. Not reachable: the resolver only passes a string (a text outcome), and a string already holds the replacement character as bytes, so every state reachable from the page has hash equal to the SHA-256 of the shown text (checked for the lone surrogate, control characters and entity text).

## Could not run

Nothing in the story could not be run. The browser spec ran on Windows only (not on Linux or in CI). The query plan and size checks of other stories are not part of this story. `npm test` and the full runner were not run (the repository rules forbid it).

## Controls

New unit file 45 of 45; spec 5 of 5; `tests/check-gac-s10b1a-resolve-tenant-rules.js` 56 of 56; every neighbour passes; `scripts/check-gate-list.js` and the capability matrix check pass; design token check passes.
