# Spike Output: repository and web text followed as instructions

**Spike:** repo-text-as-instructions
**Parent feature:** 2026-12-06-design-mockup-generation
**Discovery artefact:** `artefacts/2026-12-06-design-mockup-generation/discovery.md`
**Outcome:** PROCEED
**Output date:** 2026-12-06

## Uncertainty addressed

Can the design step use repository files and web research as input without the model following instructions planted in them?

## Recommendation

Do not rely on the model resisting. Generate with read-only tools, label all repository and web text as data and report any instructions found, accept only a single HTML file as output and show it only in the sandbox, and keep the user's approval before anything reaches a story. See `repo-text-as-instructions-outcome.md`.

## Discovery handoff

| Field | Changed? | New value / clarification |
|-------|----------|---------------------------|
| Problem statement | No | |
| MVP scope | Yes | New item: the design step reports instructions it found in its input, and generation is read-only. |
| Assumptions | Yes | "Repository content can be used as input without being followed as instructions": partly tested (one run per handling, both resisted); the recommendation limits harm whatever the model does. |
| Known risks | Yes | The test was small. A repeatable, multi-run injection check is needed before release. |
| Technical constraints | Yes | The design step's tools must be limited to reading. |
