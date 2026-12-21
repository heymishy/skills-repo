## Definition of Ready: Every gate advance moves the story or feature to the gate's own pipeline stage

**Story reference:** artefacts/2026-12-21-gate-advance-stage-bug/stories/gasb-s1.md
**Test plan reference:** artefacts/2026-12-21-gate-advance-stage-bug/test-plans/gasb-s1-test-plan.md
**Track:** short
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-21 (reworked the same day for the widened scope)

**Contract:** artefacts/2026-12-21-gate-advance-stage-bug/dor/gasb-s1-dor-contract.md, reviewed against the ACs and test plan: every file the tests touch or read is either in the contract or only read (the integrity script, the visualiser stage list, the validators), and none that a test asserts against is excluded.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | |
| H7 | Review findings | ✅ | A review was run anyway: see review/gasb-s1-review-1.md: run 3 (after the widening and the run 2 fixes) passed with no HIGH finding |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | No upstream story |
| H9 | Architecture constraints | ✅ | |
| H-E2E, H-ADAPTER, H-INF, H-MIG, H-DESIGN | Browser, adapter, infrastructure, migration, design | — | Not applicable |
| H-NFR | NFRs | ✅ | In the story |
| H-GOV | Named approver in discovery | — | Short track has no discovery |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W-OWNER | Owner confirmations in reference/owner-confirmations.md | ⚠️ | C1 is answered ("Wide ended for completeness", read as all seven gates, recorded as a reading). C2 (revised), C3 to C6, C7 and C8 are unanswered; the default scope assumes every recommendation. A different answer changes the contract before the build |
| W-BEHAVIOUR | A call with no fields now succeeds at every gate | ⚠️ | It removes the old usage-text exit 8 for a valid no-field call; one existing test (T59 of `check-gac-s10c1b-cli-thresholds.js`) relied on that failure and has one assertion updated in the contract; no script was found that relies on it. Two further consequences: at `dor-signed-off` a no-field call writes the stage with `dorStatus` unset, and a mistyped story id with no fields at a story-level gate creates a record (exit 0, warning on stderr). This is the revised C2 |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Every gate advance moves the story or feature to the gate's own pipeline stage — artefacts/2026-12-21-gate-advance-stage-bug/stories/gasb-s1.md
Test plan: artefacts/2026-12-21-gate-advance-stage-bug/test-plans/gasb-s1-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Run the inner loop in full: read each skill file before its step (branch setup, implementation plan, test-driven development, verify completion, branch complete).

Constraints:
- Change only the files in the contract
- Stage defaults for all seven gates with the pinned table in the story; the three feature-level gates write the feature stage, the other four the story stage
- A stage the caller names (in either spelling, or feature.stage) is never replaced and never repeated
- Insert no line above line 221 of src/enforcement/cli-gate-advance.js (governance/check-list.json cites lines there); put the table and helper after gateAdvance()
- The default is added only after the sequencing check, the allow-list check and the validation have passed
- Do not edit any existing test except the one T59 assertion named in the contract; if another cannot pass unchanged, stop and report it
- Open a draft pull request; do not mark it ready for review; name the story in the description
- Keep the new test file under 30 seconds on its own, tolerant of CRLF checkouts, and never freeze a copy of a file other stories edit
- On any ambiguity, comment on the pull request
- After the merge, write the definition of done (short-track stories still need it), and set the story's stage through the command, naming the stage until this change has merged

Oversight level: Medium
```

## Sign-off

**Oversight level:** Medium (it changes what an enforcement command writes at every gate)
**Sign-off required:** Engineering lead awareness
**Signed off by:** Hamish King, as engineering lead, 2026-12-21. Given in conversation as "1 happy to sign off", in reply to a message that listed "gasb-s1 (your sign-off)" as step 1 of the suggested order and asked whether to record the gasb-s1 sign-off. The sign-off terms had been put in the earlier question "do you sign off gasb-s1 to be built, with C2 as revised and my recommended answers to C3 to C8?" (C2: a call with no fields now succeeds and writes the stage at every gate; C3: no default for dorStatus; C4 and C5: the boolean-as-text and undated-slug messages become separate stories; C6: no CLAUDE.md rewording; C7: no note in the other six gate skills for now; C8: re-running an earlier gate moves the stage back, as naming the stage does today). The reply did not restate those terms, so this is recorded as the sign-off of gasb-s1 on those terms as put to the owner, not on anything wider.

Question for the owner: As engineering lead, do you sign off gasb-s1 to be built?
