# Design: Gates audit and tenant-configurable checks

**Status:** Draft
**Feature:** 2026-12-14-gates-audit-configurable-checks
**Contributors:** Hamish King (Platform Owner; answered the design questions and approved the mock-up), Claude Code (AI assistant; drafted this document)
**Date:** 2026-12-17
**Prior artefacts:** discovery.md, benefit-metric.md, decisions.md, reference/mockup-gates-map/approval.md

---

## Summary

A view in the web interface that shows the whole delivery process as a large outer loop with a smaller per-story inner loop inside it, with every gate marked as either checked by code or judged by an AI model. Selecting a gate shows what it tests, how the organisation has configured it, how reliable it has been and its rule file, and each stage of a piece of work links to the same picture showing where it is, what was checked and what is left. Organisations can tighten or add checks, never weaken the platform's minimum.

---

## Solution Architecture

### Overview

- **Web service (`wuce`, on Fly):** draws the diagram on the server as SVG (scalable vector graphics), serves the gate detail panel, the status view, the edit screens and the read-only route.
- **Shared governance package (`src/enforcement/`):** reads and applies the rule files and runs the rule checks, for the web service, the command line and the MCP (Model Context Protocol) server alike (architecture decision record 13).
- **Tenant repository:** holds the tenant's own rule files.
- **Postgres:** append-only stores for refreshed evaluation results and for each rule check's result.
- **Scripts:** run the evaluation refresh and live reliability checks, started by hand or by a CI (continuous integration) workflow, with model keys from the secrets store, never in the web process.

The picture is first built as a renderer-neutral description (stages, gates, links, statuses) and then drawn, so the drawing step can change without changing what is shown.

### Integration points

| System | Interaction type | Direction | Notes |
|--------|-----------------|-----------|-------|
| `.github/governance-gates.yml`, `src/enforcement/gate-map.js` | File read | In | Deterministic gates and the seven gated stages |
| `src/enforcement/cli-gate-advance.js`, `cli-outer-loop.js` | Code call | In | Which requirements are really enforced, and the checks that run |
| `skills/*/EVAL.md`, `workspace/experiments/` | File read | In | Rubrics and results behind model-judged reliability |
| `standards/*/POLICY.md` | File read | In | Platform floors |
| `.github/pipeline-state.json` and web journeys | File and database read | In | Where a piece of work is and what has passed |
| Tenant repository on GitHub | REST (web request) | Both | Tenant rule files, and a read of the tenant's CI configuration with a per-tenant credential |
| Existing page shell, settings, sign-off and public routes | In-process | Both | `renderShellWithNav`, `settings.js`, `sign-off.js`, `public.js` |

### Data and state

- **Tenant rule files** live in the tenant's own repository. An edit takes effect only after a named approver inside the tenant signs off, and a model-judged edit must also pass the test cases. Each version is hashed so the record shows which one ran.
- **Evaluation results** are appended to a new table, each with its date and model. They are never run when a page opens.
- **Rule check results** are new: each check's result is saved when it runs, in the web interface as well as the command line. Stages completed earlier show "passed, checks not recorded".
- **Check mode:** a check newly run in the web interface starts as **warns only** and later becomes **blocking**. The platform owner makes that switch for everyone. A tenant's approver can switch to blocking sooner and cannot switch back afterwards. Definition of ready already blocks and stays blocking.
- **Stage status** in the status view: passed, current, still to come.

### Hosting and runtime

Existing web service and existing shared package; no new service. Tenant CI reads go through the existing GitHub connection.

### Key technical decisions

| Decision | Choice made | Rationale |
|----------|-------------|-----------|
| Where the view is built | In the web interface, not on the deprecated pipeline visualiser | The visualiser is early alpha and deprecated; only the gate list is reused, as data |
| Where tenant rules live | Files in the tenant's repository, read by every surface through the shared package | The editor and command line harness get the same rules as the web interface |
| Drawing | Purpose-built server-side SVG with a swappable drawing step; architecture decision record 26 (reuse the existing diagram renderer) relaxed for this feature | The existing renderer cannot draw this picture; a graph library remains an option |
| Picture shape | Outer loop with an inner loop inside it (approved mock-up, option G); fall back to the winding track (option D) if it proves hard to view | Matches how the owner pictures the process |
| Lines | A dashed loop is the usual order that nothing enforces; a solid line is a requirement the code enforces | The view must not claim more than is true |
| Web-interface rule checks | Run them and record every result | The status view cannot otherwise show that a rule was applied |
| Rollout of those checks | Warn first, then block | Work that gets through today should not stop over an unknown failure rate |

### Non-functional requirements

| Requirement | Target | Source |
|-------------|--------|--------|
| Page speed | Diagram and first detail panel in under 2 seconds for up to 100 checks, on staging | Owner, design step 2 |
| Rule files and verdicts | Read on page open, cached up to 5 minutes, with a refresh button | Owner, design step 2 |
| Tenant CI reads | At most every 15 minutes per tenant, last-read time shown | Owner, design step 2 |
| Many checks | A stage with more than 8 checks collapses to a count until opened | Owner, design step 2 |
| Responsive | `DESIGN.md`, including its 768px rule; the loops become a vertical track below 1,100px | `DESIGN.md`, approved mock-up |
| Accessibility | WCAG 2.1 AA (Web Content Accessibility Guidelines) | Owner, design step 3 |
| Privacy | A tenant's rules and results are never shown to the wrong person | Discovery |

---

## UX / Interaction Design

### Entry point

