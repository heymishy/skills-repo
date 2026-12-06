# Decisions: story map "Apply changes" fix

## Applying changes saves the file and does not commit it
**Date:** 2026-12-06
**Context:** The artefact may already be committed to the repository.
**Decision:** This fix saves the working copy only.
**Rationale:** Operator accepted the suggestion to treat committing separately.

## Story blocks are moved as text
**Date:** 2026-12-06
**Context:** The story map reads only some fields of the artefact.
**Decision:** Move or insert whole line blocks; never regenerate the document. The server mirrors the three formats the page parser reads.
**Rationale:** Text the parser ignores must survive. The cost is two places that know the formats.

## An apply with no saved artefact is an error
**Date:** 2026-12-06
**Context:** It previously reported success and discarded the changes.
**Decision:** Return an error and keep the pending changes.
**Rationale:** Acceptance criterion 4.
