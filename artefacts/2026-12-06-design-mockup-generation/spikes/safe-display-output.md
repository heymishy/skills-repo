# Spike Output: safe display of generated mock-up HTML

**Spike:** safe-display
**Parent feature:** 2026-12-06-design-mockup-generation
**Discovery artefact:** `artefacts/2026-12-06-design-mockup-generation/discovery.md`
**Outcome:** PROCEED
**Output date:** 2026-12-06

## Uncertainty addressed

Can the web UI show a generated mock-up (HTML we did not write) without it reaching the signed-in session?

## Recommendation

Show mock-ups in a frame with `sandbox="allow-scripts"` (never `allow-same-origin`) and a content security policy that allows no network sources, preferably served from its own route with the policy as a header. See `safe-display-outcome.md` for the evidence and the five conditions.

## Discovery handoff

| Field | Changed? | New value / clarification |
|-------|----------|---------------------------|
| Problem statement | No | |
| MVP scope | Yes | Item 5 (preview) and item 9 (save) gain the five sandbox conditions as acceptance criteria. Generated mock-ups must be self-contained, with no outside fonts or images. |
| Assumptions | Yes | "The web UI can show generated HTML safely" is confirmed for Chromium, with conditions. |
| Known risks | Yes | New: a mock-up that imitates the real sign-in page; the rest of the web UI has no content security policy or frame headers (separate hardening). |
| Technical constraints | Yes | Mock-ups must carry fonts and images inline. |
