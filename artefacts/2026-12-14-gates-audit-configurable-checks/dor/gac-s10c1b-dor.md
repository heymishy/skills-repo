## Definition of Ready: Apply an organisation's raised thresholds on the command line, advisory for its own rules

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c1b.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c1b-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s10c1b-review-5.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-18

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10c1b-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract has no must-not-touch file list (its out-of-scope list names behaviours and stories, not files), so no file a test in the plan needs is excluded; every file the plan reads or edits is listed in the estimated touch points.
**schemaDepends:** []
**Merge first:** gac-s10a2 must be merged first (the fifth parameter of `validate`, the loader and the frozen fixture), and gac-s10a1. gac-s10c1a must be merged first for the one cross-surface equality criterion (AC13) and because its raised-file fixture is created there.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 14 acceptance criteria in Given/When/Then form; complexity 2; scope Unstable |
| H7 | No unresolved HIGH review findings | ✅ | Run 5 PASS, 0 HIGH, 1 MEDIUM (answered in the story); run 6 edits applied from the test plan |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 14 of 14 criteria covered (73 tests); gac-s10a2 must be merged first, gac-s10c1a for AC13; gac-s4 is merged |
| H9 | Architecture constraints | ✅ | Populated; no Category E HIGH finding |
| H-E2E | Browser-dependent ACs | — | None: no criterion is CSS-layout-dependent; no end-to-end tooling or RISK-ACCEPT needed |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | — | No injectable adapter; the command line makes no network call. The loader reads one local file and fails closed on an unreadable or malformed file |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable |
| H-DESIGN | Design colours | — | No screen: command output |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared unstable |
| W3 | MEDIUM review findings | ✅ | Run 5 PASS, 0 HIGH, 1 MEDIUM (answered in the story); every MEDIUM is answered in the story's "Review findings answered" section, none open |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ⚠️ | Open gaps in the plan: test T59 learns that a passing gate reached `advance` by using a feature that does not exist (a real pass would write the real state file); comparing with a direct `advance` call proves the validator passed without writing (a judgement call, accepted); the exit code of `definition-complete` is assumed to be 11 (taken from the gac-s4 test; the builder may read it from `EXIT` in `cli-outer-loop.js`) |
| Other | Sizing and cost | ⚠️ | 14 criteria, 73 tests, complexity 2. About 20 child process spawns and a replay of about 570 entries at two sites in process; short each, expected under a minute in total |
| Other | Judgement call | ⚠️ | The story says the loader `loadWorkingCopyRules(repoRoot)` sits "beside `platform-floors.js`" without naming a file. Decided here: a new module `src/enforcement/working-copy-rules.js`, so `platform-floors.js` stays the only code that reads the platform's own files. If the builder prefers to put it inside `platform-floors.js`, the contract's file list changes and the owner is told |
| Other | Environment risk | ⚠️ | If the platform repository ever commits its own `governance/tenant-rules.json`, the site 3 and 4 replays would judge the checkout's own file; the test asserts the file is absent first with a clear message. On Windows `chmod` cannot make a file unreadable: T33 uses a folder and T34 stubs `fs.readFileSync` |
| Other | Fixture line endings | ⚠️ | Git may normalise a committed CRLF fixture; the CRLF form is built at test time and its bytes asserted |
| Other | Guards | ⚠️ | AC14 (check list) is partly a guard; T65 is the negative control (a blank line added in memory must make the check fail) |
| Other | Stated limit | ⚠️ | The command line is advisory for an organisation's own rules: deleting or reverting the file locally gives the platform values, and nothing outside the web enforces `definition-complete` (item C2). Fail closed on an unreadable or malformed file is deliberate and owner-decided |
| Other | Uncertain items | ⚠️ | Not yet accepted by the owner (items A6 and C2 in the owner confirmations): the unreadable class names `read-failed` and `not-a-file` and the exact message, and the advisory limit |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Apply an organisation's raised thresholds on the command line, advisory for its own rules - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c1b.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c1b-test-plan.md
Merge first: gac-s10a2 must be merged first (the fifth parameter of `validate`, the loader and the frozen fixture), and gac-s10a1. gac-s10c1a must be merged first for the one cross-surface equality criterion (AC13) and because its raised-file fixture is created there.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s10c1b-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s10c1b-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json (the plan and the review record). A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s10c1b <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Keep governance/check-list.json and scripts/check-gate-list.js true
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary; never trust a bare artefacts/ or src/ path from earlier output
- The command line is advisory and says so on every threshold gate: prepend the exact sentence `Advisory: the command line judges your working copy file; the web judges the default branch file.` to the returned `stderr` on pass, on fail, when there is no file and when failing closed. Only `definition-complete` and `dor-signed-off` / `definition-of-ready` read the file; the other five gates must never be refused because of it.
- A malformed or unreadable file fails closed with a non-zero exit code and the state file unchanged. Never substitute platform values (owner decision 2026-12-18).
- Pass `settings` in the fifth parameter of `validate`; never build a settings-only `context`. Tests install their recorder before requiring `cli-gate-advance.js` fresh (it binds `validate` at load).
- Use the same one hash function (`hashRuleText` from gac-s10a1) so the printed hash equals the web's recorded hash for the same content, LF or CRLF.
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes, once the owner signs off
**Signed off by:** Hamish King, as engineering lead, 2026-12-18. Given in conversation as "Yes" to "As engineering lead, do you sign off gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10c1a, gac-s10c1b and gac-s10c2 to be built, confirming every item in the confirmations file as recommended?" The items confirmed are listed in reference/gac-s10-group-owner-confirmations.md and recorded in decisions.md.
