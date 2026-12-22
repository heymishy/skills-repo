# Implementation review: gac-s13 declared continuous integration checks on the gates view

**Branch:** feature/gac-s13 (builder commits 3aae8b16d test and 6b60aba0a feat; reviewer additions in the commit that carries this record). **Verdict:** PASS WITH FINDINGS. No HIGH or MEDIUM finding. Three LOW findings, one fixed by added tests and two accepted.

## Spec and quality

- Display only (ADR-013): `modules/gates-declared-ci.js` requires only `escHtml` and the shared rows module. A grep for fetch, http, child_process, fs, process.env and adapter requires finds nothing; the module builds no URL, command or path and never says a declared check passed, failed or was verified. Test H2 asserts the same.
- Scope matches the DoR contract and its 2026-12-22 amendment: the new module; `gates-settings.js` (one call after the organisation checks block, outside the `usable` condition so no-file works; `renderRejections` drops `ciChecks` rejections as well as `addedChecks` ones); `routes/gates.js` (guard map built in `renderGatesBody` from the new `view.rules`, guard line under the stage heading in `stageItem`, `handleGetGates` passes `rules`); one capability matrix entry; the plan. The T21 change in `tests/check-gac-s18d-org-checks-view.js` is a one-line title change; the diff shows no assertion changed, and that file still passes 51 of 51.
- Filter: exactly `ciChecks` or a setting starting `ciChecks[`. `ciChecksX` and every other setting stay in the old list; the gac-s18d filter and this one compose (added test K1 covers a file with both kinds).
- Untrusted text: block cells go through the shared row display (control characters replaced, cut, escaped); the guard line uses its own `guardName` (same treatment, cut at 100 characters). A guard naming a missing stage or a prototype key (`__proto__`, `constructor`) is held in a null-prototype object and never reaches a stage; duplicate guards on a stage both show in file order; an empty description shows `no description`; the row cap of 50 is the shared one.
- States: block in file and no-file only (no-file shows the none-declared sentence), guard lines in file only; unreadable, malformed and no-repository states show neither (T20 to T24). A version 1 file carries no `ciChecks`, so it shows none declared.
- No new line is drawn: the plain gates body rendered from the merge base and from the branch is byte-identical once `<style>` elements are removed, and the SVG markup is identical. Only CSS grows.
- Accessibility and design: the block is an `h3` with an `h4` for rejected entries; shared table with `th scope`; one 768 px breakpoint (inherited from the shared row css); `scripts/check-design-tokens.js --base origin/master` passes on all three changed source files.
- The `declared` label is added by wrapping the shared row's name cell with a regular expression on `<tr data-gcr-row><th scope="row">`. Drift risk (LOW, L2): if the shared row markup changes, the label silently disappears; T2 and T35 would catch it, so it is accepted.
- No test compares a file with origin/master or runs git diff against it (the only child process is the design token script on named files).
- The browser real-route cases run in test mode, so they can only show the block absent; they do exercise the handler, the settings block and the stage list for coverage (L3, accepted). Geometry cases run at 320, 767, 768 and 1024 on a constructed page.

## Timings (seconds, wall time alone, Windows, Node start-up included)

| File | Run |
|---|---|
| `tests/check-gac-s13-declared-ci.js` (49 passed after additions, 43 before) | 0.6 |
| `tests/check-gac-s18d-org-checks-view.js` (51 passed) | 0.7 |
| `tests/e2e/gac-s13-declared-ci.spec.js` (8 passed, NODE_ENV=test) | 13.4 |

## Mutations (file restored with `git checkout -- <file>`, `git status --short` clean after each; run of `tests/check-gac-s13-declared-ci.js`)

| # | Mutation | Result | Killed by |
|---|---|---|---|
| M1 | filter drops `ciChecksX` too | killed | T36 |
| M2 | module filter drops everything | killed | T36 |
| M3 | module filter drops nothing | killed | T16 to T19, T26, T36 |
| M4 | filter misses exact `ciChecks` | killed | T36 |
| M5 | module also claims `addedChecks` | killed | T36 |
| M6 | old list keeps `ciChecks` rejections (duplicate) | killed | T26, T36, R1 |
| M7 | old list keeps `addedChecks` rejections | survived; killed by added K1 | K1 |
| M8 | old list drops other settings starting x | survived; killed by added K1 | K1 |
| M9 | old list drops everything | killed | T36 |
| M10 | block inside the `usable` condition | killed | T10 |
| M11 | block never rendered | killed | T1 to T10 and more |
| M12 | block in all states | killed | T20 to T24, R2 |
| M13 | block not in no-file | killed | T10 |
| M14 | block in every state except unreadable | killed | T20, T22 to T24 |
| M15 | guards in all states | killed | T20 to T24 |
| M16 | guards also in no-file | killed | T20, T22 to T24 |
| M17 | guard map a plain object | survived; killed by added K5 | K5 |
| M18 | duplicate guards overwrite | killed | T12 |
| M19 | declared label missing | killed | T2, T35 |
| M20 | only the none sentence | killed | T1 to T6 and more |
| M21 | none sentence always shown | survived; killed by added K2 | K2 |
| M22 | statement sentence missing | killed | T4, T6 |
| M23 | rejected entries never shown | killed | T16 to T19, T26, T36, R1 |
| M24 | rejected heading h2 | survived; killed by added K3 | K3 |
| M25 | block heading h5 | survived; killed by added K3 | K3 |
| M26 | rest sentence missing | killed | T17 |
| M27 | guard name unescaped | killed | T25 |
| M28 | guard control characters kept | survived; killed by added K4 | K4 |
| M29 | guard name not cut | survived; killed by added K4 | K4 |
| M30 | guard cut length 1000 | survived; killed by added K4 | K4 |
| M31 | guard wording changed | killed | T6, T11, T12, T25, T29, T30, R1 |
| M32 | label wording `verified` | killed | T2, T33, T35 |
| M33 | empty guard makes a line | survived; killed by added K4 | K4 |
| M34 | guard css missing | killed | C2 |
| M35 | shared row css dropped from the module css | survived; killed by added K6 | K6 |
| M36 | css not added to settings css | killed | C1 |
| M37 | guard line never shown in the page | killed | T6, T11, T12, T25, T29, T30, R1 |
| M38 | guard line doubled | killed | T6, T11, R1 |
| M39 | guards ignore rules | killed | T6, T11 and more |
| M40 | handler omits `rules` | killed | R1 |
| M41 | guards not passed to `stageItem` | killed | T6, T11 and more |
| M42 | no-op replacement (control) | survived by design | none |

42 mutations ran including the control; after the added tests K1 to K6 every real mutant is killed (rerun confirmed only the control survives). Added tests: K1 composition of the two filters and other rejections, K2 none sentence absent when checks are declared, K3 heading levels, K4 guard line control characters, cut and empty guard, K5 prototype and missing-stage guards, K6 module css carries the shared row css.

## Findings

- L1 (LOW, fixed): seven survivors in the builder's tests (composition with `addedChecks`, none sentence, headings, guard text limits, prototype keys, css) closed by K1 to K6.
- L2 (LOW, accepted): the `declared` label depends on the shared row markup through a regular expression; T2 and T35 would fail on drift.
- L3 (LOW, accepted): the browser real-route cases cannot show the block (test mode); they only exercise server code for the coverage ratchet.

## Could not be run

A real organisation file on a real repository; the coverage ratchet; a Linux or CI browser run; the owner's manual 768 pixel review.
