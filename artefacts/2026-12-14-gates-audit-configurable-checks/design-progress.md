# Design progress: Gates audit and tenant-configurable checks

**Status:** `/design` is in progress. The mock-up step is complete: `reference/mockup-gates-map/chosen-v1.html` was approved on 2026-12-17 (see `approval.md` beside it). Next are the remaining Step 3 questions, starting with entry point. No `design.md` exists yet. The sections below headed "Why it is paused" and "How to resume" describe the earlier pause and are kept for the record.

## Why it is paused

The mock-up step needs two side-task agents, `design-mockup-researcher` and `design-mockup-drawer` (`.claude/agents/`), which came in with pull request 1193 and are on master. The session that started the design run began before that merge, so it had not registered them and the research task failed with "Agent type not found". The skill says to treat the step as not available when a side task cannot be started with a limited tool list, so nothing was drawn, no option exists and no approval has been recorded. The owner chose to restart Claude Code so the agents register, and then run the mock-up step.

## How to resume

1. Start a new Claude Code session in this repository (any checkout of master that includes `.claude/agents/`) and check that `design-mockup-researcher` and `design-mockup-drawer` are available.
2. Say "continue /design for 2026-12-14-gates-audit-configurable-checks, at the mock-up step". Read `skills/design/SKILL.md` (the "Mock-up step" section), this note, `discovery.md`, `benefit-metric.md`, `decisions.md` and `research/gates-visualisation-reference.md`.
3. Run the mock-up step from sub-step 3 (research), using the intent and the research brief below. Subagents are approved for this design run by the owner (2026-12-16); the agent does not write a person's approval or answer the "can you tell the options apart" questions for them.
4. After approval, ask the remaining Step 3 questions one at a time (entry point, primary flow, edge cases and error states, design system and components, accessibility), then Step 4 (decisions and open questions), then write `design.md` from `templates/design.md`.

## Step 1 (orient): confirmed

Problem, personas, MVP scope and benefit targets as in `discovery.md` and `benefit-metric.md`. The existing pipeline visualiser is not built on (see the 2026-12-16 entry in `decisions.md`).

## Step 2 (solution architecture): confirmed by the owner, 2026-12-16

1. **Integration points.** Read as sources of truth: `.github/governance-gates.yml` and `src/enforcement/gate-map.js` (deterministic gates and the seven gated stages), `skills/*/EVAL.md` and `workspace/experiments/` (rubrics and results behind model-judged reliability), `standards/*/POLICY.md` (platform floors), `.github/pipeline-state.json` (verdict evidence). Existing web UI pieces to connect to: the shared page shell (`renderShell`, `renderShellWithNav`) and `DESIGN.md`; `src/web-ui/routes/settings.js` (tenant settings), `sign-off.js` (named approver) and `public.js` (read-only route); the existing GitHub connection used by product sync, which also reads a tenant's CI configuration with a per-tenant credential from the secrets store. New: the tenant rule files and an append-only result store for the refreshed evaluations. The owner noted the shared diagram renderer (ADR-026) can be relaxed if a better one is needed.
2. **Data and state.** Option A: tenant rule files live in the tenant's own repository, edited through the existing GitHub connection and effective only after the named approver signs off; refreshed evaluation results go in a new append-only Postgres table. The Claude Code or IDE harness reads the same files through the shared governance package (ADR-013) so every surface has parity.
3. **Hosting and runtime.** The diagram, edit screens and read-only route run in the existing web service (`wuce`, on Fly). Reading and applying tenant rule files lives in the shared governance package (`src/enforcement/`), called by the web service, the CLI and the MCP server. The evaluation refresh and live reliability checks run as scripts, started by hand or by a CI workflow, with model keys from the secrets store, never in the web process. Tenant CI reads go through the existing GitHub connection.
4. **Key build decisions.** Option B: a purpose-built SVG drawn on the server from the rule data, with an HTML panel for a selected gate and collapsing of a stage's checks into a count until opened. A renderer-neutral description of the picture is built first so the drawing can move to a graph library (option C) if B does not look good enough. ADR-026 is relaxed for this feature.
5. **Non-functional requirements.** Rule files and gate verdicts are read when the page opens and cached for up to 5 minutes, with a refresh button. A tenant's CI configuration is read from GitHub at most every 15 minutes per tenant, with the time of the last read shown, and when GitHub is unreachable the last read is shown with its age and a notice. Evaluation results are read from the store and never run on page open, each with its date. The diagram and its first detail panel appear in under 2 seconds for a tenant with up to 100 checks, measured on staging. A stage with more than 8 checks collapses to a count until opened. The view follows `DESIGN.md` (including its 768px responsive rule), meets WCAG 2.1 AA, works from the keyboard and a screen reader, and never shows a tenant's rules or results to the wrong person.

## Intent the mock-up options are judged against

This is a described screen, and no code was found for it. The screen exists to let a sceptical lead engineer, who does not trust AI in delivery, see for themselves how the platform's governing rules work. An option is better when it:

1. Shows the whole live, configured process at once: the stages in order, with every gate between them.
2. Makes deterministic gates (enforced by CI whatever an agent says) and model-judged gates (an AI's verdict) visibly different by shape and label, not only colour.
3. Lets a person select any gate and see, in one place, what it tests, how this tenant configured it against the platform default, how reliable it has been and when that was last measured, and a link to its rule file.
4. Draws no connection the rule files cannot prove, and says plainly when a check is uncovered or has no current evaluation.
5. Stays readable when a stage has many checks, works on a phone, and can be used from the keyboard.

It will be tested by whether someone who did not build it can answer five questions about it unaided (Metric 3 in the benefit-metric artefact). Main data fields: stage, gate, kind, configuration against default, detection rate, threshold, last-measured date, coverage, evidence link. Main action: select a gate to see its detail.

## Research brief for `design-mockup-researcher`

General words only; no project names, people, code or data go into a search or address.

> Research one kind of screen for a design mock-up. The screen is an end-to-end process diagram for a software delivery pipeline: an ordered line of stages with quality gates between them. Some gates are automated rule checks that always run the same way, and some are verdicts given by an AI model. The screen must make those two kinds visibly different by shape and label as well as colour. Selecting a gate shows what it tests, how an organisation has configured it compared with the default, how reliable it has measured to be and when that was last measured, and a link to its rule file. The audience is a sceptical senior engineer who wants to check the rules for themselves. It must stay readable when a stage has many checks, work on a phone, work with the keyboard and a screen reader, and draw no connection that cannot be proven from the rules.
>
> Report three things, as text: (1) current UX practice for this kind of screen, covering how mature pipeline and value-stream tools show stages, gates and drill-down, how they handle scale and small screens, and how they show confidence or reliability of an automated judgement; (2) the problems with the current screen, if there is one: there is no current screen, so say so; (3) your sources as links, saying which you opened and which you only saw summarised. Be concrete about layouts and interaction patterns, not general principles. Keep it under about 900 words.

The earlier research note, `research/gates-visualisation-reference.md`, was written from search summaries and found nothing on showing run-to-run variance or confidence for model-judged checks. The researcher should be asked about that gap in particular.

## Where the decisions are recorded

`decisions.md` (2026-12-16 entries): the diagram as the core; built in the web UI and not on the deprecated visualiser; rule files in the tenant repository with parity across surfaces; shared renderer constraint relaxed; purpose-built SVG with a swappable drawing step.
