## Story: Take a described screen to an approved mock-up with a standalone preview

**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e1-approved-mockup-skeleton.md`
**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (items 1, 1a, 2 to 6, 9, 11)
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`

## User Story

As a **solo engineer without a designer**,
I want to **describe a screen, or pick an existing one, and get researched options I can see, change in plain words and approve**,
So that **a mock-up is approved before any story is written, which moves Metric 2 (UI features with a mock-up approved before stories) and gives Metric 1 (screens judged against the comparison product) something to be built from**.

## Benefit Linkage

**Metric moved:** Metric 2 (UI features with a mock-up approved before stories are written), and Meta Metric 1 (options differ in substance).
**How:** today an approved mock-up cannot exist. This story is the thinnest complete path that makes one, and it asks the reviewer the question that measures whether the options differ.

## Architecture Constraints

- ADR-027: the method runs inside a pipeline session, so it lives in `skills/design/SKILL.md`, not in `src/web-ui/` code.
- ADR-011: a change to a SKILL.md needs this story chain; this is it.
- `product/constraints.md` item 8: design artefacts are referenced, not embedded in skill instruction files, so the saved mock-up lives in the feature folder and the skill points to it.
- Item 9: where the project has a design system, the options use it; WCAG 2.1 AA is a floor for anything the options show.
- Item 10: a generated mock-up is a proposal and a person approves it before it guides any build.
- Item 7: one question at a time.
- Skill-contract and hash checks for SKILL.md files must still pass.
- Verification of skill behaviour (decision of 2026-12-07 in `decisions.md`): a recorded fixture run of the step against one small sample feature, checked against a short checklist of expected outputs, plus a structural check on the skill text like the existing skill-contract checks.
- ADR-028 (one canonical builder): the content security policy and the list of widths live in one template file under `templates/` (its path is settled at Definition of Ready). The skill tells the agent to copy it, the preview pane and its test read from it, and the saved mock-up declares its own widths so the pane builds none. This is the decision of 2026-12-07 in `decisions.md`.

## Dependencies

- **Upstream:** None. This is the skeleton.
- **Downstream:** dmg-s2, dmg-s3, dmg-s4 and dmg-s5 extend it; epic 2 and epic 3 build on its saved artefacts.
- **Release gate:** dmg-s1, dmg-s2 and dmg-s3 ship together. dmg-s1 is not released without dmg-s3, because the step reads untrusted web pages.

## Acceptance Criteria

**AC1 (Acceptance Criterion 1):** Given a feature with an approved discovery and benefit metrics, When the user names an existing screen or describes a new one, Then before drawing anything the step reads the feature's discovery, benefit metrics, decisions and earlier artefacts about the same screen, and states in chat the intent it will judge options against.

**AC2:** Given an existing screen in the user's connected repository, When the step reads that screen's code and styles, Then what it records is the screen's content and behaviour, and the options do not simply copy its current look.

**AC3:** Given a described screen with no existing code, When the step runs, Then it proceeds from the description, says that no code was available, and still produces options.

**AC4:** Given a full run, When the design spike runs, Then it reports UX practice for this kind of screen, the problems with the current screen where one exists, and its sources, and it runs as a bounded side task that ends and reports back.

**AC5:** Given the spike's result, When options are proposed, Then there are two or three, each states what it is best for, what it gives up and which practice it rests on, one is recommended, and each uses the user's design system when one exists.

**AC6:** Given the options, When the user chooses one, Then the chosen option is shown in its main state plus empty, error and mobile states, as one standalone HTML file with no outside dependencies saved under the feature's `reference/` folder, with its full path printed in chat, and the file includes full-width, half-width and phone-width views.

**AC7:** Given a chosen option, When the user asks for a change in plain words, Then the change is applied, a new copy is saved and its full path printed. (Editing exactly rather than redrawing is dmg-s5.)

**AC8:** Given the user approves, When approval is recorded, Then the approved version, the research and the options not chosen (each option as its own standalone file) are saved with the feature's artefacts, and the record names who approved and when.

**AC9:** Given options have been shown and before one is chosen, When the step reaches the choice, Then it asks the user, who is someone other than the model that generated the options, whether they can tell the options apart and say what each gives up, and the answer is saved with the approval together with whether that user also wrote the feature's discovery.

**AC10:** Given an agent reading `skills/design/SKILL.md` without the web UI, When it follows the step, Then the whole of AC1 to AC9 can be completed with no web UI code involved.

**AC11:** Given the standalone file, When it is saved, Then it carries the content security policy and declares its own list of widths, both copied from the single template named in Architecture Constraints, and a check on a saved file finds no network source and no reference to an outside address.

**AC12:** Given the step is loaded somewhere that cannot read project files, run a side task and save files (the web UI today), When the design step runs, Then it says the mock-up step is not available there yet, draws no option, and carries on with the rest of the design step as before. (Added at Definition of Ready, 2026-12-08: the web UI ships the same skill file, and release one is for the coding-agent route only.)

## Out of Scope

- The preview pane in the web UI (dmg-s9), the light run (dmg-s6) and how the step is offered (dmg-s7). This story is always a full run and always started by the user.
- Listing what could not be found in the code, and refusing to guess (dmg-s2).
- Safe handling of repository and web text (dmg-s3). This story's own text handling is minimal until dmg-s3 lands, so it must not ship alone to users.
- Figma or image input, and dragging edits.

## NFRs

- **Performance:** a full run for one screen takes about 4 minutes of agent time and about 200,000 tokens, as in the two trial runs; no ceiling is set until the first 5 full runs (Meta Metric 2).
- **Security:** the standalone file carries its own fonts and images and makes no network request; it may not be opened inside the web UI until dmg-s9 is in place. The generating step returns text that the platform saves; it does not write files itself.
- **Accessibility:** options and the preview meet WCAG 2.1 AA, including keyboard operation of the width views.
- **Audit:** the approval record names the approver and the date.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable
