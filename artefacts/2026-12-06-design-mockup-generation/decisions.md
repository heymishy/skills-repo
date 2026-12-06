# Decisions: Mock-up generation in the design step

Feature: `2026-12-06-design-mockup-generation`. Entries are appended as decisions are made.

## 2026-12-06 — The platform may generate mock-ups

- **Context:** the earlier product rule barred the platform from generating mock-ups, and importing a design was the only route in.
- **Decision:** the rule is changed (`product/constraints.md` item 10). The platform may generate a mock-up as a guide, from an existing screen or an idea. Importing or linking a design stays optional.
- **Rationale:** the people this serves, solo engineers and small product teams, usually have no designer. A mock-up they can approve is the point of the step. A person still approves it before it guides any build.

## 2026-12-06 — The method lives in the skill instructions, not in any one tool

- **Context:** the pipeline can be followed through the skill instructions (an agent reading `SKILL.md`) or through the command-line interface (CLI, `bin/skills`).
- **Decision:** the mock-up method is written into the `/design` skill instructions, so both routes behave the same. The web UI is one place that runs it, not the owner of it.
- **Rationale:** a method held in web UI code would give a different result depending on how the pipeline is followed. Not yet checked: whether the CLI can run a design step today. Raise at `/definition`.

## 2026-12-06 — Design starts from the outer loop's intent and the user's real data

- **Context:** the first trial run was given only the screen's code and produced options that ignored the feature's approved intent and used invented sample data.
- **Decision:** the design step starts from the feature's discovery, benefit metrics, decisions and earlier artefacts about the same screen. Options are judged against that intent, say when they drop or contradict it, and use the real shape of the user's own artefacts as sample data.
- **Rationale:** the corrected trial runs gave options that could be judged and told apart. See `research/story-map-spike/intent-and-data-audit.md`.

## 2026-12-06 — A chosen design is carried forward exactly

- **Context:** during the trial a design the operator had picked as their favourite was redrawn from scratch in a later mock-up and lost.
- **Decision:** a chosen option is edited, never regenerated. Every option has a stable name and picture the user can refer back to.
- **Rationale:** redrawing silently discards the choice the person made.

## 2026-12-06 — Story map redesign is a separate story

- **Context:** the story map and customer journeys screens were used as trial runs of the method, and the story map trial turned into a redesign conversation.
- **Decision:** the trials stay examples for this feature. The story map redesign becomes its own later story, starting from the "Summary with pills" view, with the epic column layout change left for the operator to decide.
- **Rationale:** keeps this feature about the method, and keeps the redesign decision with the person who owns it.

## 2026-12-06 — First slice recorded as intent, not as the final cut

- **Context:** the approved scope has 16 MVP items, which is a lot for one build.
- **Decision:** items 1 to 11 are the intended first slice; items 12, 14, 15 and 16 are follow-ups. `/definition` makes the final slicing.
- **Rationale:** items 7 and 8 stop the tool drawing guesses, and item 13 is how a chosen option is revised, so they stay in the first slice.

## 2026-12-06 — Two run depths: full by default, light as a choice

- **Context:** each trial run took about 4 minutes and about 200,000 tokens before revisions, which may be too much for a solo engineer on every feature.
- **Decision:** the full run (design spike, then options) is the default on the first pass. A light run, options only with no research and a plain statement that none was done, is available as a choice. Revisions edit the chosen option and never re-run the research. The saved approval records which depth was used.
- **Rationale:** keeps the research that made the trial options real, and keeps revisions cheap. Whether the full first pass is affordable in credits per feature remains unconfirmed.

## 2026-12-06 — The offer to design must not depend on this repository's folder layout

- **Context:** the `src/web-ui/` layout belongs to this one app. Other projects using the platform organise their user interface differently.
- **Decision:** the pipeline offers the mock-up step when a feature adds or changes a screen, decided from the feature's artefacts, an optional list of user-interface paths in the project's `.github/context.yml`, and the `hasDesignSystemTrack` flag where present. If none is available the step asks the user. The user can always start or skip the step.
- **Rationale:** a path rule written for this repository would silently never fire for other users, who are the people the feature is for.

