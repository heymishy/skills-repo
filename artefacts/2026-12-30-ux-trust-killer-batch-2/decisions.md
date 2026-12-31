# Decisions: ux trust-killer batch 2

## Retrospective chain for pull request #1249 (2026-12-31)
**Context:** The pull request was opened without a story, test plan or definition of ready.
**Decision:** Write them after the fact, marked as such, and fix the four review findings under the same story.
**Rationale:** Required by the artefact-first rule; rewriting the work from scratch would add nothing.

## Dialog button colours (2026-12-31)
**Context:** White text on the dark-mode accent and danger colours was below 4.5:1.
**Decision:** The primary button uses the page background colour as its text on the accent fill, as `.sw-btn--accent` does. The destructive button uses the danger-soft fill with danger text and border.
**Rationale:** Matches DESIGN.md's button rules using existing tokens only.
