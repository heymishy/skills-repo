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
- **Decision:** added to MVP scope by the operator ("1 yes", 2026-12-07). The discovery now lists it as item 20.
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

## 2026-12-07 — Review run 1: six decisions

- **Context:** the first review of the 13 stories left questions that only the operator could settle. The operator answered "Agree" to all six recommendations.
- **Decision:** (1) Skill behaviour is verified by a recorded fixture run of the step against one small sample feature, checked against a short checklist of expected outputs, plus a structural check on the skill text. (2) NOT SETTLED. The agreed wording was that the web UI pane reads saved mock-ups through the signed-in user's own repository access and keeps no server copy. While applying it the agent found that its citation of ADR-029 was wrong: ADR-029 makes the local filesystem checkout canonical for artefact content, and the repository's disk-canonicity rule writes an artefact to server disk before anything is committed, so drafts and revisions would not yet be in the user's repository. Only the uncontested parts are applied (account scoping under ADR-025, the user's own token for write-back under ADR-020). The source of the files waits for the operator. (3) The record of offers and declines is one small file per feature, `design-offer.json`, written by dmg-s7 and read by dmg-s4 and dmg-s8; no field is added to `pipeline-state.json`, which also closes the open question of 2026-12-07 about that field. (4) Cost figures come from the web UI's credits record where it exists, otherwise from the session's usage figure, otherwise entered by hand at approval and marked as such. (5) The details of a security defect found while reading a screen go to a private note outside the repository or a private security advisory; the artefacts hold only an identifier, and such a defect never goes through the deferral mechanism. (6) The content security policy and the list of widths live in one template file; the saved mock-up declares its own widths and the pane reads them from it.
- **Rationale:** each choice uses what already exists (the user's repository access, the feature folder, the credits record, a template file), adds no structural state change, and keeps one source for anything two stories rely on (ADR-028).

## 2026-12-07 — Where the preview pane reads saved mock-ups from (settles review decision 2)

- **Context:** decision 2 of review run 1 was left unsettled because the agent's citation of ADR-029 was wrong. The agent put a corrected recommendation and the operator answered "Yes".
- **Decision:** the pane reads saved mock-ups from the server working folder where the web UI session writes them. The application returns a mock-up only to an account that can read the feature and rejects a path outside the feature's design folder. Write-back to the user's repository after approval uses the user's own token. A test with two accounts proves the separation.
- **Rationale:** ADR-029 makes the local filesystem checkout canonical, and drafts and revisions are on disk before anything is committed. Separate per-account folders are not configured on any known deployment, so the account check in the application carries the isolation (ADR-025).

## 2026-12-08 — Release in two steps and redefine epic 3 (web UI)

- **Context:** the spike on running the design step in the web UI ended in REDESIGN: the web UI cannot read the user's screen code, has no web research and keeps no durable drafts. The agent recommended two releases and the operator answered "Yes".
- **Decision:** release one is dmg-s1 to dmg-s3, run through a coding agent. Release two redefines epic 3 as the web experience, using the recommended option in each table of `spikes/web-ui-design-step-output.md`. This amends the decision of 2026-12-07 about where the preview pane reads from: the server working folder stays first, with a database copy of each version behind it. Category: SCOPE and ARCH.
- **Rationale:** release one needs no application change and shows whether the options are any good before the web route is paid for. Server disk does not survive a redeploy. Not decided here: pointing at a part of the mock-up to target a change, which the discovery currently rules out.

## 2026-12-08 — Definition of Ready sign-off for dmg-s1 to dmg-s3, with two accepted risks

- **Context:** the agent asked the operator to sign off the three stories as platform owner and tech lead, including dmg-s1 AC12 and dmg-s3 AC8 added at that check, to accept the first risk below, and to say whether the verification scripts had been read. The operator answered "Yes all signed off".
- **Decision:** dmg-s1, dmg-s2 and dmg-s3 are signed off. RISK-ACCEPT 1 (dmg-s3 AC5): nothing automatically stops a production promotion of a design-skill or injection-check change that lacks a passing, newer injection result; the platform owner checks the saved result before approving. RISK-ACCEPT 2 (warning W4, all three stories): the answer did not say the verification scripts had been read, so they are recorded as not reviewed before build. Category: RISK-ACCEPT.
- **Rationale:** one person promotes today, so a manual check is proportionate; an automatic gate would be a new story. Revisit risk 1 when a second person can promote. Risk 2 ends when the scripts are walked through at verification.
