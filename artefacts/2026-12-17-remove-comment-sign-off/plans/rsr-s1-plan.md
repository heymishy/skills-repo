# Remove the unused comment sign-off route — Implementation Plan

**Goal:** Delete the comment sign-off workflow and its script, and add one test that keeps them gone.
**Branch:** `feature/rsr-s1`
**Worktree:** `.worktrees/rsr-s1`
**Test command:** `node tests/check-rsr-s1-comment-sign-off-removed.js` (`npm test` is not run for this story, because tests in it run `git pull` and `git commit`)

## File map

```
Create:
  tests/check-rsr-s1-comment-sign-off-removed.js  — asserts the route is gone (AC1, AC2)

Delete:
  .github/workflows/approve-dor-github-issue.yml  — comment-triggered sign-off workflow
  scripts/process-dor-approval.js                 — script that only that workflow runs
```

## Task 1: Remove the comment sign-off route (model class: fast/cheap)

- [ ] **Step 1: Write the failing test** `tests/check-rsr-s1-comment-sign-off-removed.js`: the workflow is absent; no workflow mentions `/approve-dor`; the script is absent; nothing under `scripts`, `src` or `.github/workflows` runs or loads it. A comment that only names the script is allowed (`src/approval-channel/` is out of scope).
- [ ] **Step 2: Run it, must fail.** `node tests/check-rsr-s1-comment-sign-off-removed.js`. Expected: `0 passed, 4 failed`, exit 1.
- [ ] **Step 3: Delete** with `git rm .github/workflows/approve-dor-github-issue.yml scripts/process-dor-approval.js`
- [ ] **Step 4: Run it, must pass.** Expected: `4 passed, 0 failed`, exit 0.
- [ ] **Step 5: Approval tests unchanged (AC3).** `node tests/check-dor-approval.js` (expected `43 passed, 0 failed`) and `node tests/check-approval-adapters.js` (expected `All 18 tests passed.`). Then `node scripts/check-gate-list.js` and `node scripts/ci-lint.js`, both exit 0.
- [ ] **Step 6: Commit** `feat: remove the unused comment sign-off route (rsr-s1)`

## Task 2: Stop sending approvers to the removed command (model class: fast/cheap)

The owner approved two files beyond the contract, only for this wording: `skills/persona-routing/SKILL.md` and `src/approval-channel/index.js`.

- [ ] **Step 1: Add two failing tests** to `tests/check-rsr-s1-comment-sign-off-removed.js`: the notification payload's action text and the persona-routing skill name `/definition-of-ready` and not the removed command. Expected: `4 passed, 2 failed`.
- [ ] **Step 2: Reword** the action text in `src/approval-channel/index.js` and the description, triggers and approval action in the skill.
- [ ] **Step 3: Verify.** New test `6 passed, 0 failed`; the approval tests unchanged; `node scripts/check-gate-list.js` and `node scripts/ci-lint.js` exit 0.
- [ ] **Step 4: Commit** `fix: send approvers to definition of ready, not the removed command (rsr-s1)`
