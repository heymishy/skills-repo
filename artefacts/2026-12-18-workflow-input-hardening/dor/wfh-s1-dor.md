## Definition of Ready: Workflow scripts take pull request and push values from environment variables

**Story reference:** artefacts/2026-12-18-workflow-input-hardening/stories/wfh-s1.md
**Test plan reference:** artefacts/2026-12-18-workflow-input-hardening/test-plans/wfh-s1-test-plan.md
**Track:** short
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-18

## Contract

**What will be built:** the commit message in `trace-commit.yml` and the head branch name in `assurance-gate.yml` are passed to their scripts through environment variables; in `assurance-gate.yml` the feature slug override and the resolved feature slug (run line and github-script text) also reach their scripts through environment variables; an end-of-options marker (`--`) goes before the branch-name argument to the `node -e` program; a new test extracts and runs the scripts with ordinary and awkward values and fails if a workflow pastes a free-text value (event values, step and needs outputs, github-script text, bracket-style expressions, and the other kinds listed in AC8) into script text, with an explicit allow-list for ids and shas.
**What will NOT be built:** no other workflow change; no permissions change; no branch protection or repository settings change; the `ref:` checkout inputs and the `slug_source` output are left as they are.
**How each AC will be verified:** as the test plan's table.
**schemaDepends:** []
**Estimated touch points:** Files: .github/workflows/trace-commit.yml, .github/workflows/assurance-gate.yml, tests/check-wfh-s1-workflow-input-hardening.js, and only if one needs an edit to keep passing: tests/check-assurance-gate.js, tests/check-bkn-s1-bookkeeping-push-noise.js, tests/check-caa2-adapter.js, tests/check-caa3-config.js, tests/check-gpa-sc04-test-output-format.js, tests/check-gpa-sc07-inline-js-extraction.js, tests/check-trw1-trace-writer.js. Services: none. APIs: none.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | |
| H7 | Review findings | ✅ | Short track: no review |
| H8, H8-ext, H9 | Coverage, dependencies, architecture constraints | ✅ | No upstream story |
| H-NFR | NFRs | ✅ | In the story |
| H-E2E, H-ADAPTER, H-INF, H-MIG, H-DESIGN, H-GOV | Browser, adapter, infrastructure, migration, design, approver | — | Not applicable |

## Warnings

| # | Check | Status | Notes |
|---|-------|--------|-------|
| W4 | Verification script reviewed | ⚠️ | Not yet reviewed by the owner |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Workflow scripts take pull request and push values from environment variables - artefacts/2026-12-18-workflow-input-hardening/stories/wfh-s1.md
Test plan: artefacts/2026-12-18-workflow-input-hardening/test-plans/wfh-s1-test-plan.md

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder), skills/tdd, skills/implementation-review, skills/verify-completion, skills/branch-complete. A step is skipped only when the owner says so, recorded in decisions.md.
- Change only the files in the contract
- Open a draft pull request; do not mark it ready for review
- In every file and in the pull request, call this "workflow input hardening" and describe it only as passing event values to scripts through environment variables, with a test that keeps it that way

Oversight level: Medium
```

## Sign-off

**Oversight level:** Medium
**Sign-off required:** Engineering lead awareness
**Signed off by:** Hamish King, as engineering lead, 2026-12-18, for the widened scope (derived values, end-of-options marker, wider scan). Given in conversation as "Yes" to "As engineering lead, do you sign off the widened wfh-s1 (workflow input hardening) to be built?" An earlier sign-off the same day covered the narrower scope.