## 2026-12-06 — Generated mock-ups are shown in a sandboxed frame under a no-network content security policy

- **Context:** the web UI has no content security policy and no mechanism for showing untrusted HTML. A prototype against the real server showed an unsandboxed frame could read the signed-in page, the parent's storage, and send the session cookie to another server.
- **Decision:** the preview frame uses `sandbox="allow-scripts"` with no same-origin access, under a policy that allows no network sources, preferably served from its own route as a response header. Mock-ups carry their own fonts and images. Category: ARCH.
- **Rationale:** the sandbox alone stopped every read and navigation; the policy was needed to stop data leaving in a request. Evidence: `spikes/safe-display-outcome.md`. Only Chromium was tested.

## 2026-12-06 — Do not rely on the model resisting planted instructions

- **Context:** a small model followed no planted instruction in a story file or saved web page, with or without data labelling, but each was run once.
- **Decision:** generation is read-only, input is labelled as data with any instructions found reported to the user, output is a single HTML file shown only in the sandbox, and the user approves before it reaches stories. A repeatable multi-run injection check is required before release. Category: ARCH.
- **Rationale:** one run each cannot show a rate. Limiting what a successful injection can do holds whatever the model does. Evidence: `spikes/repo-text-as-instructions-outcome.md`.

## 2026-12-07 — Definition: walking skeleton, 4 epics, 13 stories

- **Context:** the discovery has 19 numbered scope items plus 1a and names a first slice and follow-ups; `/definition` makes the final slicing.
- **Decision:** walking skeleton, chosen by the operator ("2") on the recommendation that the spikes had already settled the technical risks and the open question is whether the method works end to end. Epic 1 is the skeleton and its safe handling (dmg-s1 to dmg-s5), epic 2 is reach and measurement (dmg-s6 to dmg-s8), epic 3 is the sandboxed web UI preview (dmg-s9), epic 4 is the follow-ups (dmg-s10 to dmg-s13).
- **Rationale:** a thin run that works through the skill instructions alone proves the method before any web UI is built, and the pane then reuses the same saved files.

## 2026-12-07 — Skill method versus application code (ADR-027)

- **Context:** the method runs in a pipeline session, and the preview runs in the live web UI. ADR-027 reserves skills for operator-run pipeline sessions and puts live user-triggered features in `src/web-ui/`, and names a mechanism that is both as its revisit case.
- **Decision:** the method is in `skills/design/SKILL.md` (dmg-s1) and the preview pane is application code (dmg-s9). The pane reads only the saved files the method writes, so there is no second copy of the method in code. The frame's sandbox and policy are built in one place (ADR-028).
- **Rationale:** keeps both routes behaving the same and keeps the safety-critical recipe in a single module.

## 2026-12-07 — SCOPE: dmg-s8 (record depth, time, rounds and cost) is not a numbered MVP item

- **Context:** dmg-s8 comes from the Directional Success Indicators and the benefit metrics (Metric 4, Meta Metric 1, Meta Metric 2), not from one of the 19 numbered scope items. Item 9 saves the approved version; none of the items saves time, rounds or cost.
- **Decision:** pending the operator's answer at the scope check. Recommended: add to MVP scope, because three metrics cannot be measured without it.
- **Rationale:** recorded here so the scope accumulator's note does not stay silent.

## 2026-12-07 — Open question for Definition of Ready: a pipeline-state field for approved mock-ups

- **Context:** counting Metric 2 from artefacts alone is possible, but a field in `pipeline-state.json` would make it cheaper. A new field is a structural change under ADR-011 and needs its own chain.
- **Decision:** not decided. dmg-s4 and dmg-s8 record in the feature's artefacts. Revisit at the Definition of Ready for dmg-s8.
- **Rationale:** avoids a structural state change inside a skill-instruction story.

## 2026-12-07 — Open check: can the command-line route run a design step?

- **Context:** the 2026-12-06 decision "The method lives in the skill instructions" said this had not been checked.
- **Decision:** carried into dmg-s7 AC6, which requires either a working CLI route or a recorded gap with what would close it.
- **Rationale:** the discovery's item 11 promises both routes behave the same, and that cannot be promised until it is checked.
