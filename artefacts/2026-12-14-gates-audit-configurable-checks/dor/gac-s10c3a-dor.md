## Definition of Ready: Read the rule file from the base branch for the continuous integration report

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c3a.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c3a-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s10c3a-review-8.md (run 7 is review/gac-s10c3a-review-7.md)
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-19

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10c3a-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract has no must-not-touch file list (its out-of-scope list names behaviours and stories, not files), so no file a test in the plan needs is excluded. The required touchpoints are `src/enforcement/base-rules-reader.js` (new), `scripts/read-base-rules.js` (new), `bin/skills` (one wiring line) and `tests/check-gac-s10c3a-base-rules-reader.js` (new). The workflow file `.github/workflows/assurance-gate.yml` is NOT edited, and the plan only reads it (T38 asserts it does not contain `read-base-rules`). `scripts/read-base-flag.js`, `tests/check-gic-s1-base-flag.js`, `tests/check-gic-s1-workflows.js`, `tests/check-gac-s10c1b-cli-thresholds.js` and `scripts/check-gate-list.js` are read or run unchanged.
**schemaDepends:** []
**Merge first:** gac-s10b1a (the one-reader wording of `not-a-file`); nothing else. Checked on 2026-12-19: the remote `master` is commit 51de10589, and its history holds `feat: gac-s10b1a` (#1207) and every later feature of the first group up to `gac-s10c2` (#1213), so nothing is outstanding. Neither gac-s10c3a nor gac-s10c3b has been built or merged (only their artefacts are on `master`). gac-s10c3a is itself the merge-first story for gac-s10c3b.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 9 acceptance criteria in Given/When/Then form (AC1 to AC9); complexity 2; scope Stable |
| H7 | No unresolved HIGH review findings | ✅ | Run 8 PASS, 0 HIGH, 1 MEDIUM (8-M1, answered in the story: `--full-tree` and the AC4 sub-folder clause), 5 LOW (8-L1 to 8-L5, noted for the build in the story). Run 7 found 1 HIGH (7-H1, a submodule read as absent) and 5 MEDIUM, all answered in the story and confirmed resolved in run 8 |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 9 of 9 criteria covered by 41 numbered tests (T1 to T41: 13 unit, 21 integration, 7 hygiene or regression) plus 3 non-functional tests (N1 to N3), 44 in all; the one upstream story (gac-s10b1a) is merged |
| H9 | Architecture constraints | ✅ | Populated (ADR-013 reads bytes only, one implementation of the git calls, the injectable, the test repository, touchpoints); no Category E HIGH finding |
| H-E2E | Browser-dependent ACs | — | None. B2 (the CLAUDE.md rule that every layout-dependent criterion is classified at definition of ready): no criterion is CSS-layout-dependent, because the story has no screen (Accessibility NFR: not applicable). No end-to-end tooling or RISK-ACCEPT (an explicit, logged acceptance of a known risk) needed; the plan has no Playwright spec |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | ✅ | The story introduces an injectable adapter, `readBaseBranchFile(ref, path)` with `setReadBaseBranchFile(fn)`, in `src/enforcement/base-rules-reader.js`. Rule 1 (stubs throw): the unwired default throws exactly `Adapter not wired: readBaseBranchFile. Call setReadBaseBranchFile() with a real implementation before use.`; AC7 and T2 assert the exact message. Rule 2 (an explicit criterion for the production wiring): AC8. Rule 3 (wiring as its own task): the story says the wiring is its own task, `wireBaseRulesReader(repoRoot)` exported from the module, which calls `setReadBaseBranchFile((ref, p) => readBaseFile(ref, p, repoRoot))`, called in one line from `bin/skills` inside the `validate --story <slug> --ci` branch. The implementation plan must name it as a task separate from the module task. Rule 4 (behavioural wiring test): T32 to T34 run a child `node -e` inside a copy of the install that is a real temporary git repository with two branches holding different rule files, call `wireBaseRulesReader(<install dir>)`, then `readBaseBranchFile` for each ref, and assert two different, individually correct byte results (T33 also asserts the result follows the repository root given); T34 is the weaker source read that `bin/skills` holds the one call. Honest gap: the wiring call must sit inside gac-s10c3b's `try`/`catch`, which does not exist until that story; T34 asserts only that the call is present once, in the `--ci` branch, before `checkHGates`. No mock-shape risk: no existing adapter is reused for a new purpose |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable (reading only; no schema, no deployment change; the runtime image does not hold `scripts/` and no production module requires from it, asserted by T36) |
| H-DESIGN | Design colours | — | Not applicable. The story has no screen and changes no markup, and its pipeline-state entry has no `hasDesignSystemTrack` flag, which is correct for a story with no UI, so the automatic check does not apply |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared stable |
| W3 | MEDIUM review findings | ✅ | Run 8: 1 MEDIUM (8-M1), answered in the story. Run 7: 5 MEDIUM (7-M1 to 7-M5), all answered in the story's "Review findings answered" section, none open. LOW findings 8-L1 to 8-L5 and 7-L2 are handed to the builder (see the Coding Agent Instructions) |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner. It has 12 scenarios |
| W5 | Uncertain test gaps | ⚠️ | Open gaps in the plan, none blocks: (a) the wiring call lies inside a `try`/`catch` that gac-s10c3b creates, so it is not testable here (T34 asserts presence and branch only; gac-s10c3b's plan owns the position); (b) no real pull request run on the real workflow; (c) the script's repository root when run by hand: the story says the install directory for the wired reader and the current directory only for the command line run by hand, and T21 runs the script from a sub-folder of a repository that holds the install copy, which gives the same answer under both readings; (d) a packed blob would make T20 pass wrongly, so T20 asserts the loose object exists first and fails with a clear message otherwise (8-L5); (e) on Windows a loose git object is read-only and a committed file may carry CRLF: T20 clears the attribute and the temporary repositories set `core.autocrlf` to `false` |
| Other | Test plan notes already answered in the story | ⚠️ | The test plan's "Criteria that need a story edit" lists a reading of AC9 (`cat-file` appears in other scripts, so `ls-tree` is the text asserted) and the script's repository root. Both are already answered in the story as it now stands (AC9 names `ls-tree`; the reader bullet states the root for the wired reader and the command line). No story edit is needed. Items 3 and 6 of the plan's notes (a null process status counts as a failed call, a non-numeric size is `ref-unavailable`, a `--ref` starting with a dash exits 2) are in the story's review answers and in tests T11, T12 and T15; the builder must implement them as the tests state and must not decide anything else |
| Other | Release order | ⚠️ | gac-s10c3b must be merged after this story (its tests T46 to T63 cannot pass until this story is merged). This story on its own changes no behaviour a user sees: the new script and module are not read by anything else, and exits 1, 3 and 4 of the new script are read by nothing yet (decision E8 of `reference/gac-s10-group2b-owner-confirmations.md`, for information) |
| Other | Open owner item E8 | ⚠️ | Item E8 in `reference/gac-s10-group2b-owner-confirmations.md` (recommendation: for information, no decision needed): this story adds exit codes 1, 3 and 4 to a new script (the older script it follows used only 0 and 2), puts the reader in `src/enforcement/base-rules-reader.js` with `scripts/read-base-rules.js` as a thin command line, and detects a submodule by tree entry and not by `cat-file -e`. These rest on the owner's standing instruction that mechanical contract additions are decided by an independent reviewer. The owner is asked to confirm or remove them at sign-off; the build does not wait on this |
| Other | Guards | ⚠️ | T38 to T40 pass before any edit as regression guards (the workflow and the older base flag script are untouched; the check list stays true; the command line tests still pass); T41 is a control for CRLF checkouts. T35 and T36 fail before code because the module does not exist |
| Other | Check list | ⚠️ | `governance/check-list.json` cites no line of the new files or of `bin/skills`, so no cited line moves; the builder still runs `node scripts/check-gate-list.js` after the `bin/skills` edit (T39) |
| Other | Sizing | ⚠️ | 9 criteria, 41 numbered tests plus 3 non-functional, complexity 2, scope Stable; one build. Several real temporary git repositories and child processes (a 2 MB file and a 1 MB file written with `Buffer.alloc`); each is short |
| Other | Public repository | ⚠️ | This repository is public. The builder keeps wording about security generic in code comments, tests and the pull request; no file text is printed by this story |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Read the rule file from the base branch for the continuous integration report - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c3a.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c3a-test-plan.md
Merge first: gac-s10b1a must be merged first. It is merged already (remote master 51de10589, checked 2026-12-19); pull master before creating the worktree. This story must itself be merged before gac-s10c3b is built or merged.

Do not start the build until the Proceed line above reads Yes and the owner's sign-off is recorded in the Sign-off section.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s10c3a-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s10c3a-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json (the plan and the review record). A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s10c3a <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Do not edit `.github/workflows/assurance-gate.yml`. Continuous integration is advisory for organisation rules by the owner's decision of 2026-12-18 (option b); do not make the step blocking and do not add an override flag. T38 asserts the workflow does not contain `read-base-rules`.
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change: tests/check-gac-s10c3a-base-rules-reader.js (new), tests/check-gic-s1-base-flag.js, tests/check-gic-s1-workflows.js, tests/check-gac-s10c1b-cli-thresholds.js and `node scripts/check-gate-list.js`, each unchanged and passing.
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary; never trust a bare artefacts/ or src/ path from earlier output
- One implementation of the git calls, in `src/enforcement/base-rules-reader.js`: `readBaseFile(ref, path, cwd, run)` returns `{ outcome: 'bytes', bytes }` (a Buffer, never a decoded string), `{ outcome: 'absent' }`, `{ outcome: 'ref-unavailable' }`, `{ outcome: 'not-a-file' }` or `{ outcome: 'too-large' }`. The git calls, in order: `git rev-parse --verify --quiet <ref>^{commit}` (failure is `ref-unavailable`); `git ls-tree -z --full-tree <ref> -- <path>` (non-zero exit is `ref-unavailable`, empty output is `absent`, mode `100644` or `100755` continues, any other mode is `not-a-file`); `git cat-file -s <ref>:<path>` (above 1048576 is `too-large`; failing or non-numeric output is `ref-unavailable`); `git show <ref>:<path>` (failing is `ref-unavailable`). A null process status counts as a failed call. Output is read as bytes with a limit above the largest size allowed. The text `ls-tree` appears in no other file under `scripts/` or `src/enforcement/`.
- `scripts/read-base-rules.js` is a thin command line and holds none of the git words: `node scripts/read-base-rules.js --ref <ref> [--file <path>]` (`--file` defaults to `governance/tenant-rules.json`). Exit 0 with the bytes unchanged on standard output (`process.stdout.write(bytes)`, no added newline); 1 for `absent`; 2 for `ref-unavailable`; 3 for `not-a-file`; 4 for `too-large`; each failure prints nothing on standard output (one line on standard error is permitted, and never any file text). A missing `--ref`, or a `--ref` starting with a dash, is a usage error exiting 2 with one line on standard error. Any fault inside the command line exits 2, never 1. No production module requires anything from `scripts/`.
- Injectable adapter rule (D37): the unwired default of `readBaseBranchFile` throws exactly `Adapter not wired: readBaseBranchFile. Call setReadBaseBranchFile() with a real implementation before use.` Name the wiring as a separate task in the implementation plan, distinct from the module task: `wireBaseRulesReader(repoRoot)` exported from the module, and one line in `bin/skills` inside the `validate --story <slug> --ci` branch, before `checkHGates` (gac-s10c3b later puts its report call and `try`/`catch` around it). The wiring test asserts behaviour (two refs, two different file results through a real temporary repository), not that a function reference was assigned.
- Every temporary git repository in the tests sets `core.autocrlf` to `false` (and `commit.gpgsign` to `false`, and a user name and email) before the first commit; a submodule entry is made without network access with `git update-index --add --cacheinfo 160000,<commit>,<path>`. The test file writes nothing under `tests/` or `tests/fixtures/`.
- Do not decide anything the story leaves open: if a test or a reading is unclear, stop and tell the owner.
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-19. Given in conversation as "Sign off all" to "As engineering lead, do you sign off gac-s10b2b1, gac-s10b2b2, gac-s10c3a, gac-s10c3b, gac-s10c4a and gac-s10c4b to be built?", asked together with whether the owner accepts items E1 to E8 of `reference/gac-s10-group2b-owner-confirmations.md` as recommended (every item is recommended "accept"). The owner's "all" is recorded as yes to both parts; E1 to E8 are therefore accepted as recommended, and any item the owner wants answered differently is to be raised before that story is built.

Sign-off question for the owner: As engineering lead, do you sign off gac-s10c3a to be built?

Items the owner is asked to answer or accept alongside the sign-off (none blocks the build): owner item E8 in `reference/gac-s10-group2b-owner-confirmations.md` (exit codes 1, 3 and 4 on a new script, the reader in `src/enforcement/`, a submodule detected by tree entry; for information, recommendation: accept); that gac-s10c3b is built and merged only after this story; that CI stays advisory (owner decision of 2026-12-18, option b) and the workflow file is not edited.
