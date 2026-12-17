# Decisions: remove the unused comment sign-off route

---

## 2026-12-17: Delete the route rather than keep it

**Context:** No use of it was found since 2026-08-01.
**Decision:** Delete the workflow and its script; keep the shared approval module.
**Rationale:** The owner answered "Yes" to "Shall I delete the comment sign-off route?". It can be restored from git history.

---

## 2026-12-17: Two files added to stop instructions pointing at the deleted route

**Context:** Review found that the persona-routing skill and a notification message still told approvers to post the deleted command.
**Decision:** Add `skills/persona-routing/SKILL.md` and `src/approval-channel/index.js` to the contract, for that wording only. This replaces the contract's "no change to `src/approval-channel/`".
**Rationale:** The owner answered "Yes please" to adding the files.
