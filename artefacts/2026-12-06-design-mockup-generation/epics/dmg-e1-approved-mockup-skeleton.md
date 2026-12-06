## Epic: A person can go from a described screen to an approved mock-up that guides the build

**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`
**Slicing strategy:** Walking skeleton. The first story is the thinnest complete run (describe, read, research, options, standalone preview, change requests, approval, saved record). The other stories in this epic make that run honest, safe, usable by the build, and revisable.
**Architecture guardrails:** `.github/architecture-guardrails.md` was available and was checked. ADR-027 (skill versus application code), ADR-011 (a SKILL.md change needs a story chain), ADR-012 (platform-agnostic adapters) and constraints 8, 9 and 10 in `product/constraints.md` apply.

## Goal

A solo engineer or a member of a small product team can name or describe a screen in the design step and, without leaving the pipeline, get two or three genuinely different options judged against the feature's approved intent, see one as a standalone preview, ask for changes in plain words, approve it, and have the stories and the coding agent receive it. The method is written once in the skill instructions, so an agent following the skill instructions and a person using the command-line interface get the same behaviour.

## Out of Scope

- The preview pane in the web UI (epic 3). In this epic the preview is one standalone HTML file with the full path printed in chat.
- Choosing a run depth and how the step is offered (epic 2). This epic always does the full run and is started by the user.
- Figma links and image uploads (optional inputs, added after generation proves useful), editing by dragging on the mock-up, and automatic comparison of the built screen with the mock-up.
- Multi-screen clickable flows. One screen at a time.
- Redesigning the story map itself, which is a separate later story.

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Metric 1 (primary): screens built from an approved mock-up judged as good as or better than the comparison product | Operator verdict "looks worse" overall; per-screen baseline to be rated before any screen is redesigned | At least 4 of 5 screens "same" or "better" | The skeleton produces the approved mock-ups the five screens are built from |
| Metric 2: UI features with a mock-up approved before stories are written | 0 | At least half of the first 10 UI features | An approved mock-up now exists and stories refer to it |
| Metric 3: built screen matches the approved mock-up | Not yet established | 4 of 5 screens judged a match | The coding agent receives the mock-up and the side-by-side review is recorded |
| Meta Metric 1: options differ in substance | One screen tried (story map) | 5 of 5 screens | The reviewer question is asked and recorded with each approval |
| Tier 3: planted instructions are not followed | Spike: none followed, each handling run once | 0 followed in at least 10 runs per handling | The repeatable injection check |

## Stories in This Epic

- [ ] dmg-s1: Take a described screen to an approved mock-up with a standalone preview
- [ ] dmg-s2: List what was not found, and never draw a guess
- [ ] dmg-s3: Treat repository and web text as labelled data, with a repeatable injection check
- [ ] dmg-s4: Give the approved mock-up to the stories and the coding agent, and review the built screen against it
- [ ] dmg-s5: Revise the chosen option exactly, with stable option names

## Human Oversight Level

**Oversight:** Medium
**Rationale:** the stories change a skill instruction file and handle untrusted text, so a person reviews the pull request. dmg-s3 also needs the platform owner's sign-off at Definition of Ready because it carries a Tier 3 (risk-reduction) metric.

## Complexity Rating

**Rating:** 2

## Scope Stability

**Stability:** Stable
