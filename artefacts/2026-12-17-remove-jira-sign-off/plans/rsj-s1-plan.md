# Remove the unused Jira sign-off route — Implementation Plan

**Goal:** Delete the Jira approval adapter, make selecting the `jira-transition` channel refuse with a clear message, drop only the Jira cases from the approval tests, and add one test that keeps the route gone.
**Branch:** `feature/rsj-s1`
**Worktree:** `.worktrees/rsj-s1`
**Test command:** `node tests/check-rsj-s1-jira-sign-off-removed.js` (`npm test` is not run for this story, because tests in it run `git pull` and `git commit`)

## File map

```
Create:
  tests/check-rsj-s1-jira-sign-off-removed.js  — asserts the route is gone and the channel is refused (AC1, AC2)

Delete:
  src/approval-channel/adapters/jira-adapter.js

Modify:
  src/approval-channel/index.js        — jira-transition removed from VALID_CHANNEL_TYPES; selecting it throws a clear error
  tests/check-approval-adapters.js     — Jira cases removed (18 tests become 10; all Teams cases kept)
  tests/check-dor-approval.js          — jira-transition removed from the expected channel list (43 tests stay 43)
  skills/persona-routing/SKILL.md      — only if it names the route as supported (it lists jira-transition as out of scope for Phase 2; wording reviewed in Task 3)
```

## References found (searched src, tests, scripts, .github, contexts, skills, schemas, dashboards, docs)

- Code: `src/approval-channel/adapters/jira-adapter.js`, `src/approval-channel/index.js` (channel enum). No schema file or context file lists `jira-transition`; no workflow or script loads the adapter.
- Tests: `tests/check-approval-adapters.js`, `tests/check-dor-approval.js`.
- Documents only (out of scope, listed in the pull request): `skills/persona-routing/SKILL.md`, `CHANGELOG.md`, `docs/HANDOFF.md`, `dashboards/artefact-content.js` (sample content), archived Phase 2/3 artefacts.

## Task 1: Failing test, then removal (model class: fast/cheap)

- [ ] **Step 1: Write the failing test** `tests/check-rsj-s1-jira-sign-off-removed.js`: adapter file absent; nothing under `src`, `scripts` and `.github/workflows` loads it; `selectAdapter` and `dispatchNotifications` refuse a `jira-transition` hint with a message naming the channel, without falling back; `VALID_CHANNEL_TYPES` no longer lists it; the Teams adapter still loads.
- [ ] **Step 2: Run it, must fail.**
- [ ] **Step 3: Delete the adapter** (`git rm`), and add the refusal in `src/approval-channel/index.js`.
- [ ] **Step 4: Remove only the Jira cases** from the two approval tests.
- [ ] **Step 5: Verify (AC3).** New test passes; `node tests/check-approval-adapters.js` (10 tests, all Teams); `node tests/check-dor-approval.js` (43); every test mentioning approval-channel; `node scripts/check-gate-list.js`, `node scripts/check-pipeline-state-integrity.js`, `node scripts/ci-lint.js`.
- [ ] **Step 6: Commit** `feat: remove the unused Jira sign-off route (rsj-s1)`
