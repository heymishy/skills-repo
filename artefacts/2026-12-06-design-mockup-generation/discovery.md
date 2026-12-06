# Discovery: Mock-up generation in the design step

**Status:** Clarified
**Created:** 2026-12-06
**Approved by:** Hamish King (Platform Owner), 2026-12-06
**Author:** Claude Code (agent), confirmed section by section with Hamish King

---

## Problem Statement

People building a user-facing feature with the platform have no way to see what it will look like before it is built. Design is described in text or skipped, so screens are judged only after the code exists. The result is inconsistent, weak user interface (UI), including the platform's own.

## Who It Affects

- **Solo engineer without a designer:** needs a good starting point for a screen and a way to say "yes, build that".
- **Small product team:** needs to agree on a screen before stories are written.

## Why Now

The platform's web UI compares poorly with the enterprise fork, which looks slicker and flows better. The rule against generating mock-ups was lifted on 2026-12-06 (`product/constraints.md` item 10).

## MVP Scope

MVP = minimum viable product.

1. In the `/design` step, the user describes a screen or picks an existing one from their connected repository.
1a. The design step is part of the outer loop: it starts from the feature's discovery, benefit metrics and decisions, and from earlier artefacts about the same screen. Options are judged against that intent, any option that drops or contradicts an approved intent or decision says so, and sample data reflects the real shape of the user's own artefacts.
2. The platform reads that screen's code and styles to learn what it does and contains. An existing screen is treated as a record of content and behaviour, not as the look to copy.
3. A design spike runs before any design is proposed: it researches good user experience (UX) practice for this kind of screen, names the problems with the current one, and records its sources. It runs as a bounded side task (for example a subagent) that ends and reports back.
4. The platform proposes two or three genuinely different options, using the user's design system if they have one. Each says what it is best for, what it gives up and which practice it rests on, and the platform recommends one.
5. A preview sits beside the chat. The user picks an option and asks for changes in plain words.
6. The chosen option shows the main state plus empty, error and mobile states.
7. Anything not found in the code is listed before approval, and new behaviour is flagged as needing its own story.
8. If the code or description is not enough, the platform says so and does not draw a guess.
9. The user approves, and the approved version is saved with the feature's artefacts, along with the research and the options not chosen.
10. Stories refer to it, and the coding agent receives it.
11. The same method is the default however the pipeline is followed: through the skill instructions (an agent reading the `/design` `SKILL.md`) or through the command-line interface (CLI, `bin/skills`). The method lives in the skill instructions, not in any one tool, so both routes behave the same. Where there is no preview pane, the preview is one standalone HTML file with no outside dependencies, saved under the feature's `reference/` folder, with its full path printed in chat. It includes a half-width view as well as full and phone width. Revisions save a new copy of the chosen option, and the user refreshes. See `reference/claude-code-session-transcript.html` for the worked example.
12. The user can confirm the intent the options will be judged against before any option is drawn. The step asks only when there is something to ask; what it read stays available but collapsed.
13. A chosen option is carried forward exactly as shown. Later changes edit it and never redraw it from scratch. Every option has a stable name and picture the user can refer back to.
14. Dense screens always get a "summary first, detail on opening" option among those considered, and a large feature is collapsed by default.
15. Defects found in the existing screen while reading its code are listed and tracked as separate work, not folded into the design.
19. Safe by construction, from the two spikes. The preview frame is sandboxed with scripts allowed and no same-origin access, under a content security policy with no network sources, and mock-ups carry their own fonts and images. The generating step is read-only and returns text that the platform saves. Repository and web text are passed as labelled data, and any instructions found in them are reported to the user. A repeatable injection check runs before release. Details and conditions: `spikes/safe-display-outcome.md` and `spikes/repo-text-as-instructions-outcome.md`.
18. How the step is reached: the pipeline offers it when a feature adds or changes a screen, and the user can also start it themselves at any point before stories. The offer must not depend on this repository's folder layout (`src/web-ui/`). It is decided from what the user's own project says about its user interface: the feature's discovery and stories, an optional list of user-interface paths or conventions in the project's `.github/context.yml`, and, where the project already has one, the design-system flag (`hasDesignSystemTrack`). If none of these is available, the step asks "does this feature add or change a screen?" and takes the answer. Skipping is always allowed.
17. Two run depths, chosen by the user at the start. The full run does the design spike and proposes the options. The light run skips the spike and proposes the options from the intent, the screen and the user's design system, and says that no research was done. Revisions after a choice edit the chosen option and never re-run the research. The step shows which depth was used, and the saved approval records it.
16. The preview is shown at the width the screen really has (for example a half-width pane), as well as full width and phone width.
20. Each run records its depth, the time taken, the number of change rounds and the cost, in the feature's artefacts, so that the time-to-approval and cost metrics can be measured. Added to MVP scope at definition on 2026-12-07 (story dmg-s8), by the operator's decision.

### First slice and follow-ups

This is the operator's intended order, not a final cut; `/definition` makes the final slicing.

- **First slice:** items 1 to 11, plus 17 (two run depths) 18 (how the step is reached) and 19 (safe by construction). Items 7 and 8 stay in the first slice because they stop the tool drawing guesses.
- **Follow-ups:** item 12 (confirming intent before options are drawn), item 14 ("summary first" always considered), item 15 (defect tracking) and item 16 (real-width preview).
- **Item 13** (carry a chosen option forward exactly) is part of the first slice in practice, because revising a chosen option is how the user changes it.

