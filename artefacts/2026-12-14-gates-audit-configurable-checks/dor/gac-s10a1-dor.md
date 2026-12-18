## Definition of Ready: Read an organisation's rule file text against the platform floors with one pure function

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a1.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10a1-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s10a1-review-5.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-18

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10a1-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract has no must-not-touch file list (its out-of-scope list names behaviours and stories, not files), so no file a test in the plan needs is excluded; every file the plan reads or edits is listed in the estimated touch points.
**schemaDepends:** []
**Merge first:** None of this group. gac-s4 (the recorded per-check results and the modes file this reads) is already merged (pull request 1203).

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 16 acceptance criteria in Given/When/Then form; complexity 3; scope Stable |
| H7 | No unresolved HIGH review findings | ✅ | Run 5 PASS, 0 HIGH, 1 MEDIUM (5-M1, answered in the story); run 6 edits applied from the test plan |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 16 of 16 acceptance criteria covered (about 66 tests); gac-s4 is merged; this story is first in the group |
| H9 | Architecture constraints | ✅ | Populated; no Category E HIGH finding |
| H-E2E | Browser-dependent ACs | — | None: no criterion is CSS-layout-dependent; no end-to-end tooling or RISK-ACCEPT needed |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | — | No adapter: a pure function, no file, network or clock access (AC15 proves it) |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable |
| H-DESIGN | Design colours | — | No screen |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared stable |
| W3 | MEDIUM review findings | ✅ | Run 5 PASS, 0 HIGH, 1 MEDIUM (5-M1, answered in the story); every MEDIUM is answered in the story's "Review findings answered" section, none open |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ⚠️ | Open gaps in the plan, none blocks: the order of `notRecognised` is not stated (the test sorts, so any order passes); which fault wins when a file has several faults is not stated (every test uses one fault; the builder chooses); `1.0` for `schemaVersion`, `1e999` and a negative threshold are not asserted by any criterion (expected: `1.0` reads as the number 1, `1e999` and a negative are rejected as not a whole number or below the floor). Decided here: as expected, not asserted |
| Other | Sizing | ⚠️ | 16 criteria, about 66 tests, complexity 3. The risk is the small hand-written tokenizer that finds duplicate and forbidden keys at any depth. One pull request; the builder may commit in steps (hash and size first, tokenizer, then combination rule) |
| Other | Timing | ⚠️ | T63 (a 10240-byte file in under 50 milliseconds, median of 20 runs) can be slow on a loaded runner. Re-run before treating as a defect; do not loosen the number without the owner |
| Other | Guards | ⚠️ | None: every test fails today because `src/enforcement/tenant-rules.js` does not exist, so no test passes before code |
| Other | Uncertain items | ⚠️ | The owner has not yet confirmed the author's choices listed in `reference/gac-s10-group-owner-confirmations.md` items A3, A16, B1 to B3 (note cut to 100 code points, byte and code point limits, note control characters, `4.0` and `1e1`, non-object sections); the tests assert them as written |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Read an organisation's rule file text against the platform floors with one pure function - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a1.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10a1-test-plan.md
Merge first: None of this group. gac-s4 (the recorded per-check results and the modes file this reads) is already merged (pull request 1203).

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s10a1-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s10a1-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json (the plan and the review record). A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s10a1 <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Keep governance/check-list.json and scripts/check-gate-list.js true
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary; never trust a bare artefacts/ or src/ path from earlier output
- The module must not require `fs`, `http`, `https` or `net` and must not use `Date` (AC15 scans for this). Only `crypto` is required.
- Compute expected hashes independently in the tests with `crypto`; use `hashRuleText` only in the one AC11 assertion that compares it with the result's `hash`.
- Write the AC13 fixture with exactly the content the test plan gives, followed by one line feed.
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes, once the owner signs off
**Signed off by:** Hamish King, as engineering lead, 2026-12-18. Given in conversation as "Yes" to "As engineering lead, do you sign off gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10c1a, gac-s10c1b and gac-s10c2 to be built, confirming every item in the confirmations file as recommended?" The items confirmed are listed in reference/gac-s10-group-owner-confirmations.md and recorded in decisions.md.
