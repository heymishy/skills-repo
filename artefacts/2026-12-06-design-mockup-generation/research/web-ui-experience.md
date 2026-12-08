# The design step experience in the web UI

**Date:** 2026-12-08
**Mock-up:** `artefacts/2026-12-06-design-mockup-generation/reference/mockup-design-step-v3.html`
**Status:** proposal. Nothing here is in a story until the operator decides.

UX means user experience. CX means customer experience: the whole path from being offered the step to seeing the built screen.

## The aim

Other tools turn a prompt into a good-looking screen. This one should turn a feature the team has already reasoned about into a screen they can trust enough to build. The advantage is the discovery, metrics, decisions and code the platform already holds, and the delivery chain after approval.

## What the sources say

How much each source can carry is stated. Page fetching was blocked in this session, so every web source below was read as a search summary, not as the full page.

| Finding | Source | Weight |
|---------|--------|--------|
| AI prototyping tools follow a general goal but are weak at trade-offs, visual hierarchy, grouping, contrast and spacing. Detailed prompts and attached design files help a lot | [NN/g, AI Prototyping in Real Design Contexts](https://www.nngroup.com/articles/ai-prototyping/) | Direct, one evaluation of one redesign |
| People who prototype in parallel produce more varied and better-rated work than those who refine one idea, especially novices | [Dow and others, 2010](https://hci.stanford.edu/publications/2010/parallel-prototyping/ParallelPrototyping2010-final.pdf) | Experiment on advertisement design, so applying it to screens is an extrapolation |
| Pointing at an element and then changing it is offered by [v0](https://v0.app/docs/design-mode), [Figma Make](https://help.figma.com/hc/en-us/articles/31304485164695-Create-and-edit-a-Figma-Make-file) and [Claude Design](https://www.anthropic.com/news/claude-design-anthropic-labs) | Vendor pages | Shows it is now an expected control |
| v0 saves each visual edit as a version that can be compared and reverted | [v0 design mode](https://v0.app/docs/design-mode) | Vendor page |
| Claude Design applies a team's design system and hands off to a coding agent | [Anthropic announcement](https://www.anthropic.com/news/claude-design-anthropic-labs) | Vendor page |

The last two rows matter: pointing, versions, design systems and code handoff are not differentiators on their own. A user may also reasonably ask why not use those tools. The discovery already names that as a reason the feature might not be worth building.

## Eight principles

| # | Principle | In the mock-up | Story today |
|---|-----------|----------------|-------------|
| 1 | Start from what we already know, and show it as a short brief the person can correct. Ask at most one question | Brief screen | dmg-s1, dmg-s10 |
| 2 | Never make waiting blind. Say what is happening, show each option as it lands, and let the person leave and come back | Drawing screen | None |
| 3 | Compare side by side. Options differ in how the screen works, and each states what it gives up | Compare screen | dmg-s1 |
| 4 | Point at the thing and say what to change. Plain words stay available for everything | "Point at a part" | None, and discovery currently excludes clicking on the mock-up |
| 5 | Nothing is lost. Every change is a version; going back is one click | Versions list | dmg-s5 (files, not a visible history) |
| 6 | Be honest on screen. Show what was invented and what needs its own story, updating as changes are made | "Before you approve" | dmg-s2 (list at approval only) |
| 7 | Check before showing. Contrast, control labels and design tokens are checked by code, because those are where generated screens are weak | "checked" label | None |
| 8 | Close the loop. Approval says what happens next, and the built screen comes back for comparison | Approved screen | dmg-s4, Metric 3 |

## Moments that decide whether people love it

1. **The first 30 seconds.** The brief appears quickly and is recognisably their feature. This is the proof that it is not a generic generator.
2. **The wait.** About 4 minutes in both trial runs. This is the biggest experience risk. Progressive options and "you can leave" are what make it acceptable.
3. **The first change.** It must change only what was asked. One surprise redraw and trust is gone.
4. **The approval.** The person should know exactly what they are committing the build to.
5. **The built screen.** Seeing it match is the payoff, and the evidence for Metric 3.

## Proposed measures

These are proposals, not agreed metrics. Time to the first visible option; share of approved runs with no more than 3 change rounds (already in the discovery); share of changes undone straight away, as a sign the edit missed; share of started runs abandoned during the wait.

## What the mock-up does not show

It is a walkthrough with scripted behaviour. Only two changes work, refinement is shown for one option, the "checked" label is not backed by any check, and no credit figure is shown because none has been measured. It has not been tried with a screen reader or by anyone other than the agent that made it.
