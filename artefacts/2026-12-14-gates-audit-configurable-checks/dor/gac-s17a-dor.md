## Definition of Ready: Record each check's result in the repository when the command line passes a stage

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s17a.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s17a-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s17a-review-2.md (run 1 findings are in `gac-s17a-review-1.md`)
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-21

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s17a-dor-contract.md, reviewed against the ACs and test plan, no mismatch found.
**schemaDepends:** []
**Merge first:** nothing outstanding: gac-s4, gac-s10a2 and gac-s10c1b are merged (checked 2026-12-21).

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | OK | 10 acceptance criteria in Given/When/Then form; complexity 2; scope Unstable |
| H7 | No unresolved HIGH review findings | OK | Run 2 PASS, 0 HIGH, 0 MEDIUM; run 1 findings applied to the story |
| H8, H8-ext | Test coverage, schema dependencies | OK | Every criterion is covered by the numbered tests (35 Node tests in one file (T1 to T35)); upstream stories are listed under Merge first |
| H9 | Architecture constraints | OK | Populated (ADR-002, ADR-003 or ADR-013 as relevant, MC-SEC-01, the injectable adapter rule, the touchpoints) |
| H-E2E | Browser-dependent ACs | - | None: the story has no screen, so no criterion is layout dependent (rule B2 of CLAUDE.md). |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | OK | Profile at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md; no named regulatory clause |
| H-GOV | Discovery has a named approver | OK | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Checked | N/A | No injectable adapter is introduced; `recordGateChecks` is a plain function of the enforcement package. |
| H-MIG | Checked | N/A | A new optional field in a JSON file, not a database migration; ADR-003 is met by editing the schema first. |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | WARN | Scope is unstable |
| W3 | MEDIUM review findings | OK | All answered in the story; none open |
| W-OWNER | W-OWNER | WARN | Owner confirmations C1 to C3 in reference/gac-s5-s17-owner-confirmations.md are unanswered; the story assumes the recommendations. C1 (record passes only) and C2 (newest run per gate on the story entry) change criteria if answered the other way. |
| W-SLOW | W-SLOW | WARN | `tests/check-gac-s10c1b-cli-thresholds.js` took 87 to 107 seconds alone before the speed-up of tsu-s1; the builder measures it. The new file must stay well under 30 seconds. |
| W-STATE | W-STATE | WARN | Once built, every `gate-advance` run on this platform's own repository (the orchestrator's) will start writing `gateChecks` into `.github/pipeline-state.json`. That is the intended effect and is bounded (newest run per gate), but the owner should expect larger diffs on story entries. |
| W4 | Verification script reviewed | WARN | Not yet read by the owner |
| W5 | Guards | WARN | Tests that pass before any edit are listed in the test plan; the builder confirms the red set before coding |

## Open owner questions

All are in `artefacts/2026-12-14-gates-audit-configurable-checks/reference/gac-s5-s17-owner-confirmations.md`, each with a recommendation. None blocks the build unless marked there as changing the story.

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Record each check's result in the repository when the command line passes a stage - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s17a.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s17a-test-plan.md
Merge first: nothing outstanding: gac-s4, gac-s10a2 and gac-s10c1b are merged (checked 2026-12-21). Pull master before creating the worktree.

Goal:
Make every test in the test plan pass, writing the failing tests first and confirming the red set before coding. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s17a-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s17a-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json.
- Change only the files in the contract (artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s17a-dor-contract.md). Do not touch anything in its "What will NOT be built" list.
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run the new files and every test in the plan's "must be run" list alone, comparing any failure with current master first.
- Never freeze a copy of a file other stories edit; read live source. Normalise CRLF to LF before matching text. Keep each new test file well under 30 seconds alone.
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary.
- State and artefact bookkeeping is applied on master after the pull request merges (node bin/skills advance), not on the branch.
- Open a draft pull request; do not mark it ready for review; name the story in the description.

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic touches how work is blocked, evidence shown to sceptics and tenant isolation)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off all four as recommended" to "As engineering lead, do you sign off these four to be built on those answers?" (gac-s5a, gac-s5b, gac-s17a and gac-s17b, on the recommended answers C1 to C10 of reference/gac-s5-s17-owner-confirmations.md as put to the owner: C1 record only when the command line passes a gate; C2 one gateChecks object per gate on the story entry, newest run only; C3 the command-line actor is the operating system user name; C4 the evidence table for state-file work as written, the owner having been asked to check that complete counts for discovery and draft for branch complete; C5 no cache of the state file yet, to be timed on staging first; C6 the gac-s17b layout criterion as a recorded risk plus a manual script; C7 the gac-s5a and gac-s5b layout criteria as automated specs plus the owner's manual 768 pixel review; C8 any signed-in person of the organisation, viewers included, may open a status page; C9 the wording Passed, checks not recorded stays; C10 the page lives at /gates/work/<id>). The reviews of these four stories were written by the same AI session that wrote them and are not independent; the owner was told this before answering. The owner did not separately answer the request to check the C4 table cell by cell, so that check remains an open item for the owner.

Sign-off question for the owner: As engineering lead, do you sign off gac-s17a to be built?
