# Implementation review: gac-s18a read version 2 of an organisation's rule file

**Branch:** feature/gac-s18a (builder commits 12e131cc9 red tests, 9ad1bf6c3 implementation, 3d794ab81 format document; reviewer additions in the commit that carries this record). **Verdict:** PASS WITH FINDINGS. No HIGH or MEDIUM finding. Four LOW findings: one fixed by added tests, three accepted or passed to later stories.

## Spec and quality

- Scope matches the DoR (Definition of Ready) contract: `src/enforcement/tenant-rules.js`, the new test `tests/check-gac-s18a-read-v2.js`, the three amended tests, the format document `reference/tenant-rules-format.md` and the plan `plans/gac-s18a-plan.md`. Nothing else is in `git diff origin/master...HEAD`.
- Version 1 reads exactly as before. The only changes to the version 1 path are the two empty arrays on every result (file, absent file, malformed file) and the `schemaVersion` carried through. The version 2 keys are listed as not recognised for a version 1 file and never act (the resolver is called only when the version is 2; mutations M5, M6 killed).
- `schemaVersion` must be the whole number 1 or 2 (`2.0` parses to 2 and is accepted); anything else gives the reason `schemaVersion is missing or not 1 or 2`.
- Limits are enforced per entry and the entry is rejected once, for its first fault in field order (name, stage, type, text, mode, message; name, workflowFile, job, guards, description). An invalid entry is dropped alone. Reasons are fixed text; the rejection carries the stored value only in `given`, cut to 100 characters, and the setting carries the position, the field, or for an unknown key the key cut to 100 characters.
- Text is literal data: no `RegExp`, `eval` or `Function` in the module (T66 scans the source). Prototype keys inside an entry make the whole file malformed through the existing scanner (T62, T63). Entries are built field by field, so they are fresh plain objects holding exactly the stated keys.
- The three amended existing tests changed only in the contract's way: the expected reason text, and T31 of gac-s10a1 (`{"schemaVersion":2}` becomes `{"schemaVersion":3}`; the version 2 case lives in the new file). No assertion was weakened or removed.
- Every acceptance criterion (AC1 to AC11) has assertions that really check it. The gaps the mutations exposed are listed below and are closed.

## Coordinator question (shape the judge can trust)

The gac-s18b judge trusts entry shape, so the reader must drop a bad entry. Verified and now tested directly (R1 to R6, R22, R24): an added check whose `text` is missing, null, a number or empty is rejected (`must be text` or `must be 1 to 120 characters`); whose `name` is missing, not text or not matching the pattern is rejected (`must be text` or the pattern reason, including a leading capital, a leading digit, an underscore and a colon); whose `type` is missing or not one of the four types is rejected (`must be one of the four check types`); and a missing `stage` is rejected. So `buildOrgCheckId` never sees a bad name and the judge never sees a non-string text. Whitespace-only text is NOT rejected: a text of `"   "` is 3 characters with no control character and is accepted (see L2).

## Timings (seconds, wall time alone, Node start-up, Windows; other agents were running, so they may be inflated)

| File | Result | Time |
|---|---|---|
| `tests/check-gac-s18a-read-v2.js` | 105 passed, 0 failed (80 built, 25 added by this review) | 0.4 |
| `tests/check-gac-s10a1-tenant-rules-function.js` | 159 passed | 0.4 |
| `tests/check-gac-s10b1c1-confirm-refusal.js` | 69 passed | 18.9 |
| `tests/check-gac-s10c1b-cli-thresholds.js` | 76 passed | 33.5 |
| `tests/check-gac-s10b1a-resolve-tenant-rules.js` | 56 passed | not timed |

`tests/check-gac-s10a2-platform-floors-and-validator-settings.js`, `tests/check-gac-s10b2a-rule-columns.js`, `tests/check-gac-s1-check-list.js` and `scripts/check-gate-list.js` all exit 0. The slow neighbour is the existing cli-thresholds test (about 33 seconds alone while other agents ran), unchanged by this story.

## Mutations (one at a time on `src/enforcement/tenant-rules.js`; the file restored and `git status --short` checked clean of source changes after each; first run of `tests/check-gac-s18a-read-v2.js`, survivors also run against the three amended neighbours)

104 mutations were defined and 103 ran (M51 did not apply and duplicates M52). The first number is the count of failing tests; B means built by the builder, R means added in this review.

