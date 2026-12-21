# AC Verification Script: Judge an added check with one of four fixed check types

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18b.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18b-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story adds the part of the platform that judges a check an organisation has added. It knows four kinds of check: a heading is present, some text is present, some text is absent, a field is filled in. It compares only plain text, never a pattern, and never runs anything from the organisation's file. It also reserves the name prefix `org-check:` so an organisation's check can never take the place of a platform check. It shows nothing on a page.

**Before you start:** a copy of the repository with the story built and Node installed; commands run from the repository root; run only the files named here.

---

## Scenarios

### Scenario 1: The four kinds of check pass and fail correctly

**Covers:** AC2, AC3, AC4, AC5
**Steps:** Run `node tests/check-gac-s18b-added-checks.js`. Find T8 to T35.
**Expected outcome:** All PASS. For example a heading `# Security` satisfies "heading Security" but the word in body text does not; the text `a.*b` is looked for as those four characters, not as a pattern; a field line `**Service owner:** TBD` counts as not filled in, and `**Service owner:** Dana` as filled in.

### Scenario 2: Results have the right shape and nothing is changed

**Covers:** AC1, AC6, AC8
**Steps:** Find T1 to T7, T36 to T40, T46 and T47.
**Expected outcome:** All PASS. Each result is named `org-check:<name>` with pass, fail or not-run, the check's own mode and, on a failure, the organisation's message or a fixed sentence. The inputs are never changed, and the function has no way to receive or lower a platform result.

### Scenario 3: Oversized and wrong inputs

**Covers:** AC7
**Steps:** Find T41 to T45.
**Expected outcome:** All PASS. An artefact over 1 MB is "not judged" (not-run), never a failure and never a pass; something that is not text is refused as a fault of the caller.

### Scenario 4: The prefix cannot collide with a platform check

**Covers:** AC9, AC10
**Steps:** Find T48 to T58. Then run `node scripts/check-gate-list.js`.
**Expected outcome:** All PASS and the script ends without an error. A name with a colon (for example `gate:discovery`) or a capital cannot be turned into an identifier. No entry of `governance/check-list.json` starts with `org-check:`, and a list that held one is refused.

### Scenario 5: No code, no patterns, quick

**Covers:** AC11
**Steps:** Find T59 to T62.
**Expected outcome:** All PASS: the module loads no other module, builds no pattern from text and judges ten checks over a 1 MB artefact in under 100 milliseconds.

---

## Sign-off

[ ] All scenarios pass  [ ] Scenarios with failures noted: ______
