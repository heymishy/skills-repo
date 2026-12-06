## Epic: A person using the web UI sees the mock-up beside the chat, safely

**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`
**Slicing strategy:** Walking skeleton. Epic 1 proves the method with a standalone file; this epic adds the second route, the sandboxed preview beside the chat, on top of the same saved artefacts.
**Architecture guardrails:** `.github/architecture-guardrails.md` was available and was checked. ADR-027 (the preview is a live feature, so it is application code under `src/web-ui/`), ADR-028 (one canonical builder), ADR-025 (account scoping), and the design-system rule (`hasDesignSystemTrack`, WCAG 2.1 AA) apply.

## Goal

A person using the web UI sees the chosen option in a preview beside the chat, picks between options, and asks for changes in plain words, with the generated page unable to read the signed-in session, call the app, navigate the parent page or send data out. A repeatable browser test proves that on every release.

## Out of Scope

- Preview at the screen's real width such as a half-width pane (dmg-s13 in epic 4). This epic offers full, half and phone widths as the standalone file does.
- Editing by dragging or clicking on the mock-up.
- Firefox and Safari. The safe-display spike confirmed the recipe in Chromium only; this epic records that condition rather than claiming wider support.
- Redesigning any existing screen. The pane is a new screen and follows the design system.

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Tier 3: the safe-display controls hold | The spike's hostile mock-up was blocked on every row in Chromium | Met on every release (binary) | The pane is built to the spike's recipe and the hostile mock-up runs against it automatically |
| Metric 1 (primary): screens judged as good as or better than the comparison product | "Looks worse" overall | At least 4 of 5 "same" or "better" | Web UI users get the preview without leaving the product |

## Stories in This Epic

- [ ] dmg-s9: Show the chosen option in a sandboxed preview beside the chat, and test it against a hostile mock-up

## Human Oversight Level

**Oversight:** High
**Rationale:** this is the one place generated HTML runs in a signed-in browser. A person implements or closely reviews it, and the platform owner signs off at Definition of Ready because it carries a Tier 3 metric.

## Complexity Rating

**Rating:** 2

## Scope Stability

**Stability:** Stable
