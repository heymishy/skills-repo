# Decisions: inner loop enforcement

---

## 2026-12-17: Require a plan and a review record at branch complete, with a recorded skip as the only way past

**Context:** The inner loop was skipped on two stories and only the owner noticed (learnings D67).
**Decision:** The branch complete gate requires every inner loop artefact, or a skip that a decisions file records. The artefacts are named in one list the gate reads, and the story, instructions and skills refer to "the inner loop artefacts". The list starts with the implementation plan and the review record. Verify completion is left to the existing verify status.
**Wording note:** The owner asked to "word it so it references the inner loop artefacts not a specific thing".
**Rationale:** The owner asked that code always follow both loops unless specifically overridden, and approved writing this story.
