# Story map: intent and data audit

Date: 2026-12-06. Follows `spike.md`, which was deliberately limited to code, design system and public research.

## Intent (from `artefacts/2026-06-28-definition-canvas/`)

The approved discovery says the map should be a working surface, not a passive display: the operator resequences and adds stories on it, sees which stories were theirs and which the model's, and sees future phases. The evidence for resequencing is one session that took four chat re-instructions. Option A in `spike.md` removes reordering and adding, so it contradicts this approved intent and would need an explicit decision.

## Delivery gap

Story dic.5 (the fifth story of that feature) requires each canvas change to be applied to the artefact and written to disk. `realApplyCanvasEdits` in `src/web-ui/routes/skills.js` writes the existing content back unchanged. The definition-of-done record `dod/dic.5-dod.md`, a retroactive pass dated 2026-08-17, records all acceptance criteria as satisfied with no deviation, on the evidence of 75 passing automated tests. Confirmed by reading code and artefacts; not reproduced in the running app. The re-instruction metric (MM1, meta-metric 1) cannot have been met through the panel if changes are not applied.

## Data shape in this repository

Counted from `artefacts/*/stories/` and `artefacts/*/epics/`, excluding folders whose names look like test fixtures. This is one repository, many of whose features are single-story fixes.

| Measure | Median | 90th percentile | Largest | Count |
|---|---|---|---|---|
| Stories per feature | 1 | 5 | 22 | 341 features |
| Epics per feature that has epic files | 1 | 4 | 9 | 65 features |
| Story title length in characters, where a top-level heading was found | 73 | 124 | 180 | 162 stories |

Of 744 stories, 45 are complexity 3 and 44 are marked unstable; neither field was found in 32.

## What this changes

- Titles of this length need full-width lines; narrow cards will wrap heavily.
- Flags are rare (about 6% each), so a view built only around them (option C) would hide most stories; a filter fits better.
- Designs should handle one or two stories as well as about twenty.
