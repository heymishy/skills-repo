# Implementation review: gac-s10c1a (apply an organisation's raised thresholds to the definition and definition of ready checks on the web)

**Reviewer:** an independent review agent (separate from the builder), 2026-12-19
**Verdict:** PASS (no HIGH finding; one MEDIUM-free review with three LOW findings: a garbled check list note, and two test gaps where mutations survived)

## Scope checked

Each of the 16 acceptance criteria (ACs) was checked against the diff of build commit 32c6ce73d on master 254dfcc85: `src/web-ui/modules/gate-check-results.js` (`settingsForGate`, `thresholdSentence`, `runAndRecord`, the notice render and the session hand-off), `src/web-ui/routes/journey.js` (the definition of ready refusal call, the failure text and the `org_thresholds_not_applied` log line), `governance/check-list.json`, the one pinned string in `tests/check-gac-s1-check-list.js`, the new test file and its fixtures. The story test file ran 56 passed, 0 failed.

## Stage 1 spec compliance

- AC1 to AC3 (site 1 verdicts for the definition and definition of ready checks with the raised file): `runAndRecord` passes `settingsForGate(gate, args.rules)` as the fifth parameter of `validate`; the tests assert the validator's own check detail and the saved row.
- AC4 (site 2 refusal, 422): the refusal call passes the same settings; the test checks the status and that the move on is refused.
- AC5 (both sites get the same settings object): `settingsForGate` returns `rules.settings` itself, never a copy; the spy test compares by identity. Mutations c and c2 (a copy at either site) were caught.
- AC6 and AC7 (consolidated definition file counts across all stories): covered by fixtures with two stories and one story.
- AC8 and AC12 (sentence on the notice page and on the 422 page and JSON detail): the sentence is added only when the count found is at or above the platform floor and below the organisation's minimum, with the floor read from `rules.floors`; the number comes from the validator's fixed failure text through anchored expressions, so file text cannot forge it. The displayed text is escaped.
- AC9 (`appliedToVerdict`): set when the settings are handed over, independent of pass or fail.
- AC10 (frozen fixture replay with no organisation file): site 1 over all entries and site 2 over the sampled 20 confirms both reproduce the old verdicts.
- AC11 (check list): `scripts/check-gate-list.js` passes; citations and line numbers were updated; the web notes were extended.
- AC13 to AC16 (header-less definition of ready artefact): the validator's failure text is the one in the story; site 2 refuses with 422; the event is logged once, as one JSON line with the four named fields, and only in the failing branch that matches the header-less text; with no organisation file H2 does not run and nothing is logged.
- Scope: nothing beyond the ACs was added. `THRESHOLD_GATES` limits the settings to `definition-complete`, `definition-of-ready` and the alias `dor-signed-off`.

## Stage 2 code quality

- The settings travel only in the fifth parameter, never in `context` (ADR-013 held; test N4 asserts this).
- The shared `rules` object is mutated only to set `appliedToVerdict`, which is the documented intent.
- The sentence is derived from validator output rather than recomputed, so it cannot drift from the verdict. Validators return a single failure text, so the anchored whole-string match is sufficient.
- Security: file-derived text is escaped on every page path and the sentence itself is a fixed string with one integer; the log line carries only the fixed fields and the story id, with no token and no path.
- Performance: test N1 confirms one resolve per confirm and under 100 ms added.
- The one edit outside the DoR contract, the pinned expected call string in `tests/check-gac-s1-check-list.js`, is a necessary consequence of changing the call site (the test pins the exact text of the validator call) and makes no other difference. Judged acceptable.

## Mutation checks

| Mutation | Result | Caught by |
|---|---|---|
| a. settings passed at site 2 only (site 1 passes none) | caught | 27 failing assertions |
| b. settings passed at site 1 only | caught | 15 |
| c. site 2 passes a copy | caught | 6 |
| c2. site 1 passes a copy | caught | 3 |
| d. sentence hard-codes 3 | caught | T10 and others |
| e. sentence added to every failure | caught | 8 |
| f1. `appliedToVerdict` never set | caught | 3 |
| f2. `appliedToVerdict` removed (only-on-pass equivalent not separately expressible) | caught | 3 |
| g. sentence dropped from the JSON detail only | caught | 4 |
| h1. event logged for any header-less definition of ready | caught | 1 |
| h2. event logged twice | caught | 2 |
| i and j. settings handed to every gate, or `settingsForGate` ignores the gate | SURVIVED | none (56 passed) |
| k. count and Given/When/Then floors swapped in `thresholdSentence` | SURVIVED | none (56 passed) |

## Findings

- LOW 1 (check list note text): the two edited web notes in `governance/check-list.json` run the new sentence straight on from the old one without a full stop ("not that record The web hands ...") and end in a doubled full stop (".."). The wording is garbled but the checks pass. Fix by adding the missing full stop and removing the extra one.
- LOW 2 (test gap, mutations i and j): no test notices if the settings are handed to stages outside the threshold gates, because the other stages' validators ignore the fifth parameter, so the rows are identical either way (T44 to T46 pass regardless). The harm is nil today; a spy asserting the fifth argument is `undefined` for `discovery`, `benefit-metric` and `test-plan` would pin the narrowness.
- LOW 3 (test gap, mutation k): every floor used in the tests has the count floor equal to the Given/When/Then floor (3 and 3, or the helper that sets both to the same value), so swapping the two in `thresholdSentence` is invisible. A test with distinct floors (for example 3 and 5) would pin which floor is quoted.

No HIGH or MEDIUM findings. The working tree was clean after the mutation runs (each mutated file restored with `git checkout --`); this record is the only uncommitted file.

## Follow-up after the review (builder)

The three LOW findings were fixed: the two check list notes now read as separate sentences with no doubled full stop; test T53 pins that only the three threshold gates are handed the settings (the other gates get undefined and the applied flag stays false); test T54 uses unequal floors so swapping the criteria floor and the Given/When/Then floor in the sentence is caught. The story test file now has 58 tests, all passing.
