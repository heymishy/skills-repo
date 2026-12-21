# Definition of Done: Judge an added check with four fixed check types, and reserve the org-check: prefix (gac-s18b)

**PR:** https://github.com/heymishy/skills-repo/pull/1228 | **Merged:** 2026-12-21T23:05:12Z (UTC; merge commit b2ac32ebe)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18b-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18b-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for. The change adds the pure module `src/enforcement/added-checks.js`, which judges an organisation's added check with four fixed check types (`heading-present`, `text-present`, `text-absent`, `field-filled`), and one refusal in `checkList` of any identifier beginning `org-check:`. Nothing in production calls the judge yet; gac-s18c does.

The deviations are: (1) the test file grew from the plan's 62 tests to 74 after the independent review; (2) the verification script was not run by a person; (3) four carry-forward findings that later stories must act on are open.

---

## AC Coverage

Layer: every row is asserted by the plain Node story file `tests/check-gac-s18b-added-checks.js` (74 assertions on master after the merge, run for this record: 74 passed, 0 failed). The test plan numbers T1 to T62; tests R1 to R12 were added by the independent reviewer.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: one result per entry of the stage given, in order, with the shape `{ id, name, result, mode, detail }`, entries for other stages produce nothing and inputs are never changed. Passes (T1 to T7); mutations M41, M42 and M48 killed. | `integration-real-code` | None |
| AC2 | ✅ | Criterion: `heading-present` passes only for a heading line of one to six `#` characters equal to the text ignoring case and surrounding spaces; body text and longer headings fail. Passes (T8 to T15); a heading inside a fenced code block counts (T15), as the owner answered. | `integration-real-code` | None |
| AC3 | ✅ | Criterion: `text-present` is a literal, case-sensitive substring test, and pattern symbols such as `a.*b` and `(` are looked for as those characters. Passes (T16 to T20, with R9 and R10 probing further symbols). | `integration-real-code` | None |
| AC4 | ✅ | Criterion: `text-absent` passes when the literal text is not contained and fails when it is. Passes (T21 to T23, with R1 for an empty artefact). | `integration-real-code` | None |
| AC5 | ✅ | Criterion: `field-filled` passes for a line `**<label>:** <value>` with a matching label (case and surrounding spaces ignored) and a value that is not empty or `N/A`, `NA`, `None` or `TBD`; the first occurrence is judged. Passes (T24 to T35, with R2 for a leading-space line). | `integration-real-code` | None |
| AC6 | ✅ | Criterion: a failed check's `detail` is the entry's `message` when given, otherwise a fixed sentence by type including the text, and the function returns no markup of its own. Passes (T36 to T40, with R5 for an empty message). | `integration-real-code` | None |
| AC7 | ✅ | Criterion: an artefact over 1048576 UTF-8 bytes gives `not-run` with `Not judged: the artefact is over 1 MB.` and a non-string throws a `TypeError`. Passes (T41 to T45, with R3 and R4 pinning the exact three-byte and four-byte character boundary). | `integration-real-code` | None |
| AC8 | ✅ | Criterion: the function accepts no platform result and only produces `pass`, `fail` or `not-run`, so it can only add strictness; a list of only passing results leaves a caller's failure count unchanged. Passes (T46, T47). | `integration-real-code` | None |
| AC9 | ✅ | Criterion: `buildOrgCheckId(name)` returns `org-check:<name>` for a name matching `^[a-z][a-z0-9-]{1,39}$` and throws otherwise, including a colon name such as `gate:discovery`; `ORG_CHECK_PREFIX` is `org-check:`. Passes (T48 to T54). | `integration-real-code` | None |
| AC10 | ✅ | Criterion: `checkList` refuses any entry whose id begins `org-check:` with a fixed message, no real entry begins with it, and the real list stays valid. Passes (T55 to T58, with R12 pinning the exact prefix); the PR body records `node scripts/check-gate-list.js` OK (124 entries) and the review ran it with exit 0. | `integration-real-code` | None |
| AC11 | ✅ | Criterion: the module source has no `require`, `eval`, `new Function`, `new RegExp` or `RegExp(`, and ten entries over a 1 MB artefact are judged in under 100 milliseconds. Passes (T59 to T61 per the review; the plan lists T59 to T62, and the review's T62 is the frozen type list). The test's best of five was about 20 ms. | `integration-real-code` | A cold first call over 1 MB with ten entries took about 74 ms in the reviewer's probe, inside the bound with less margin than the test's 20 ms (finding L2) |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **74 tests, not 62.** The independent review found behaviours no test pinned (an unknown check type, text-absent on an empty artefact, the exact byte boundary, a leading-space field line, an empty message, the frozen type list, the exact prefix of the check-list refusal) and added R1 to R12 (12 tests; 62 became 74).
2. **Files touched** match the contract: the new `src/enforcement/added-checks.js`, one refusal block in `src/enforcement/check-list.js`, the new test file and the plan. `cli-outer-loop.js`, `governance/check-list.json` and `scripts/check-gate-list.js` are not edited (stated in the PR body and the review). No existing test file was edited.
3. **Unknown check type** returns `not-run` with `Not judged: unknown check type.`; the story is silent, and the review accepted this as the safest word.

## Test Plan Coverage

**Tests from plan implemented:** 62 planned (T1 to T62), 74 built (12 added by the reviewer).
**Tests passing:** 74 / 74 on master after the merge (run for this record).

**Red-first:** 7 passed, 55 failed before the build (from the PR body).
**Independent review:** PASS WITH FINDINGS, no high or medium finding (`review/gac-s18b-implementation-review.md`). Five low findings: L1 fixed by the 12 added tests; L2 to L5 accepted (below).
**Mutations:** 60 tried (from the PR body); 10 survived the builder's tests and are killed by the reviewer's 12 tests; two equivalent mutants remain. Probes with pattern characters, 200000-character text, `__proto__`, `constructor` and Unicode found no fault.
**Linux check:** WSL, node 20, on the branch merged with current master: gac-s18b 74, check list 56, gate list OK (from the PR body).
**CI:** `gh pr checks 1228` shows nine checks, all passed: Core browser tests, Cross-tenant isolation spec, Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A E2E (staging), Scenario B E2E (staging), Validate traceability chain, Watermark gate.
**Full suite in a disposable clone** (with gac-s18a, gac-s8a and gac-s5a merged with master): 967 files, 6 failed, none from this story (load-related timing tests, per the PR body).

**Not run:** the manual verification script `verification-scripts/gac-s18b-verification.md` was read but not run, because it needs gac-s18a and gac-s18c (review record); it still needs a person to run it once gac-s18c exists. The full `npm test` was not run in a worktree, by the repository's rule.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Performance (AC11) | ✅ | Best of five about 20 ms against a 100 ms bound; cold first call about 74 ms (L2). |
| Security: pure, literal comparison only, no code, pattern, path or network from the file | ✅ | T59 source scan; mutation M47 (a `require` added) killed; probes R9 and R10. |
| Accessibility | n/a | No screen. |
| Audit: the identifier carries the reserved prefix so a result is attributable to the organisation | ✅ | AC9 and AC10 tests (T48 to T58). |

## Metric Signals

No metric signal is recorded for this story. The judge is not yet called by anything in production, so no measured value moves until gac-s18c wires it.

## Follow-ups (open carry-forward items, recorded in `decisions.md` for gac-s18c)

- The module trusts the shape of an entry that the reader of gac-s18a has already filtered. An invalid `name` makes `buildOrgCheckId` throw a `TypeError` for the whole call, so gac-s18c must catch it and report a fixed message (finding L3). gac-s18a now rejects missing, null, numeric, empty and whitespace-only text and bad names.
- gac-s18c should call the judge once per stage, not once per entry (finding L2: about 74 ms cold for ten entries over 1 MB).
- gac-s18c must decide what `not-run` means for a block-mode entry, because a block entry with a mistyped type would not refuse as the judge stands (finding L4).
- `field-filled` is strict: the line must start with `**` at column 0, the colon sits inside the bold marker, and `**N/A**` counts as filled (finding L5); the help text of gac-s18d should say so.
- `checkList` does not refuse `Org-check:x` or an id with a leading space; the story reserves exactly the lower-case prefix.
- The verification script has not been run by a person.
