## Definition of Ready: Connect the refresh to a real model through a command, tested without any model or key

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8b.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s8b-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s8b-review-2.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-22

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s8b-dor-contract.md, reviewed against the ACs and test plan (B1/D1): no "must not touch" constraint contradicts a file the plan needs.
**schemaDepends:** []
**Merge first:** gac-s8a.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 10 acceptance criteria in Given/When/Then form (fewer than 12); out of scope declared; benefit linkage names the metrics |
| H7 | No unresolved HIGH review findings | ✅ | Run 2 (gac-s8b-review-2.md): PASS, no HIGH, no MEDIUM open. Run 1 found one HIGH (the existing harness cannot refresh every covered check), fixed in the story; the reviewer is the same AI session, not independent |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 16 numbered tests T1 to T16 plus 2 non-functional N1 and N2; `schemaDepends` is empty; upstream stories as under Merge first |
| H9 | Architecture constraints | ✅ | Populated, including product constraints 5 and 12 and ADR-013 where they apply |
| H-E2E | Browser-dependent ACs | — | None: no browser-dependent criterion |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md (secrets management and append-only audit rows name gac-s8) |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner |
| H-ADAPTER | Injectable adapter wiring | ✅ | Yes: `setTransport` (default stub throws `Adapter not wired: evalTransport`) and the use of `setEvalRunner` from gac-s8a. Rule 2: AC6 is the explicit criterion for the production wiring in `scripts/refresh-evaluations.js` (the wiring module). Rule 3: the plan must name the wiring as its own task, separate from the runner task. Rule 4: AC6 and test T9 assert differing, correct results for differing cases and a hand-worked cost, not just that setters were called. Mock shape: T3 checks the stand-in reply shape against the sweep script's own parser. |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable: no schema, no migration (the store is a file) |
| H-DESIGN | Design colours | — | No screen |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ⚠️ | Scope unstable until the owner answers the open questions |
| W3 | MEDIUM review findings | ✅ | All answered in the story |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ⚠️ | The real endpoint's behaviour and the real figures are unproved until gac-s8c; the tests use a stand-in only |
| Other | Open owner questions | ⚠️ | O3: the runnable set. By the placeholder test the first real run covers discovery, definition and implementation plan only; review, test plan, definition of ready and definition of done cannot be run unattended until a later story supplies their inputs. Recommended: accept the narrower first run now, because the real run then costs less and tells you the real per-case cost, and decide the later widening story from its result. |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Connect the refresh to a real model through a command, tested without any model or key - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8b.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s8b-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s8b-plan.md, naming any wiring as its own task), skills/tdd or skills/subagent-execution, skills/implementation-review, skills/verify-completion, skills/branch-complete. A step is skipped only when the owner says so, recorded in decisions.md.
- Never call a real model, never use a real key, never make a network request in a build or a test; never run `scripts/refresh-evaluations.js --run`
- Instruct the builder: the tests must replace https.request, http.request and net.connect with throwers for the whole file; the only key in any test is a made-up string; never run the command with --run; never set ANTHROPIC_API_KEY in your environment; state in the pull request that no real model was called.
- Do not run npm test or scripts/run-all-tests.js in a worktree; run your own tests and every test that reads what you change
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic touches the evidence shown to sceptics, credentials and spend)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off all four as recommended" to "As engineering lead, do you sign off gac-s8a, gac-s8b, gac-s9a and gac-s9b to be built on those recommended answers?" (the recommended answers O1 to O8 as put to the owner: O1 labels are recorded by a command and not a web screen; O2 results in an append-only file in governance/; O3 the first real run covers only the discovery, definition and implementation-plan cases; O4 pass mark 0.7 with 3 trials; O5 haiku assumed for implementation-plan and definition-of-done, which changes the cost estimate; O6 gate headline words Measured, Uncovered and Not measured; O7 geometry-only layout test with only the panel container checked at 320 pixels; O8 the owner's own real run happens after gac-s8b merges). The reviews of these four stories were written by the same AI session that wrote them and are not independent; the owner was told this before answering.

Sign-off question for the owner: As engineering lead, do you sign off gac-s8b to be built?
