## Epic: The design step handles dense screens, stated intent, found defects and real widths

**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`
**Slicing strategy:** Walking skeleton. These are the follow-ups the discovery names as coming after the first slice (items 12, 14, 15 and 16). Each refines the working run from epics 1 to 3, and none blocks it.
**Architecture guardrails:** `.github/architecture-guardrails.md` was available and was checked. ADR-027, ADR-028 and the design-system rule apply to dmg-s13; the others change the skill instructions only.

## Goal

The step asks the person to confirm the intent only when there is something to ask, always considers a "summary first, detail on opening" option for dense screens, lists defects found in the existing screen as separate work instead of folding them into the design, and shows the preview at the width the screen really has.

## Out of Scope

- Fixing the defects found. They are listed and tracked as separate work.
- The first slice (epics 1 to 3). These stories are sequenced after it.
- The story map redesign, which is its own later story starting from the "Summary with pills" view.

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Meta Metric 1: options differ in substance | One screen tried | 5 of 5 screens | Always considering a "summary first" option, and confirming intent, widen what the options differ on |
| Metric 1 (primary): screens judged as good as or better than the comparison product | "Looks worse" overall | At least 4 of 5 "same" or "better" | Dense screens such as the story map are the ones that look worst next to the fork |

## Stories in This Epic

- [ ] dmg-s10: Let the person confirm the intent before any option is drawn
- [ ] dmg-s11: Always consider a "summary first, detail on opening" option for dense screens
- [ ] dmg-s12: List defects found in the existing screen as separate work
- [ ] dmg-s13: Show the preview at the width the screen really has

## Human Oversight Level

**Oversight:** Low
**Rationale:** dmg-s10 to dmg-s12 change skill instruction text under tests; dmg-s13 changes the preview pane and is reviewed at the pull request as usual.

## Complexity Rating

**Rating:** 1

## Scope Stability

**Stability:** Stable
