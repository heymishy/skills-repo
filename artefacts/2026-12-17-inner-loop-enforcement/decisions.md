# Decisions: inner loop enforcement

---

## 2026-12-17: Require a plan and a review record at branch complete, with a recorded skip as the only way past

**Context:** The inner loop was skipped on two stories and only the owner noticed (learnings D67).
**Decision:** The branch complete gate requires every inner loop artefact, or a skip that a decisions file records. The artefacts are named in one list the gate reads, and the story, instructions and skills refer to "the inner loop artefacts". The list starts with the implementation plan and the review record. Verify completion is left to the existing verify status.
**Wording note:** The owner asked to "word it so it references the inner loop artefacts not a specific thing".
**Rationale:** The owner asked that code always follow both loops unless specifically overridden, and approved writing this story.

---

## 2026-12-17: gate-advance may write only the fields that belong to the gate named

**Context:** Review found that `skills gate-advance` validates the named gate and then writes any field passed, so one call can record a story as signed off and branch complete with neither checked.
**Decision:** Each gate has a set of fields it may write; anything else is refused. A record must be for the story being advanced. Delivered in ils-s1.
**Rationale:** The owner approved it with the added files.

---

## 2026-12-17: What counts as an inner loop artefact and as a skip was tightened after review

**Context:** Independent review showed the gate could be passed with any file that mentioned the story, and a sentence saying a step must not be skipped counted as a skip.
**Decision:** An artefact must be the story's own file, in the folder and with the ending the list names. A skip needs the line `Skip: <story-id> <artefact-id>, approved by <name>`. AC3 and AC4 were reworded to match.
**Rationale:** The owner asked that both loops be followed unless specifically overridden. The wording change to the two criteria has not been separately approved by the owner and is raised with them.
