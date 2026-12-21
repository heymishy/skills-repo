# Definition of Done: Show an organisation's own rule file text inside the gates view (gac-s19)

**PR:** https://github.com/heymishy/skills-repo/pull/1225 | **Merged:** 2026-12-21T21:40:52Z (merge commit 23ef584c6)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s19.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s19-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s19-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

The gates view now shows the organisation's rule file text in a closed disclosure at the bottom of the settings block, with its schema version (valid files only), the SHA-256 (Secure Hash Algorithm, 256 bit) hash of exactly the text shown and the time it was read. Deviations: five tests were added after the plan (R1 to R5), one existing test was edited as the contract allowed, and two planned checks are not evidenced as run (the real GitHub reader and the manual layout cross check, listed below).

---

## AC Coverage

Layers: AC1 to AC8 are asserted by the plain Node file `tests/check-gac-s19-rule-text.js` (45 assertions: 40 as built plus R1 to R5 from the independent review). AC9 is asserted by the browser spec `tests/e2e/gac-s19-rule-text-view.spec.js` (5 cases, E1 to E5, counted separately). AC (Acceptance Criterion) identifiers follow the story file; test identifiers follow the test plan.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: in state `file` the settings block holds a closed `details` element with the fixed summary, the normalised text in a focusable `pre` with an accessible name, and the schema version, hash and read time lines once each. Passes (T1 to T4, and T5 with the real resolver and cache). | `integration-real-code` | None |
| AC2 | ✅ | Criterion: markup, script, a closing `pre` tag, quotes, `&` and `<` in the text are escaped in states `file` and `malformed`, and the visible text equals the file's text. Passes (T6 to T8). | `integration-real-code` | One mutation (quotes not escaped inside the preformatted block) survived as an equivalent mutant: it changes nothing visible |
| AC3 | ✅ | Criterion: a malformed file of at most 10240 bytes shows its text, hash and read time, with no schema version line and the reason not repeated. Passes (T9 to T11, and T12 with the real resolver for a duplicate key and for invalid UTF-8). | `integration-real-code` | R4 added after review (a schema version line for a malformed file) |
| AC4 | ✅ | Criterion: a file over 10240 bytes or over 1 MB shows no text and the fixed sentence, the hash only when computed, and an empty file is not mistaken for either. Passes (T13 to T16). | `integration-real-code` | R3 added after review (the limit is counted on normalised bytes, not characters) |
| AC5 | ✅ | Criterion: in the eight no-text states (including a colleague's cached read for a person whose own token cannot read) there is no block and none of the file text in the page. Passes (T17 to T21). | `integration-real-code` | None |
| AC6 | ✅ | Criterion: another organisation's product id and a missing product id give the same 404 `Not found` with no resolver call, repeated 20 times with two organisations, and no cross-organisation text. Passes (T22 to T24). | `integration-real-code` | None |
| AC7 | ✅ | Criterion: for a file with a byte order mark and CRLF line endings, the hash shown equals the SHA-256 of the text shown, the resolver's hash and the recorded hash. Passes (T25 to T27). | `integration-real-code` | R1 and R2 added after review (an invalid byte in the decoder, a doubled byte order mark) |
| AC8 | ✅ | Criterion: the resolved object has fourteen fields in every state, `text` is a string only in `file` and in `malformed` within the limit, nothing is recorded, logged or remembered with file text, and one resolver call and no extra repository read per page. Passes (T28 to T32). | `integration-real-code` | R5 added after review (where the block sits in the settings block); the existing `FIELDS` list in `check-gac-s10b1a-resolve-tenant-rules.js` gains `text` (the one edit to an existing test, as the contract named) |
| AC9 | ✅ | Criterion: with the text open at 320, 767, 768 and 1024 pixels and a long unbroken line, the text wraps or scrolls inside its block and the page does not scroll sideways (container only at 320). Passes (E1 to E5, 5 of 5 in real Chromium on Windows). Classified at definition of ready as an automated visual test (geometry assertions, not screenshot comparison). | `e2e-browser` | The spec ran on Windows only before the pull request; no separate Linux run is recorded, and it is not established from the check list which PR check ran the new spec. Two browser-spec mutations were killed (no wrap or scroll, unconstrained width) and a summary-position mutation was killed |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Five tests added after the plan:** R1 to R5 (40 became 45), written by the independent reviewer to kill survivors.
2. **One edit to an existing test:** the `FIELDS` list in `tests/check-gac-s10b1a-resolve-tenant-rules.js` gains `text` (one token), named in the definition of ready contract.
3. **One entry in `tests/e2e/capability-matrix.json`** (listed once, lane extended), named in the contract.
4. **The browser spec needs `NODE_ENV=test` in the shell** (its sign-in fixture throws otherwise).

## Test Plan Coverage

**Tests from plan implemented:** the plan lists T1 to T32, five hygiene checks (H1 to H5), three non-functional checks (N1 to N3) and five browser tests (E1 to E5). 40 assertions were built in the Node file (as stated by the review) and 5 browser cases; a one-to-one mapping of the plan's hygiene and non-functional checks to the 40 assertions is not established here.
**Tests passing:** 45 / 45 in the Node file (about 0.5 s alone), 5 / 5 in the browser spec, 56 / 56 in `check-gac-s10b1a-resolve-tenant-rules.js`.

**Red-first:** before any source edit the Node file ran 13 passed, 27 failed; the browser spec could not run before the module existed.
**Independent review:** PASS WITH FINDINGS, no high or medium finding. L1 fixed by R1 to R5. L2 accepted: a raw NUL character is written into the page as is (a browser drops it; the file is malformed anyway and the output is still safe). L3 accepted: `normaliseRuleText` given raw bytes with an invalid byte hashes the replacement character, not reachable because the resolver passes strings.
**Mutations:** 43 tried, 40 killed (six only after R1 to R5), one equivalent survivor.
**Linux check (WSL, node 20, branch merged with master):** gac-s19 45, resolver test 56, gates settings 53, gates states 37, capability matrix 8, check list 56, gate list OK.
**Design tokens check:** passes on `gates-rule-text.js` and `gates-settings.js`.
**Full suite in a disposable clone (with gac-s20 merged in):** 964 files, 6 failed, all load-related timing tests, none from this story (three known, three pass alone).
**PR checks (`gh pr checks 1225`):** all nine passed: Core browser tests, Cross-tenant isolation spec, Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A and Scenario B E2E (staging), Validate traceability chain, Watermark gate.

**Not run:** the real GitHub reader was never exercised (tests use reader doubles); a real-repository check on staging is the next step and needs the owner or whoever holds staging access. Verification script scenario 8, the manual layout cross check on a real or staging page, was not run (it supplements and does not replace E1 to E5); the owner's reading of the verification script was open at the definition of ready.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Tenant isolation, text only for a person whose own sign-in can read the repository | ✅ | T20 to T24: colleague's cached read not shown, 404 identical for another organisation, 20 repeats. |
| Escaping and no file text in logs, records or memo | ✅ | T6 to T8, T30 to T32. |
| Design tokens only | ✅ | H2 asserts no colour literal; design token check passes. |
| Accessibility | ✅ | T2 (focusable `pre` with accessible name), E5 (Enter on the summary). |

## Metric Signals

The story supports the Tier 3 exposure measure (no organisation's file text appears for another organisation); the tenant isolation tests T22 to T24 hold it at zero in test. Review finding 2-L3 at definition of ready noted that the benefit-metric matrix row for that measure did not yet list gac-s19; no later update was found. No production signal is recorded.

## Follow-ups

- Real GitHub read on staging for a product with a rule file, and the manual layout check (see Not run).
- The owner may want a later note on raw control characters in a rule file (review L2).
