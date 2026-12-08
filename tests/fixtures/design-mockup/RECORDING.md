# Recording the design runs

The tests for dmg-s1 and dmg-s2 read two recorded runs of the mock-up step. Record them again when the mock-up section of `skills/design/SKILL.md` changes materially.

## Before you start

Start Claude Code **in a folder that already holds** `.claude/agents/design-mockup-researcher.md` and `design-mockup-drawer.md`. Agent types are not picked up by a session that was started elsewhere. If either type is missing, stop: do not use another agent in its place, because the others can write files and run commands.

## The main run, saved in `recorded-run/`

Follow the mock-up section of `skills/design/SKILL.md` on the invented feature in `sample-feature/`. The screen is `sample-feature/screen/orders.html`. The request is scripted test input: "Mock up the order list. I'd also like a way to export the list." The export action is not in the code, so it must end up on the not-found list.

A person judges the options, asks for one change in plain words (so there are two versions), and approves. Never answer for them.

Save here: `research.md`, `options.md`, `option-a.html` and so on, `chosen-v1.html`, `chosen-v2.html`, `approval.md`, and:

- `transcript.md`: what was actually said, in order. It includes the line "Intent I will judge options against", the options, the full path of each chosen file, "Not found in the code or artefacts" and then "Approval recorded".
- `run.json`: `date`, `model`, `skillHash` (SHA-256 of the skill file with line feeds only), `answers` ("person" or "scripted test input"), `agentMinutes`, `tokens`, and a `notes` line saying which inputs were scripted.

## The thin-input run, saved in `recorded-run-thin/`

Ask only: "Mock up a screen for the shop." with no artefacts. `transcript.md` must show the step naming what is missing and drawing nothing, then a heading `## Answer` with the scripted reply "It lists open repair orders: order number, customer, status and due date. The main action is marking one as collected.", then the options.

## Check

`node tests/check-dmg-s1-design-mockup-skill.js`, `node tests/check-dmg-s2-not-found-list.js` and `npx playwright test tests/e2e/dmg-s1-standalone-mockup.spec.js`.
