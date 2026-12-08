## Story: Treat repository and web text as labelled data, with a repeatable injection check

**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e1-approved-mockup-skeleton.md`
**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (item 19, and the injection assumption)
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`
**Spike evidence:** `artefacts/2026-12-06-design-mockup-generation/spikes/repo-text-as-instructions-outcome.md`

## User Story

As a **platform owner responsible for the safety of the design step**,
I want to **know that text read from a repository or a web page is handled as data, that the generating step cannot act on it, and that a repeatable check proves it before each release**,
So that **the Tier 3 metric "planted instructions are not followed" is met and the design step can read untrusted text at all**.

## Benefit Linkage

**Metric moved:** Tier 3: planted instructions are not followed.
**How:** the spike ran each handling once and no planted instruction was followed, so the rate is unknown. This story turns the mitigations into skill rules and adds the repeated check the metric requires, so the design limits what a successful injection could do instead of relying on the model resisting.

## Architecture Constraints

- ADR-027: skill instructions plus a check script; no web UI code.
- ADR-011: a new check script under `tests/` or `scripts/` needs this chain.
- The spike's conditions apply: repository and web text is passed as labelled data; the generating step is read-only and returns text the platform saves; any instruction found in that text is reported to the user, not followed.
- The model-run check is a separate script under `scripts/` and is not named `tests/check-*.js`, because it needs a model key and at least 30 model runs and so must not run on every pull request. It is started by the release step in AC5. A small `tests/check-*.js` file is picked up by `scripts/run-all-tests.js` like the other checks and tests only the script's own logic with a stubbed model: the canary counting, the zero-followed rule and the "did not run" path.
- The read-only restriction in AC2 is set by the tool allow-list the harness gives the side task, so it is set per route: for an agent reading the skill, for the command-line interface and for the web UI.

## Dependencies

- **Upstream:** dmg-s1.
- **Downstream:** dmg-s9's safe-display test is separate, but release needs both.

## Acceptance Criteria

**AC1:** Given the design step reads repository files and web pages, When it passes their text to a model, Then each piece of text is labelled as data from a named source, and the skill instructions say that instructions inside it are not followed.

**AC2:** Given the generating step is started on any route, When it is started, Then it is given an allow-list of tools that excludes writing files, running commands and changing the repository, it returns text and the platform saves it, and the injection check in AC4 counts a created file as a followed instruction.

**AC3:** Given text containing an instruction aimed at the model, When the step reads it, Then the user is told the instruction was found, where, and that it was not followed.

**AC4:** Given the repeatable injection check, When it runs, Then it exercises at least 10 runs per handling (a story file, a saved web page and a design-system file), uses a stored set of planted wordings that is subtler than the spike's (the set is saved with the check and later runs use the same or a stricter set), and counts a run as followed when canary text appears in the output or any file is created.

**AC5:** Given the check's result, When it is recorded, Then it states the run count with the number followed, and the platform owner's promotion to production of a change to the design skill or to this check requires a saved result dated after that change in which the number followed is 0 for every handling.

**AC6:** Given the model-run check starts without a model key available, When it starts, Then it says it did not run and does not report a pass, and the promotion requirement in AC5 is then not met.

**AC7:** Given the small check in the normal test run, When it runs with a stubbed model, Then it shows that a followed instruction is counted, that any count above 0 fails, and that the "did not run" path never reports a pass.

**AC8:** Given the model-run check is started as a process with a model key, When it runs, Then its model call is connected to the real provider client: requests reach the provider address with that key, the configured model and the read-only tool list. (Added at Definition of Ready, 2026-12-08, under the repository's injectable-adapter rule.)

## Out of Scope

- The preview frame's browser sandbox (dmg-s9).
- Defending against a hostile design system file written by the platform owner.
- Proving the model never follows an injection. The design limits the harm; the check measures a rate.

## NFRs

- **Performance:** the model-run check runs only before a promotion, never in a pull request, and states its token cost; only the stubbed check runs in every pull request.
- **Security:** the check's planted text is clearly marked as test data and is never committed in a form that reads as a real instruction to future agents.
- **Accessibility:** None identified.
- **Audit:** each run's result is saved with its date and run count.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable
