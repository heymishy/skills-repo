## Definition of Ready: Print an organisation's added checks as advisory lines on the command line and in continuous integration

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18e.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18e-test-plan.md
**Verification script:** artefacts/2026-12-14-gates-audit-configurable-checks/verification-scripts/gac-s18e-verification.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s18e-review-1.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-22

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18e-dor-contract.md, reviewed against the ACs and test plan (B1/D1, the CLAUDE.md rule that the contract must not exclude a file the test plan needs): no mismatch found. The contract's will-not-be-built list names behaviours and the files `src/enforcement/cli-outer-loop.js`, `src/enforcement/cli-gate-advance.js` and `governance/check-list.json`; the test plan asserts against them only that they are unchanged or still true (H1, H2) and reads `gate-check-results.js` only (T2), and no test needs any excluded file edited. The files the plan does need edited (`added-check-advice.js`, `working-copy-rules.js`, `governance-package.js`, `bin/skills`) are in the contract.
**schemaDepends:** []

**Merge first:** nothing blocks. gac-s18a and gac-s18b (the reader and the judge) and gac-s10c1b, gac-s10c3a and gac-s10c3b (the command line and CI readers) are merged. The builder reads the BUILT `bin/skills`, `working-copy-rules.js`, `reportOrganisationRules` and `evaluateAddedChecks` first.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | PASS | 7 acceptance criteria in Given/When/Then form; complexity 2; scope Stable |
| H7 | No unresolved HIGH review findings | PASS | Run 1 found 1 HIGH (a gate name has no defined stage; the existing reader is inert for most gates), fixed; run 2 PASS, 0 HIGH, 0 MEDIUM, 2 LOW. Written by the same AI session as the story: not independent |
| H8, H8-ext | Test coverage, schema dependencies | PASS | 7 of 7 criteria covered by 56 numbered tests, 1 non-functional and 6 hygiene tests; `schemaDepends` is empty |
| H9 | Architecture constraints | PASS | Populated; ADR-013 (one reader, one judge), the decisions of 2026-12-18 (block applies on the web only), the carry-forward points of 2026-12-22 |
| H-E2E | Browser-dependent ACs | n/a | None: the output is text |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | PASS | Confidential; profile at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md; security (T47 to T51, H4) and performance (N1) each have a test |
| H-GOV | Discovery has a named approver | PASS | Hamish King, Platform Owner (discovery approved 2026-12-16) |
| H-ADAPTER | Injectable adapter wiring | n/a | No adapter or stub is added. T16 and T34 are the differentiating tests |
| H-INF, H-MIG | Infrastructure and migration | n/a | None |
| H-DESIGN | Design colours | n/a | No screen (`hasDesignSystemTrack: false`) |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | OK | Declared stable |
| W3 | MEDIUM review findings | OK | 1-M1 to 1-M5 applied to the story |
| W4 | Verification script reviewed | WARN | Not yet read by the owner. 8 scenarios; scenario 7 is a one time check on a real local checkout |
| W5 | Uncertain test gaps | WARN | (a) The CI report is tested through its function and through `bin/skills --ci`, not through a real workflow run. (b) The child process cases build a small temporary repository root; if the validator needs more files than the test writes, the builder extends the fixture, not the product code. (c) T16 (equal state bytes) assumes two identical temporary roots produce identical state files; a timestamp the platform writes would need to be fixed by the test's clock seam, as gac-s10c1b's tests do |
| Other | Additive edits to shared modules | WARN | `working-copy-rules.js` and `governance-package.js` gain new functions and appended lines only; H3 asserts the existing functions return what they returned. A conflict with another story is resolved by keeping both |
| Other | Check list | WARN | `cli-outer-loop.js` and `cli-gate-advance.js` are cited line by line and must not be edited; `bin/skills` is not cited as a source file (checked in `governance/check-list.json`). `node scripts/check-gate-list.js` must exit 0 |

## Open questions for the owner (each with a recommended answer)

Q1. The advisory lines are added in `bin/skills` after the validator or `gate-advance` returns, not inside `cli-gate-advance.js`, because that file is cited line by line by the check list and its success path prints nothing of the platform's. Recommended: yes. Consequence of no: edit `cli-gate-advance.js` and refresh its 10 cited line numbers in the same commit, as gac-s18c does for `journey.js`.
Q2. The gate to stage mapping (`definition-complete` is `definition`, `dor-signed-off` and `definition-of-ready` are `definition-of-ready`, and so on; `branch-complete` and `definition-of-done` have none) is the web's own `STAGE_GATES`, and a test keeps the two equal. Recommended: yes.
Q3. In CI, only the `definition-of-ready` stage is reported, because the report judges only the story's definition of ready file. Recommended: yes (the other stages' artefacts are not what that job reads). Consequence of no: a larger report that judges every changed artefact, which is a new story.
Q4. Control characters are shown as `\uXXXX` escapes (as the report already does), not removed, and each line is cut at 300 characters. Recommended: yes.
Q5. A failing `block` check prints `(blocks on the web only)` on the command line. Recommended: yes (it tells the person the web will refuse what the command line only advises). The other fixed words (`ADVISORY org-check:`, `not judged:`, `the advisory lines could not be produced`) are proposed here and not yet seen by the owner. Recommended: accept.

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Print an organisation's added checks as advisory lines on the command line and in continuous integration - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18e.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18e-test-plan.md
Contract: artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18e-dor-contract.md

Do not start until the owner has signed off below. Merge first: nothing; the upstream stories are on master.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s18e-plan.md; name the advice module, the additive reader functions, the CI report lines and the bin/skills lines as separate tasks), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s18e-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json. A step is skipped only when the owner says so, and only then is `Skip: gac-s18e <artefact-id>, approved by <name>` written in decisions.md.
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run only your own tests with NODE_PATH set to the main node_modules: tests/check-gac-s18e-advisory-lines.js (new) and the unchanged files listed in the contract. The child process cases must use a temporary repository root the test builds, never the working tree.
- Confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn.
- ADR-013: do not reimplement a check type or parse a rule file; call `evaluateAddedChecks` once per run and use the entries the reader returns. Do not edit src/enforcement/cli-outer-loop.js, src/enforcement/cli-gate-advance.js, governance/check-list.json or src/enforcement/tenant-rules.js and added-checks.js; run `node scripts/check-gate-list.js` (expect OK).
- Add new functions to working-copy-rules.js and governance-package.js; do not change what the existing functions return (H3). The exit code of every command is the platform's own, in every branch, including a fault.
- Use the web's STAGE_GATES for the mapping (a test keeps them equal); resolve the artefact as validate does (relative to the repository root, refused outside it); read it once as UTF-8.
- Escape control characters and line separators as \uXXXX (reuse the report's `oneLine`), cut lines at 300 characters, write advisory lines to standard error.
- Do not claim real workflow behaviour was proved: the CI report is tested through its function and `bin/skills --ci`.
- Open a draft pull request with `Fixes` only if a tracking issue exists; do not mark it ready for review.

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off all four as recommended" to "As engineering lead, do you sign off all four to be built on those recommended answers?" (gac-s11a, gac-s11b, gac-s18d and gac-s18e, on the recommended answers to the owner questions of each definition of ready as put to the owner: gac-s11a any signed-in person who can open the gates view may use the read-only check, viewers included, a request body limit of 65536 bytes, a form page and a result page linked from the settings block, and an automated geometry layout test; gac-s11b a cache per signed-in person and product, the newest 30 open pull requests read and at most 10 shown plus the newest merged change, the new two-request GraphQL adapter, a geometry layout test and the proposed fixed sentences, with the owner's own wording merged by the person who proposed it, with no approval recorded used as written; gac-s18d a rejected entry shown once in the new block, the id shown as org-check:<name>, a geometry layout test and the proposed wording; gac-s18e the advisory lines added in bin/skills, the web's gate-to-stage mapping, only definition of ready reported in CI, control characters escaped and lines cut at 300 characters, and the wording (blocks on the web only) on a failing block check). The reviews of these four stories were written by the same AI session that wrote them and are not independent; the owner was told this before answering.
