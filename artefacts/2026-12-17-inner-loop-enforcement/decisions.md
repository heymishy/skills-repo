# Decisions: inner loop enforcement

---

## 2026-12-17: Require a plan and a review record at branch complete, with a recorded skip as the only way past

**Context:** The inner loop was skipped on two stories and only the owner noticed (learnings D67).
**Decision:** The branch complete gate requires both records or a skip that a decisions file records. Verify completion is left to the existing verify status.
**Rationale:** The owner asked that code always follow both loops unless specifically overridden, and approved writing this story.
