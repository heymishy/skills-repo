# Contract Proposal: Remove the unused Jira sign-off route

**What will be built:** delete `src/approval-channel/adapters/jira-adapter.js`; make the channel selection refuse `jira-transition` clearly; remove the Jira cases from the approval tests and add `tests/check-rsj-s1-jira-sign-off-removed.js`.

**What will NOT be built:** no change to the Teams adapter or notification channels; no documents.

**schemaDepends:** []

**Estimated touch points:** Files: src/approval-channel/adapters/jira-adapter.js, src/approval-channel/index.js, tests/check-approval-adapters.js, tests/check-dor-approval.js, tests/check-rsj-s1-jira-sign-off-removed.js, and `skills/persona-routing/SKILL.md` only if it names the route. Services: none. APIs: none.