1. **First:** the main navigation, a link that opens on a particular gate, and a link from every stage of a piece of work to the status view.
2. **Second:** the read-only route for people without an account.

### Primary flow

**Looking at the rules**

1. The person opens the view from the navigation or a gate link and sees both loops, with each gate marked "AI verdict" or "Rule", its status, and the required-order lines.
2. They select a gate. A panel below shows what it tests, the platform default against the organisation's setting, measured reliability with its date, and the rule file link.
3. They open the rule file to check the claim for themselves.

**Looking at one piece of work**

1. From any stage, the person follows the link to the status view.
2. The same picture highlights the current stage, marks stages passed and still to come, and shows for each passed gate which checks ran and their results, or "passed, checks not recorded".
3. They select a gate for its detail, including any failure recorded under "warns only".

### Edge cases and error states

| Scenario | User-facing behaviour |
|----------|-----------------------|
| Organisation has no rule files or CI connection | Platform defaults are shown with a notice and a way to connect a repository; gates with no evaluation say "not measured" |
| GitHub cannot be reached | The last read is shown with its age, a notice and a retry button |
| A check has no current evaluation | "Uncovered" on the gate and in the panel; old results are labelled old |
| A declared CI check differs from what runs | The difference is flagged on the loop and in the panel |
| Work skipped review (short track) | Review is shown as not applicable, not as passed |
| Stage passed before results were recorded | "Passed, checks not recorded" |
| A warns-only check fails | The failure is shown and recorded, and the person can continue |
| Person has no right to a tenant's rules | Nothing of that tenant is shown |
| No work selected on the status view | The plain rules view is shown |
| Work run from the command line | Listed from the connected repository's state file and shown with only what was recorded |

### Design system

- **Reused:** the shared page shell and navigation, `DESIGN.md` colours and type, the settings and sign-off screens, the public route.
- **New:** the loop diagram with its vertical track for narrow screens, the gate detail panel, and status highlighting on the diagram. Stories for these set `hasDesignSystemTrack: true`.

### Accessibility

- Every gate is reachable by keyboard in pipeline order, not by screen position.
- A screen reader can also get the content as an ordered list of stages.
- "AI verdict", "Rule", "current", "passed", "still to come" and "warns only" are shown in words and shapes, not colour alone.
- Visible focus, and Escape closes an opened detail and returns focus to its gate.

---

## Constraints

- **Product constraint 2 (floors cannot be weakened):** tenants only tighten or add, including when a check starts blocking.
- **Constraint 3 (criteria cannot be edited by automated agents):** improvement agents may propose, never apply.
- **Constraint 4 (human approval):** a model-judged edit needs a named approver.
- **Constraint 5 (versioned, hashed, append-only):** rule files and results.
- **Constraint 12 (credentials):** model keys and tenant CI credentials come from the secrets store.
- **Constraint 13 (structural over instructional):** the view labels which checks code enforces.
- **Constraints 8 and 9 (design system)** and **15 (outcome-oriented instructions)** apply.

---

## Open questions

| # | Question | Owner | Blocking definition? |
|---|----------|-------|----------------------|
| 1 | Resolved 2026-12-17: the status view and the recorded rule checks were added to the discovery and the amendment was approved | Hamish King | No |
| 2 | Is the list of checks complete? Model judgements inside skills are only partly mapped | Hamish King | Yes |
| 3 | How is a per-tenant CI credential held and granted? | Hamish King | Yes, for the CI stories |
| 4 | How is read-only access granted (sign-in, signed link or other)? | Hamish King | No; second release step, blocking for its own story |
| 5 | Is the second-model judge reliable enough to cite? Nothing yet measures its agreement with people | Hamish King | No for definition; yes before judge scores are presented as evidence |
| 6 | Can a tenant-edited model-judged check be measured with the same test cases? | Hamish King | No; blocking for the model-judged editing story |
| 7 | How is run-to-run variation shown for an AI verdict? No product example was found | Hamish King | No |
| 8 | Who is the non-engineering reviewer and owner for the five-question test (Metric 3)? | Hamish King | No |
| 9 | Confirm the targets marked "(proposed)" in benefit-metric.md | Hamish King | No |

---

## Trade-offs

- **Loops over a straight track:** the picture matches how the owner thinks of the process, but the required-order lines curve across it and are harder to follow.
- **Recording every result:** the status view can show what really ran, at the cost of at least one more story and a change to how the web interface behaves.
- **Warn first:** nobody is stopped unexpectedly, but for a time the web interface enforces less than the command line.
- **Read-only route second:** less risk of showing one organisation's rules to another, but a sceptic without an account waits.

---

## Deferred decisions

- Exact storage shape for check results and evaluation results: implementation.
- Whether a graph library replaces the hand-built drawing: only if the drawing fails the five-question test.
- A note in `.github/architecture-guardrails.md` recording the relaxation of architecture decision record 26: with the story that builds the drawing.
- Whether a later checker in another language replaces the Node one: not in this release.

## Assumptions carried forward

- Node is sufficient for the first release (discovery; unconfirmed).
- Old experiment results are shown only as old, and as evidence only once re-run (discovery; unconfirmed).
- Showing real numbers will persuade sceptics (discovery; the core hypothesis, not tested).

## Known limits of the approved mock-up

The mock-up does not show the status view, the "warns only" label or the read-only route. Its phone view omits Release, Measure and learn, and the inner-loop steps. Its check counts were grouped from the validator code and not independently counted. The full list is in `reference/mockup-gates-map/approval.md`.
