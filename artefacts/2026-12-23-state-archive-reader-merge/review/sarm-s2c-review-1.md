# Review report: sarm-s2c (the assurance gate and the remaining tests find archived features, and the guard register is empty)

**Story slug:** sarm-s2c
**Review date:** 2026-12-23
**Run:** 1
**Story file:** `artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2c.md`
**Track:** short (no discovery or benefit-metric file exists by design; traceability is judged against the story's Benefit Linkage plus `reference/reader-inventory.md` and the guard register)
**Categories run:** A, B, C, D, E; F, G and H are not applicable

## Independence statement

This review was written by the same assistant session that wrote the story and the test plan, one pass later. It is a self-review, not an independent one, and it cannot catch a misreading the author made twice. The owner or a second reviewer should treat the findings below as a checklist the author ran, not as a second opinion. The definition of ready records this limit as a warning (W-REVIEW).

## FINDINGS

**HIGH: none.**

### MEDIUM

**2c-M1 (Category E, architecture and policy): a required check workflow is changed.** The assurance gate is a required check, and a mistake in it blocks every pull request. Mitigations in the story: five steps only change, everything else is compared line by line with master (T11), pull request values are passed through `env:` or arguments (T13), the YAML is parsed (T12), the owner reviews it as a policy-governed file, and the check must be green on the pull request itself (AC2). Remaining risk: a step that behaves differently only on a branch pattern not in the fixtures; T8 compares with master's inline code on the same inputs.

**2c-M2 (Category C, AC quality): the auto-resolve step picks "the last in-progress feature".** The inline code selects by position in the active file; the script must keep that rule exactly (T5) and never pick an archived feature, because archived features are finished. If the owner later wants a different rule, it is a separate story.

**2c-M3 (Category D, scope): the verify-at-build tests are in scope only if the trial run fails them.** The contract lists them with that condition; a test that already passes is not edited (AC3). The full-suite failure list from the owner may add readers; a reader not in the contract is reported, not edited.

**2c-M4 (Category D): this is the story that empties the guard register.** AC4 lists the sixteen entries by name so that the count (39 in all: 16 in sarm-s2a, 7 in sarm-s2b, 16 here) can be checked. It must be built after both earlier stories.

### LOW

**2c-L1 (Category C):** `ci-audit-comment.js` and `extract-pr-slug.js` take an object from their caller; they are expected to need no edit (they move to `tolerant` with that reason), and T9 proves the same output for merged and active-only objects.

**2c-L2 (Category A):** `confirm-incident-fix.js` only takes the state path and passes it on; it was not seen to look a story up. Verify at build; it is classified `not-a-lookup` if so.

### Claims verified against the code

- `.github/workflows/assurance-gate.yml` reads the state file inline at lines 35, 129, 138, 170 and 231; read on 2026-12-23. The branch-name step calls `extractFeatureSlugFromBranchName` from `scripts/extract-pr-slug.js`, and the auto-resolve step filters out stages `archived`, `definition-of-done` and `released`.
- The guard's unscanned list holds the workflow, `extract-pr-slug.js`, `confirm-incident-fix.js`, `check-enfr-s1-...` and the end-to-end spec; the scanned register holds `ci-audit-comment.js` and the tests named.

## Verdict

**Pass with no HIGH finding** (self-review, not independent). Four MEDIUM findings are addressed or accepted as recorded above.