| # | Mutation | Result | Killer |
|---|---|---|---|
| 1 | schemaVersion 2 not accepted | killed (60) | T7 |
| 2 | schemaVersion 3 accepted too | killed (2) | T4 |
| 3 | version test loosened to a range | killed (3) | T11 |
| 4 | old reason text kept | killed (8) | T9 |
| 5 | version 1 file acts on new keys | killed (2) | T14 |
| 6 | resolver runs for any version | killed (2) | T14 |
| 7 | result schemaVersion always 1 | killed (2) | T7 |
| 8, 9 | added limit 11 and 9 | killed | T52, T51 |
| 10, 11 | CI limit 21 and 19 | killed | T53 |
| 12 | limit test off by one (`>`) | killed (3) | T52 |
| 13, 14, 15 | text maximum 121, 119, minimum 0 | killed | T34a |
| 16, 17 | message and description maximum 201 | killed | T36a, T47 |
| 18, 19 | job maximum 101, minimum 0 | killed | T45a |
| 20 | name maximum 41 | killed | T28 |
| 21 | name maximum 39 | survived, killed by R14 | R14 (40 character name accepted) |
| 22 | name minimum 1 character | killed | T27 |
| 23 | colon allowed in name | killed | T30 |
| 24 | leading capital allowed | survived, killed by R22 | R22 |
| 25 | leading digit allowed | survived, killed by R7 | R7 |
| 26, 27 | name pattern unanchored at end or start | killed | T28 |
| 28 | underscore allowed | survived, killed by R9 | R9 |
| 29, 30 | duplicate names allowed; names never recorded | killed | T31 |
| 31 | duplicate pair allowed | killed | T48 |
| 32, 33 | pair compared on file only or job only | killed | T39, T44 |
| 34 | pair compared case-insensitively | killed | T50 |
| 35 | pair keyed by joined text | survived, killed by R16 | R16 |
| 36 | pair never recorded | killed | T48 |
| 37 | unknown key accepted | killed (2) | T25 |
| 38 | rejected entry kept (no early return) | killed (38) | T26 |
| 39, 40, 41 | non-object, array, null entry accepted as object | killed | T22, T23, T24 |
| 42 | null optional field skipped | survived, killed by R10 | R10, R11, R15 |
| 43 | mode null accepted | survived, killed by R10 | R10 |
| 44 | any text accepted as mode | killed | T35 |
| 45 to 48 | wrong defaults (mode, message, guards, description) | killed | T17, T18, T38 |
| 49, 50 | mode or guards required | killed | T17, T20 |
| 52, 53, 54 | stage or type not validated; type list missing a type | killed | T32, T33, T16 |
| 55 | control character allowed in text | killed | T34c |
| 56 | control pattern misses delete character | survived (only a neighbour caught it), killed by R18 | R18 |
| 57 | control pattern misses tab | killed | T45c |
| 58 | length counted in UTF-16 units | survived, killed by R17 | R17 |
| 59 to 64 | workflowFile directory, extension, `..`, backslash checks dropped | killed | T39 to T42, T44 |
| 65 | control character allowed in workflowFile | survived, killed by R23 | R23 |
| 66, 67 | workflowFile length 101 and 99 | killed | T43, T44 |
| 68 | directory without trailing slash | killed | T39 |
| 69 | workflowFile not text accepted | survived, killed by R23 | R23 |
| 70, 71 | name or text not text accepted | killed | T26, T36c |
| 72 | rejected value echoed into the reason | killed (28) | T26 |
| 73 | unknown key not cut in the setting | survived, killed by R13 | R13 |
| 74 | unknown key value echoed in the reason | killed | T25 |
| 75 | over-limit reason wrong | killed | T52 |
| 76 | over-limit entries kept | killed | T52 |
| 77, 78 | entry reason text; 1-based index | killed | T22 |
| 79, 80 | entries shared by reference | killed | T17, T38 |
| 81 | builder copies every key of the entry | equivalent mutant (unknown keys are rejected first, so the copy holds the same fields) | none possible |
| 82, 83 | returned field order changed | killed | T16, T37 |
| 84, 85, 86 | first fault order changed (stage before name, text before type, job before file) | survived, killed by R24, R25 | R24, R25 |
| 87 | rejection order ci before added | killed (18) | T39 |
| 88 to 91 | key not an array accepted; reason text changed | killed | T55, T56 |
| 92, 93 | extra key allowed in a declared or an added check | survived, killed by R15, R12 | R15, R12 |
| 94 | unknown key test lets one name through | killed | T47b |
| 95, 96 | arrays missing on malformed or absent results | killed | T3, T2 |
| 97 | arrays shared between calls | survived, killed by R21 | R21 |
| 98, 99 | file size limit 10241 and 10239 | survived (only a neighbour caught them), killed by R20 | R20 |
| 100 | version 2 keys never listed as not recognised | killed | T14 |
| 101 | version 2 unknown key not listed | survived, killed by R19 | R19 |
| 102, 103 | forbidden key list loses `constructor` or `__proto__` | killed | T63, T62 |
| 104 | rejected value cut at 101 | killed | T34b |

Summary: 103 ran; 1 equivalent (M81); 74 killed by the builder's tests; 25 survivors of the builder's file were killed by the 25 added tests (3 of them, M56, M98 and M99, had been caught only by a neighbouring file). No survivor remains. M51 (stage not validated) was not applied (text did not match) and is covered by M52 and T32.

## Findings

- L1 (fixed): the builder's tests left 25 of the above mutations alive (boundaries of the name pattern, non-text and null optional fields, first fault order, key lists, Unicode length, size limit, fresh arrays, extra top level key). Added R1 to R25 (25 new tests; 80 became 105 passing). Every one was checked to fail against its mutation.
- L2 (accepted here, passed to gac-s18b): a `text` of only spaces is accepted by the reader (length 1 to 120, no control character). A `text-present` check on `"   "` then passes on almost any artefact and `text-absent` almost always fails. The story does not ask for whitespace rejection; gac-s18b should either trim before judging or the owner should decide to tighten the reader. A tab or newline is already rejected as a control character.
- L3 (accepted): the rejection `setting` for an unknown key contains the file's own key text (cut to 100 characters, and control characters are not removed). This module does not render, but gac-s13 and gac-s18d must escape `setting` and `given` as they do for version 1.
- L4 (accepted): `message` and `description` accept the empty string (the limit is 0 to 200); only `text` needs at least 1 character. A check with an empty `message` returns it as an empty string, not `null`, so later code should test for an empty message as well as `null`.

## Controls

Every file in the timings table passes. `git diff origin/master...HEAD` touches only contracted files. The source file was restored with `git checkout -- src/enforcement/tenant-rules.js` after every run, and `git status --short` showed only the test file modified by this review. The mutation harness is `gac-s18a-mutate.js` in the session scratchpad (not committed). Not run: the full `npm test` (forbidden for this work); the neighbours were run alone.
