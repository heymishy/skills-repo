# Story cac-s1: "Apply changes" on the story map saves the changes

**Track:** Short-track (defect against story dic.5 of `artefacts/2026-06-28-definition-canvas/`)
**Complexity:** 2
**Scope stability:** Stable

As an operator running a definition session,
I want the reorders and added stories I make on the story map to be saved into the definition artefact when I click "Apply changes",
So that my edits are not silently lost.

## Defect

`realApplyCanvasEdits` (`src/web-ui/routes/skills.js`) ignores the submitted changes, writes the existing content back and returns success. The browser then clears the pending list and redraws the old content, while an audit entry is recorded for each change. Story dic.5 required the changes to be applied, and its definition-of-done record says all acceptance criteria (AC) were met. Found by reading code and confirmed by a failing test; not yet reproduced in the running app.

## Acceptance criteria

- **AC1:** Given a pending reorder within one epic, when I apply, then the saved artefact has the story at its new position with its full text, for each of the three artefact formats the story map can read.
- **AC2:** Given a pending added story, when I apply, then the saved artefact contains it after that epic's existing stories and the story map shows it after reload.
- **AC3:** Given a successful apply, then the response and the session hold exactly what is on disk.
- **AC4:** Given any change that cannot be applied (unknown story or epic, unreadable format, or no saved artefact), when I apply, then nothing is written, no audit entry is recorded, an error is shown and my pending changes are kept.
- **AC5:** Given the story map has been redrawn since the page loaded (including when no artefact existed at load), when I click "Apply changes", then the request is sent.

## Out of scope

- Redrawing silently discarding pending edits, keyboard opening of story cards, accidental moves on touch devices, unstyled elements, and phases not appearing. These were noticed while reading the code; the unverified ones need confirming first.
- Any redesign of the story map.
- Cross-epic moves.

## Benefit linkage

MM1 (meta-metric 1: fewer chat re-instruction turns per definition session) from `artefacts/2026-06-28-definition-canvas/benefit-metric.md`. It cannot be met while changes are not saved.

## Architecture constraints

Disk is the canonical record (write, read back, use the read content). Existing path traversal guard and `req.session.accessToken` unchanged. No new module.

## Non-functional requirements

Added story titles are untrusted input: strip line breaks so a title cannot create headings or other structure.

## Open question

If the artefact has already been committed to the repository, this story saves the working copy only. Whether an applied change should also be committed needs your decision.