## Out of Scope

- **Figma links and image uploads:** optional inputs, added after generation proves useful.
- **Editing by dragging or clicking on the mock-up:** changes are requested in plain words.
- **Automatic comparison of the built screen with the mock-up:** a person compares them for now.
- **Multi-screen clickable flows:** one screen first.
- **Redesigning the story map itself:** the story map and customer journeys screens were trial runs of the method. A story map redesign (starting from the "Summary with pills" view, with the epic column layout change for the owner to decide) is a separate story.

## Assumptions and Risks

- [ASSUMPTION] Reading code and styles alone captures what a screen does and contains, including for pages assembled from strings — partly tested, requires /clarify before scope is locked. Trialled on two of our own screens (story map, customer journeys): code alone was not enough, because the first run missed the feature's intent and sample data; once the feature's approved artefacts and real data were added, the options were distinct and judged against that intent. Not yet tried on a new screen from an idea alone. If that fails, screenshot input moves into the first version.
- [ASSUMPTION] The web UI can show generated HTML safely, isolated from the signed-in session — confirmed in Chromium with conditions by the safe-display spike (`spikes/safe-display-outcome.md`, 2026-12-06): a sandboxed frame with scripts allowed but no same-origin access, plus a content security policy with no network sources. Firefox and Safari were not tested.
- [ASSUMPTION] Generating and revising a mock-up including a research spike and two or three options, costs an acceptable number of model credits per feature — unconfirmed, requires /clarify before scope is locked. Each of the two trial runs took about 4 minutes and about 200,000 tokens, and that was with research and options but before revisions. Clarified 2026-12-06: the full run on the first pass is accepted, revisions are cheap because they do not re-run the research, and a lighter run without the spike is available as a choice. What remains unconfirmed is whether the full first pass is affordable per feature in credits.
- [ASSUMPTION] Repository content can be used as input without its text being followed as instructions to the model — partly tested by the injection spike (`spikes/repo-text-as-instructions-outcome.md`, 2026-12-06): a small model followed no planted instruction in a story file or a saved web page, but each handling was run once, so the rate is unknown. The design relies on limiting what a successful injection could do, not on the model resisting.
- **Risk:** a plausible-looking but generic mock-up could be approved and lock in mediocre design.
- **Risk:** the options differ only cosmetically, or the research is generic advice that does not change them. The story map trial gave three real alternatives, but that is one screen. Early check: run the method on a new screen from an idea alone, and ask someone other than the generator whether they can tell the options apart and say what each gives up.
- **Risk:** research reads web pages, which are untrusted input to the model.
- **Risk:** single screens may not close a gap that is partly about how screens flow together.
- **What would make this not worth building:** users find the mock-ups too unlike their product to act on, or doing the same in a separate coding tool is clearly easier.

## Directional Success Indicators

| Indicator | Baseline | Target | Measured via |
|---|---|---|---|
| UI features with a mock-up approved before stories are written | 0 (not possible today) | At least half of new UI features | Approval records in feature artefacts |
| Time from describing a screen to approving a mock-up | [UNKNOWN BASELINE] | Under 15 minutes (set before the research and options steps were added; to be revisited), no more than 3 rounds of changes | Session timestamps |
| Built screen judged to match the approved mock-up | [UNKNOWN BASELINE] | 4 of 5 screens | Side-by-side review at story completion |
| Operator verdict on our own redesigned screens against the enterprise fork | "Looks worse" | "As good or better" | Operator side-by-side judgement |

The targets are agent proposals accepted by the operator, not derived from evidence. No primary indicator has been chosen; `/benefit-metric` needs to pick one.

## Constraints

- A generated mock-up is a proposal and a person approves it before it guides any build (`product/constraints.md` item 10).
- Design-system compliance is structural and Web Content Accessibility Guidelines (WCAG) 2.1 AA is a hard floor (item 9).
- Design artefacts are referenced, not embedded in skill instruction files (item 8).
- No persistent agent runtime (item 11).
- Skills ask one question at a time (item 7).
- Importing or linking a design is optional, never required.

## Contributors

- Hamish King — Platform Owner

## Reviewers

- Pending

## Approved By

Hamish King — Platform Owner, 2026-12-06

## Related

`artefacts/2026-12-06-ux-cx-research-spike/` (research, screenshots and decisions behind this discovery).

---

## Clarification log

2026-12-06 Clarified via /clarify:
- Q: What is an acceptable credit cost for one feature's mock-up?  A: The full run on the first pass, with cheap revisions that do not re-run the research, plus a lighter run without the spike as a choice (item 17).
- Q: How does someone arrive at the mock-up step, and what state are they in?  A: The pipeline offers it when a feature adds or changes a screen, and the user can start it themselves. The offer must not depend on this repository's `src/web-ui/` layout, because other projects differ (item 18).
- Not asked, routed to /spike: whether the web UI can show generated HTML isolated from the signed-in session, and whether repository content can be used as input without being followed as instructions. Both spikes closed PROCEED on 2026-12-06 (see `spikes/`); the discovery assumptions and item 19 were updated from them.
- Left for /benefit-metric: choosing a primary success indicator.

---

## /clarify recommendation

This discovery contains 4 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- Reading code and styles alone captures what a screen does and contains, including for pages assembled from strings.
- The web UI can show generated HTML safely, isolated from the signed-in session.
- Generating and revising a mock-up costs an acceptable number of model credits per feature.
- Repository content can be used as input without its text being followed as instructions to the model.
