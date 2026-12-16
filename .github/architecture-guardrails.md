# Architecture Guardrails

<!--
  PURPOSE: Single source of truth for architectural standards, design constraints,
  and active repo-level ADRs that apply across all features in this repository.

  This file is READ by:
  - /definition skill (Step 1.5 — Architecture constraints scan before story decomposition)
  - /review skill (Category E — Architecture compliance check)
  - /definition-of-ready skill (H9 — Guardrail compliance hard block)
  - /trace skill (Architecture compliance check in chain validation)
  - Coding agent (Constraints block in DoR artefact — agent must not violate these)

  Per-feature decisions live in artefacts/[feature]/decisions.md
  Structural decisions that constrain future features are promoted to Active ADRs here.

  To evolve: update this file, open a PR, tag tech lead for review.
-->

**Last updated:** 2026-09-06
**Maintained by:** Repo owner (solo)

---

## What This Repo Is

This repository is a **skills-based SDLC pipeline library** — not an application.
It contains:
- `dashboards/pipeline-viz.html` — single-file HTML/CSS/JS pipeline visualisation tool
- `.github/skills/*/SKILL.md` — agent skill instruction files (Markdown)
- `.github/templates/*.md` — artefact templates (Markdown)
- `.github/pipeline-state.json` + `pipeline-state.schema.json` — live + schema state files
- `.github/scripts/` — Node.js pre-commit hooks and validators
- `artefacts/` — per-feature pipeline artefacts produced during delivery

Architecture guardrails apply to changes to the viz (`dashboards/pipeline-viz.html`), the schema (`pipeline-state.schema.json`), and any new scripts added under `.github/scripts/`.

Skill files and templates are content, not code — they are governed by pipeline process, not these guardrails.

---

## Pattern Library

**N/A** — no external component library. The viz is intentionally self-contained (no npm dependencies at runtime).

---

## Style Guide

**Viz (`dashboards/pipeline-viz.html`):**
- All styles live in the inline `<style>` block — no external CSS files
- CSS custom properties (`--var-name`) for all colours and spacing values
- No CSS frameworks (Bootstrap, Tailwind, etc.) — keep the file self-contained
- Class names use kebab-case (`.feature-card`, `.governance-gate`)

**Scripts (`.github/scripts/`):**
- Plain Node.js — no TypeScript, no transpilation
- No external npm dependencies in pre-commit hooks (must run with only `node` available)
- CommonJS modules (`require`) unless the whole repo adopts ESM (see ADR-001)

**Skill and template files (`.github/skills/`, `.github/templates/`):**
- Markdown only — no embedded HTML except HTML comments for instructions
- Follow the established section headings used in existing files
- No trailing whitespace; Unix line endings

---

## Reference Implementations

| Capability | Reference path | Notes |
|---|---|---|
| Feature card rendering | `dashboards/pipeline-viz.html` — `featureCardHTML()` | Pattern for how state fields map to UI elements |
| Governance gate evaluation | `dashboards/pipeline-viz.html` — `evaluateGate()` | Pattern for reading state fields and producing pass/warn/fail |
| JSON schema definition | `.github/pipeline-state.schema.json` | All new state fields must be added here before being used |
| Pre-commit validation | `.github/scripts/check-viz-syntax.js` | Pattern for adding new validators |
| Skill structural contracts | `.github/scripts/check-skill-contracts.js` | Defines required markers per skill; extend when adding structural invariants |
| Pipeline artefact path consistency | `.github/scripts/check-pipeline-artefact-paths.js` | Validates writer/reader path links across all skills; update PIPELINE_PATHS when a skill changes its output path |

---

## Approved Patterns

- **Viz architecture:** Single-file HTML — all JS, CSS, and markup inline in `dashboards/pipeline-viz.html`. No build step. No external runtime dependencies.
- **State access in viz:** Read from the parsed `pipelineState` global — never fetch or import. State is loaded via `<script>` tag injection or `fetch('./pipeline-state.json')`.
- **Gate logic:** Gate pass/fail is determined by reading specific evidence fields from `pipeline-state.json` stories — not by checking `feature.stage` alone (see ADR-002).
- **Schema evolution:** Add new fields to `pipeline-state.schema.json` at the same time as adding them to any skill or viz code that reads or writes them. Schema and implementation stay in sync.
- **Config reading in skills:** Skills read `.github/context.yml` for org/tooling config. Never hardcode tool names, branch names, or org labels in skill instruction text — use `context.yml` fields.
- **Execution pre-condition gate on runtime artefact existence:** When a story requires a live-environment artefact to exist before it can be meaningfully implemented or tested (e.g. a real trace file in `workspace/traces/`), express this as a DoR PROCEED-BLOCKED condition keyed on artefact path existence — not as an AC caveat or a note. The story is dispatched only when the gate condition is met.
- **Group instruction-text-only changes at the same exit point into a single story:** When multiple pipeline gaps are all resolved by changes to the same SKILL.md at the same exit sequence, group them into one story. Separate review/DoR pass-through cycles for trivially co-located changes produce overhead without quality uplift. Exceptions: if grouped changes share an exit point but have independent failure modes, separate them.
- **Two-workflow CI audit pattern:** Governance gate fires on `pull_request` with `contents: read` — evaluates, uploads artifact, posts verdict comment, exits. A separate post-merge workflow fires on `push` to main with `contents: write` — downloads artifact, commits audit record to `workspace/traces/`. The two workflows have non-overlapping permission grants and separate trigger events. This structurally enforces maker/checker independence: the evaluator cannot modify its own evaluation target.
- **`git commit --allow-empty` to force required check re-run:** When a required check shows "Waiting for status" after a push (because GitHub did not generate a new `synchronize` event, or a bot commit moved the HEAD SHA without re-triggering the gate), use `git commit --allow-empty -m "ci: trigger <gate> on <sha>"` to create a minimal new SHA that produces a clean `synchronize` event. Never use "Re-run jobs" when a workflow YAML has itself been modified between the failure and the retry — re-running uses the old YAML.
- **Routing priority chain in `/orient` and routing skills:** Any routing state or brownfield entry point (Entry A, B, C, or future variants) added to `/orient` or any routing skill must: (a) declare its priority-chain position explicitly in the SKILL.md instruction text (e.g. "Entry A is evaluated before Entry B — if story artefacts exist, Entry A fires regardless of code presence"), and (b) have a dedicated test asserting chain priority (e.g. `orient-entry-c-is-fallback-after-a-and-b-in-priority-chain`). Implicit ordering is not sufficient — the chain must survive future states being added above or below it.
- **Supersede-don't-deliver when architecture changes under a signed-off story set:** If an architectural replacement makes a set of DoR-signed-off stories obsolete before they are implemented, mark each story `status: superseded` in `pipeline-state.json` with a `supersededBy` note, and do not dispatch them. Attempting to deliver stories against a foundation that no longer exists wastes implementation time and produces tests that verify incorrect behaviour. The superseding story's DoR contract must include a note on which stories it replaces and why.
- **Bulk per-board-render lookup seam:** When a board/list render needs per-item data not present in the item's own base query (e.g. session-readiness, artefact counts), add a single injectable `_getXBulk`/`setGetXBulk` seam that reads all needed items in one batched query keyed by the full set of IDs for that render — never N per-item lookups. Confirmed via `kanban-view.js`'s `_getHtmlSessionsBulk` (S1.1, board-advance readiness) and `_getArtefactCountsBulk` (S2.2, artefact-count badges) — the same shape used twice independently. A future third use should reuse this named pattern rather than reinventing it.
- **Shared-mechanism proof via source assertion, for failure modes NODE_ENV=test can't produce:** When two entry points (e.g. a click handler and a drag handler) are meant to trigger identical backend behaviour, but a real failure-mode test (e.g. a genuine validation rejection) can't be produced through the E2E harness because `NODE_ENV=test` hardcodes success server-side, prove the reuse with a source-level test asserting both entry points call the exact same underlying function — combined with one existing passing integration test of that shared function's own failure-handling. Confirmed via S3.1's `dragAndClickShareTheSameAdvanceAndErrorFunctions` test, reusing S1.1's own AC5 integration coverage rather than needing a second, impossible E2E case.
- **E2E drag-and-drop: never simulate a drop at the exact geometric center of the target when the implementation makes a positional (before/after, above/below) decision from the drop coordinate.** The center is the one point where sub-pixel/integer mouse-coordinate rounding can resolve to either side of the decision boundary non-deterministically — this is a test-design ambiguity, not a product defect. Aim for ~15-20% in from whichever edge determines the outcome instead. Confirmed via S3.2's within-column-reorder E2E spec, which initially flaked at the exact center and was fixed by dropping at 85% of the target's height.
- **Client-side DOM patch, not full reload, for a POST action on a page with live in-progress state.** A page with an open SSE conversation or unsaved draft loses that state on `window.location.reload()`; patch the specific DOM element(s) from the POST response instead, following the existing `attachCardHandlers` precedent. Reserve reload for static/administrative pages. See `.github/standards/web-ui/web-ui-patterns.md`.
- **A visible-marker/flag feature that can be set on a not-yet-reached downstream item needs an explicit resolution-path decision, not an implicit one.** When a feature marks item N as "affected by a change to item M" (M < N in some sequence) and the marker's own stated purpose is "so it doesn't persist forever with no resolution path," decide explicitly at DoR time whether marking is scoped to already-reached items only, or extends to not-yet-reached ones — and if the latter, name the mechanism that resolves a mark on an item reached for the first time (not just one that's reopened). Confirmed via res-s4 (`2026-08-27-revise-earlier-stage`): flags could land on downstream stages the operator hadn't reached yet, and only the REOPEN path cleared a flag — a stage reached for the first time while flagged had no clearing mechanism at all. RISK-ACCEPTed as a documented scope boundary (decisions.md, 2026-08-29, finding O2) rather than silently shipped, but the DoR contract stage would have been the cheaper place to make this an explicit choice.

---

## Anti-Patterns

| Anti-pattern | Reason | Approved alternative |
|---|---|---|
| Gate logic that only checks `feature.stage` | Stage can be manually set — produces false passes | Read specific evidence fields (`reviewStatus`, `dorStatus`, `dodStatus`, etc.) |
| Hardcoding org/tool names in skill files | Breaks when context changes; violates configurability | Use `context.yml` fields via the skill's config-reading step |
| External CDN dependencies in viz at runtime | Breaks offline use; supply chain risk | Bundle or inline, or omit |
| Adding fields used by viz/skills but not in schema | Schema becomes stale; validators miss them | Add to `pipeline-state.schema.json` simultaneously |
| Committing changes to `dashboards/pipeline-viz.html` without passing `check-viz-syntax.js` | Breaks the pre-commit gate silently | Run `node .github/scripts/check-viz-syntax.js` locally before committing |
| Deleting or mutating pipeline artefacts in `pipeline-state.json` directly | Can corrupt feature history | Use skills to write state; manual edits only for scaffolding |
| Bundling changes from story B into story A's PR | Makes root-cause traceability noisy; DoD evidence becomes ambiguous; violates ADR-008 | One PR per story; amend the DoR contract if scope genuinely expands |
| Committing runtime artefact churn (trace files, validation reports) in story branches | Non-functional CI side effects inflate diff noise and make PR review harder | Add generated runtime paths to `.gitignore`; do not commit `workspace/traces/` or `trace-validation-report.json` in story branches |
| Committing a new SKILL.md, `src/` module, or governance check script without a story artefact | Breaks the traceability claim the platform makes; creates BETWEEN-STORIES items with no reproducible spec. Evidenced by the 2026-04-16 artefact coverage audit (11 uncovered items, 2 HIGH-risk) | Create a story and DoR first (forward-looking) or a retrospective story using `.github/templates/retrospective-story.md` (if already committed). Use `# no-artefact: [reason]` in a governed exemption list for explicitly excluded low-risk items. |
| Required-check workflow committing back to the branch it evaluates | Fires a new `synchronize` event on every evaluation — gate re-triggers itself → infinite loop; the evaluator modifies its own evaluation target | Two-workflow pattern: evaluate on `pull_request` with `contents: read`, persist post-merge with `contents: write` on `push` to main |
| Using `[ci skip]` on a branch with required checks | Suppresses all workflow runs on that SHA, including required status reporters; the SHA is permanently stuck on "Waiting for status" with no way to recover without a new commit | Reserve `[ci skip]` for direct housekeeping commits to main where no required checks apply |
| Ad-hoc cross-cutting surface changes without a story (shadow changes) | Creates a change set with no spec, no test, no trace, and no reproducible porting path. Evidenced by the mfc.1 / Notion-calm design system delivery: design applied directly to master in 4 commits; no story spec meant distribution was hard and the pipeline couldn't trace it. | Any change to shared surface modules (`html-shell.js`, design tokens, navigation structure, shared CSS) is a story — even a small one. Use `.github/templates/retrospective-story.md` for changes already committed. |
| Merging a PR without running conflict marker scan | Cherry-pick and rebase conflict resolutions frequently leave `=======` / `>>>>>>>` tail markers after the `<<<<<<< HEAD` block is removed. These produce `SyntaxError` in the CI test suite — zero test assertions run, CI reports no results rather than failures, masking all AC evidence. Evidenced by wsm.3 PR #338. | Before every `git add` after conflict resolution: `Select-String -Pattern '<<<<<<\|======\|>>>>>>' <file>` (PowerShell) or `grep -n '<<<\|===\|>>>' <file>` (Bash). Zero results required. See D40, `copilot-instructions.md`. |
| Implementing a new journey GET consumer without verifying the full response shape | `handleGetJourneyState` has an explicit shape contract (ADR-024). Adding a new consumer (viewer, breadcrumb, turn-list) without verifying the required fields are present causes shape-assertion test failures at DoD. Evidenced by wsm.2 (6 failures) and wsm.3 (8 failures). | Before PR open: run `node tests/check-wsm*.js` locally. Fix any `turns not an array`, `stages missing`, or similar shape failures before merging. See `.github/standards/web-ui/web-ui-patterns.md`. |
| Searching only the files a story's own investigation already has open to inventory a shared UI component's render sites | A file-scoped search can correctly widen a DoR contract's touch-point count and still under-count, if a structurally identical render site exists in a file the investigation never opened. Evidenced res-s4 (2026-08-29): a DoR contract correction found 2 render sites in `journey.js`, missing a 3rd, identical one in `skills.js`, found only at final review. | `grep -rn` the component's own class/marker name across the whole repo before finalizing a DoR contract's touch points — not just the files the story's ACs already mention. See `.github/standards/web-ui/web-ui-patterns.md`. |
| Trusting a coding agent's self-reported task completion instead of verifying git/PR state directly | An agent reporting "done" or "waiting for X" does not mean `git commit`/`push`/PR-create actually happened — in the `team-identity-roles` epic, 4 of 8 coding-agent dispatches reported completion or a wait state while the actual worktree was either fully-done-but-uncommitted or still mid-implementation. Proceeding on the narrative alone risks either losing real completed work (assuming it failed) or reporting a story as shipped when it isn't. | After any dispatch reports completion, independently run `git status`/`git log` in the worktree and `gh pr list`/`gh pr view` before relying on the report. See CLAUDE.md session conventions. |
| A D37 wiring test that only asserts a function reference was assigned | Passes even when the wired implementation itself is behaviourally wrong — proves wiring occurred, not that the wired behaviour is correct. Evidenced by `team-identity-roles` tir-s1: a wiring test of this shape passed while the underlying role-resolution query ignored which person was logging in (fixed in tir-s7). | Assert an observable, differentiating outcome from the wired implementation (e.g. two different inputs produce two different, correct outputs), not just that a setter was called. See CLAUDE.md's Injectable adapter rule (D37). |
| Mocking a reused adapter's new call site with a convenient shape instead of its real response shape | A mock that returns what the *new* call site needs, rather than what the adapter's real production wiring actually returns, lets every test pass on a feature that is a complete no-op in production. Evidenced by `team-identity-roles` tir-s5: bulk-add reused an org-listing adapter as if it listed org members; the mock was person-shaped, but the real GitHub endpoint returns organization objects (fixed in tir-s8). | Before trusting a new mock for a reused adapter, read the adapter's actual production wiring code and confirm the mock's shape matches what that real call returns. See CLAUDE.md's Injectable adapter rule (D37). |
| Duplicating the same fixed sequence (e.g. pipeline stage order) as two independent hardcoded arrays in different files | The two copies can silently drift out of sync with no test catching it until the divergence causes a real bug. Evidenced 2026-07-24: `journey.js`'s local `STAGE_ORDER` (used to order resumed-session `priorArtefacts`) lists `test-plan` before `review`, while `journey-store.js`'s `STAGE_SEQUENCE` and the real per-story sequence run `review` before `test-plan` — found independently twice (dtra-s1, dspw-s1) without being scheduled as its own fix. | Define the sequence once, in one exported constant, and import it everywhere it's needed — never re-type the same ordered list in a second file. |
| Using a Bash heredoc (`cat > file << 'EOF' ... EOF`) to write content containing markdown backticks | Even with a quoted delimiter (which should disable all shell expansion), this produced garbled, cross-contaminated output in a Windows Git Bash environment and appears to have also triggered a stray `git stash` and a stray zero-byte file from a misparsed redirection — undetected until a routine `git status` check. Evidenced 2026-07-24 during kanban-epic delivery. | Use the Write tool for any file content containing backticks or other shell-special characters, regardless of heredoc delimiter quoting. If a heredoc is used anyway, verify actual file/git state immediately after. |
| Creating a new branch (`git checkout -b`) without first verifying which branch is currently checked out | An earlier `git checkout master` several tool calls back is not guaranteed to still be the current branch, especially across an interrupting message or a long detour — a new branch can silently stack on top of a different, unmerged feature branch, bundling its unmerged commits into the new branch's own PR. Evidenced 2026-07-24: `fix-forward-dspw-s1-design-skill-doc` was created while HEAD was still on `fix-forward-dtra-s1-...`, caught only via `git merge-base` after the PR's diff looked wrong. | Run `git branch --show-current` (or equivalent) immediately before every `git checkout -b`, not just before commits. |
| Classifying an AC's marker/element as NOT CSS-layout-dependent solely because its presence is DOM/markup-verifiable | "The marker element exists in the DOM" and "the marker is visually reachable without extra interaction (scrolling, clicking an overflow control) at a normal viewport" are different claims — a DoR gate that only checks the first can pass an AC that fails a real user's actual experience of it. Evidenced 2026-08-29: res-s4's DoR (`H-E2E` gate) classified its flag-marker AC as not CSS-layout-dependent on exactly this reasoning; a live browser check (run only after DoD, on operator request) found the marker was genuinely present in the DOM on all three render sites but NOT visible without horizontal scroll on a normal-width viewport on one of them — a real, if minor, discoverability gap no automated test caught. A `/definition-of-ready` process proposal for this exact gate-classification question is deferred behind an existing pending proposal on that skill (`workspace/proposals/2026-08-14-definition-of-ready-improve-proposal.md`) — this row preserves the finding until that's resolved. | When classifying an AC per CLAUDE.md's B2 rule, ask whether the marker/element renders inside a container that can overflow, truncate, or otherwise require interaction to become visible — not just whether the marker's OWN presence is DOM-verifiable. If genuinely uncertain, treat as CSS-layout-dependent (RISK-ACCEPT + manual smoke test, per B2) rather than defaulting to "not applicable." |
| Treating "the fix's own new tests pass" as proof the fix satisfies the realistic user-action sequence that motivated it | A fix that adds UI feedback for a specific interaction (click X, expect to see Y) can have its own tests pass by rendering the page FRESH, while the actual interaction (click, then look at the SAME already-loaded page) never triggers that render logic at all. These are different claims and a green test on the first does not establish the second. Evidenced 2026-08-29, res-s4: Task 5's fix (a flag marker's render logic) was correct and its own tests passed — a second round of the mandatory final cross-task review found the marker never actually appeared after the click that was supposed to produce it, because nothing re-ran the render on the already-loaded page. A `/subagent-execution` process proposal to make this an explicit final-review trace step is deferred behind an existing pending proposal on that skill (`workspace/proposals/2026-08-26-subagent-execution-precedent-verification-improve-proposal.md`) — this row preserves the finding until that's resolved. | When a fix adds UI feedback for a specific user action, trace the actual action sequence by hand (click → expect visible result on THIS page, not a fresh reload) as part of that fix's own review — not just a fresh-page-load test. |

---

## Mandatory Constraints

### Correctness
- All new governance gate logic in the viz must read at least one evidence field from `pipeline-state.json` (not stage alone)
- Any field written to `pipeline-state.json` by a skill must exist in `pipeline-state.schema.json`
- Any field read by the viz from `pipeline-state.json` must exist in `pipeline-state.schema.json`

### Self-containment
- `dashboards/pipeline-viz.html` must open and render correctly without any build step, server, or network access
- No npm `devDependencies` may be added to `dashboards/pipeline-viz.html` at runtime; pre-commit scripts may use Node.js built-ins only

### Security
- No user-supplied content is ever injected into innerHTML without sanitisation
- No credentials, tokens, or personal data in `pipeline-state.json` or any committed artefact
- The viz reads local JSON only — no external fetch calls

### Consistency
- When a skill adds or removes a pipeline stage, the `stage` enum in `pipeline-state.schema.json` is updated in the same commit
- When a governance gate is added or removed from `GOVERNANCE_GATES` in the viz, the corresponding skill's SKILL.md is reviewed to confirm the gate criteria matches the skill's actual checks

### Accessibility
- All interactive elements in the viz must be keyboard-accessible
- Colour alone must not be the only indicator of gate pass/fail/warn status (icons or labels must also be present)

---

## Active Repo-Level ADRs

| # | Status | Title | Constrains |
|---|---|---|---|
| ADR-001 | Superseded | Single-file viz, no build step | `dashboards/pipeline-viz.html` architecture (superseded by the web-ui product-sync surface, `_renderConsolidatedFeaturesSection`) |
| ADR-002 | Active | Gates must use evidence fields, not stage-proxy | All `evaluateGate()` implementations |
| ADR-003 | Active | Schema-first: fields defined before use | `pipeline-state.schema.json` evolution |
| ADR-004 | Active | `context.yml` is the single config source of truth | Skill files, viz config reading |
| ADR-005 | Active | Agent instructions format is a surface adapter concern driven by `vcs.type` | Assembly script, skill distribution |
| ADR-006 | Active | Approval-channel adapter pattern for non-engineer DoR sign-off | DoR routing workflows, state write path |
| ADR-007 | Active | EA registry surface-type mapping table — `technology.hosting` → platform surface type | EA registry resolver (p2.6), any future surface adapter consuming EA registry |
| ADR-008 | Active | DoR touch-point contract is binding at pre-merge — no silent scope bundling | All PRs, /verify-completion step, DoR contract amendment workflow |
| ADR-009 | Active | Evaluation and write-back workflows must be separate triggers with separate permission scopes | All CI/CD workflows that produce audit artefacts |
| ADR-010 | Active | CI audit records must be persisted to main post-merge, not to feature branches | assurance-gate.yml, trace-commit.yml, all future governance gates |
| ADR-011 | Active | Artefact-first: new SKILL.md files, src/ modules, governance check scripts, dashboard behavioural changes, copilot-instructions behavioural changes, and structural pipeline-state.json changes require a story artefact before or alongside the commit | All contributors; /definition-of-ready H9 check; coding agent |
| ADR-012 | Active | Platform-agnostic architecture: prefer portable, multi-VCS-compatible implementations over vendor-specific optimisations; adapters enable platform adaptation without core fragmentation | All infrastructure, registry, and audit features; Phase 3 T3M1 Q8 implementation; enterprise adapter architecture |
| ADR-013 | Active | Phase 4 enforcement architecture: shared 3-operation governance package (`resolveAndVerifySkill`, `evaluateGateAndAdvance`, `writeVerifiedTrace`) is the contract all surface adapters call — no surface adapter reimplements governance logic independently | All Phase 4 enforcement adapters (p4-enf-mcp, p4-enf-cli, and any future surface adapter); E3 implementation stories |
| ADR-phase4-enforcement | Active | Mechanism selection: which enforcement mechanism (MCP, CLI, or deferred) applies to each Phase 4 surface class | E3 enforcement stories (p4-enf-package, p4-enf-mcp, p4-enf-cli, p4-enf-schema); all surface adapters |
| ADR-015 | Active | Two-tier artefact scope model: system corpus vs feature delivery — `/modernisation-decompose` is the canonical bridge mechanism; ad-hoc cross-scope artefact sharing is not permitted | All contributors working on modernisation programmes; /modernisation-decompose skill invocations |
| ADR-018 | Active | Playwright is the E2E testing framework; specs in `tests/e2e/`; devDependency only; unit test chain (`npm test`) must not invoke Playwright; auth bypass is test-fixture-layer only (`NODE_ENV=test` guard) | All browser-facing feature stories; wuce E3/E4 subagents; DoR H-E2E gate check |
| ADR-019 | Active | Dynamic content is per-turn substitution only — the static question list governs question count, progress display, and fallback; dynamic model output replaces individual items in place and never changes the list length | All web UI skill session features (dsq and successors); any story that introduces model-generated content into a progress-counted sequence |
| ADR-022 | Active | Multi-skill journey orchestration is Option B — one session per skill stage with structured artefact handoff; Option A (single persistent session across multiple skills) is incompatible with the mfc.1 session model and must not be used | All features that orchestrate multiple skill stages through the web UI; any future guided journey or wizard flow |
| ADR-023 | Active | Handoff schema between journey stages is artefact content injection (B-iii) — prior-stage artefact file content injected as named sections; full Q&A replay (B-i) and model-synthesised summary (B-ii) are deferred | All gate-confirm handlers; `buildSystemPrompt` callers that pass `priorArtefacts`; any story that reads prior-stage context into a new session |
| ADR-024 | Active | `GET /api/journey/:id` response shape is the canonical contract for all web UI consumers — `turns`, `stages`, `completedStages`, `stage`, `ownerId`, `activeSkill` are required fields; partial shapes are forbidden | All stories that add consumers of the journey GET endpoint; `handleGetJourneyState` implementations; viewer, breadcrumb, and turn-list UI features |
| ADR-025 | Active | Multi-tenancy is enforced at the application layer — tenant_id scoping (HTTP-layer ownership/tenant guard + filesystem/session/DB namespacing by tenantId), not schema-per-tenant or database-per-tenant isolation; delivered as 6 sequenced phases (0 authz guard → 1 identity → 2 storage scoping → 3 Postgres/Redis persistence → 4 rate-limit isolation → 5 security hardening) | All multi-tenant features (wuce-multi-tenancy and successors); any story that reads/writes tenant-scoped data; retroactively formalises the decision previously mis-cited as "ADR-030" |

---

### ADR-001: Single-file viz, no build step

**Status:** Superseded (2026-11-09) — see Supersession note below
**Date:** 2026-03-22
**Decided by:** Repo owner

#### Context
The viz tool needs to be usable by anyone with a browser and a local clone — no Node, no npm install, no build step. It is a supporting tool for the pipeline, not a product.

#### Decision
`dashboards/pipeline-viz.html` is a single self-contained file. All JS, CSS, and markup are inline. No external runtime npm dependencies. No bundler (webpack, vite, esbuild).

#### Consequences
**Easier:** Zero setup to open and use. No dependency drift. No build pipeline to maintain.
**Harder / constrained:** No TypeScript, no CSS modules, no component framework. File will be long — acceptable for a tool, not a product.
**Off the table:** React, Vue, Angular. Any approach that requires `npm install` to render.

#### Revisit trigger
If the viz grows beyond ~3000 lines and maintainability is significantly impacted, introduce a simple build step that still produces a single deployable `.html` output.

#### Supersession note (2026-11-09)
`dashboards/pipeline-viz.html` is no longer this platform's single-repo delivery tracker in practice — that role is now served by the multi-tenant web-ui's product-sync surface (`_renderConsolidatedFeaturesSection`, `src/web-ui/routes/products.js:496`, inside `_renderProductView`), which pulls a connected repo's `.github/pipeline-state.json` via GitHub's API and renders health/coverage/stage/module grouping per feature. This repo is itself connected as a dogfooded product (`platform-self-registration.js`). The decision and constraints recorded above (single-file, no build step, no npm runtime deps) are still accurate as a historical record of `pipeline-state.html`'s own design and remain true of that file if it is ever opened directly — only its role as the platform's *primary* delivery-tracking surface is superseded. The file is not deleted; no story currently removes it. See `artefacts/2026-11-08-unified-reactive-proactive-visibility/decisions.md` (2026-11-09, ARCH) for the full discovery-time finding that prompted this correction.

---

### ADR-002: Governance gates must use evidence fields, not stage-proxy

**Status:** Active
**Date:** 2026-03-22
**Decided by:** Repo owner

#### Context
Early gate implementations checked only `feature.stage >= X` to infer a gate was passed. This allows false passes when a stage is manually set without running the corresponding skill.

#### Decision
Each governance gate's `evaluateGate()` function must read at least one evidence field from the story or feature in `pipeline-state.json` (e.g. `reviewStatus`, `dorStatus`, `dodStatus`). Stage-only checks are permitted as a fallback for gates where no evidence field exists yet, but must be marked with a `// TODO: replace with evidence field` comment.

#### Consequences
**Easier:** Gates accurately reflect skill execution, not just stage progression.
**Harder / constrained:** Skills must write evidence fields. Schema must define them.
**Off the table:** Pure stage-proxy gate logic for any gate that has a corresponding evidence field in the schema.

#### Revisit trigger
If the evidence field approach creates too much write overhead for skills, re-evaluate a hybrid model.

---

### ADR-003: Schema-first — fields defined before use

**Status:** Active
**Date:** 2026-03-22
**Decided by:** Repo owner

#### Context
Audit found multiple fields used by the viz and skills that are absent from `pipeline-state.schema.json`, making them invisible to validators and IDE tooling.

#### Decision
Any new field written to `pipeline-state.json` by a skill, or read by the viz, must be added to `pipeline-state.schema.json` in the same commit. Schema is the contract between skills and viz.

#### Consequences
**Easier:** IDE autocomplete, JSON validation, and audit tooling all work correctly.
**Harder / constrained:** Small additional overhead when adding new state fields.
**Off the table:** Fields used in production code (skills, viz) that are not in the schema.

#### Revisit trigger
If the schema validation tooling is replaced with something not relying on JSON Schema, re-evaluate the schema-first constraint.

---

### ADR-004: `context.yml` is the single config source of truth

**Status:** Active
**Date:** 2026-03-22
**Decided by:** Repo owner

#### Context
Governance audit found org/tool names hardcoded in skill files and the viz having its own governance config disconnected from `context.yml`. Multiple "regulated" signals existed with no bridge.

#### Decision
`.github/context.yml` is the canonical config file. Skills read it for all org-specific labels, tool integrations, compliance frameworks, and regulated-flag status. The viz reads `pipeline-state.json` for feature-level state but must not hardcode values that belong in `context.yml`. Bridges between `context.yml` and the viz state (e.g. regulated default) should be implemented via the pipeline-state write path, not by the viz fetching `context.yml` directly.

#### Consequences
**Easier:** Switching from personal to work context requires one file copy. All downstream config flows from one place.
**Harder / constrained:** Skills need a config-reading step. Viz cannot directly read `context.yml` (browser YAML parsing adds complexity).
**Off the table:** Hardcoded org names, tool URLs, or compliance framework names in skill instruction text or viz JS constants.

#### Revisit trigger
If the viz gains a server-side rendering layer, direct `context.yml` reading becomes feasible and should be adopted.

---

### ADR-005: Agent instructions format is a surface adapter concern

**Status:** Active
**Date:** 2026-04-11
**Source decision:** `artefacts/2026-04-09-skills-platform-phase1/decisions.md` — 2026-04-11 ARCH entry (Phase 1 /improve [formerly /levelup] promotion)
**Decided by:** Hamish

#### Context
The skills platform assembly script must emit agent instruction files that work across GitHub-hosted environments (GitHub Copilot, Codex) and non-GitHub environments (Bitbucket, Jenkins, Cursor, Claude Code). Two competing formats exist: `.github/copilot-instructions.md` (GitHub-specific) and `AGENTS.md` (vendor-neutral, Linux Foundation AAIF standard). A hardcoded output path breaks distribution to non-GitHub inner loop tooling.

#### Decision
Agent instructions file format is an adapter concern resolved by `context.yml`, not a fixed platform output. The assembly script emits `.github/copilot-instructions.md` when `vcs.type` is `github`, and `AGENTS.md` otherwise. Content is identical across formats. `AGENTS.md` is the vendor-neutral standard and any compliant inner loop tooling can consume it.

#### Consequences
**Easier:** Enterprise fleet distribution works without per-platform forks. Inner loop tooling can be swapped without changing skill content.
**Harder / constrained:** Assembly script must branch on `vcs.type`. The `context.yml` schema must expose an `agent_instructions.format` field (or derive it from `vcs.type`).
**Off the table:** Hardcoding `.github/copilot-instructions.md` as the sole assembly output path.

#### Revisit trigger
At Phase 2 p1.1-equivalent story (distribution mechanism) — implement the `agent_instructions.format` adapter in `context.yml` and update the assembly script to branch on `vcs.type`.

---

### ADR-006: Approval-channel adapter pattern for DoR sign-off

**Status:** Active
**Date:** 2026-04-12
**Source decision:** `artefacts/2026-04-11-skills-platform-phase2/decisions.md` — W3-p2.8 resolution entry
**Decided by:** Hamish

#### Context
DoR sign-off must work for non-engineer approvers outside the IDE. Channel-specific implementations (GitHub issue comments, Jira approvals, Confluence workflows, chat commands) should not require rewriting the core DoR state contract.

#### Decision
Adopt an approval-channel adapter pattern. Channel wiring is selected from `.github/context.yml` and implemented in channel-specific adapters. The core write contract remains channel-agnostic and updates `pipeline-state.json` evidence fields (`dorStatus`, `dorApprover`, `dorChannel`). Phase 2 reference path is `approval_channel: github-issue` with `/approve-dor` event handling.

#### Consequences
**Easier:** Add or swap approval channels without changing skill logic or state schema shape.
**Harder / constrained:** Adapter implementations must preserve the same state contract and audit fields across channels.
**Off the table:** Hardcoding one approval channel into DoR skills or workflow logic.

#### Revisit trigger
When adding a new approval surface, verify the adapter preserves the same evidence fields and audit semantics before enabling it in `context.yml`.

---

### ADR-007: EA registry surface-type mapping table

**Status:** Active
**Date:** 2026-04-12
**Source decision:** `artefacts/2026-04-11-skills-platform-phase2/decisions.md` — RESOLUTION-ASSUMPTION-02 (confirmed from live `heymishy/ea-registry` schema)
**Decided by:** Hamish

#### Context
The skills-platform surface adapter resolver (p2.6) requires a mapping from EA registry application fields to platform surface type identifiers. The initial assumption was a single `surfaceType` field. Live schema inspection revealed this field does not exist. The correct source is `technology.hosting`.

#### Decision
EA registry surface type is derived from `technology.hosting` via a fixed mapping table:
- `saas` → `saas-api` (default; `saas-gui` and `m365-admin` specified via `context.yml adapter_override`)
- `cloud` → `iac`
- `on-prem` → `manual`
- `hybrid` → context-dependent (falls back to `context.yml` override or returns an error)

No `surfaceType` field exists in the EA registry schema. Any resolver consuming the EA registry must use `technology.hosting` and this mapping, not a direct field read.

#### Consequences
**Easier:** Mapping is explicit and testable with a fixture.
**Harder / constrained:** Adding a new surface type requires updating this mapping table and the EA registry `technology.hosting` enum negotiation.
**Off the table:** Direct field reads like `application.surfaceType` — this field does not exist.

#### Revisit trigger
If the EA registry schema adds a dedicated surface-type field in a future version, migrate to direct field read and retire this mapping table.

---

### ADR-008: DOr touch-point contract is binding at pre-merge

**Status:** Active
**Date:** 2026-04-12
**Source finding:** `artefacts/2026-04-11-skills-platform-phase2/dod/p2.1-definition-skill-improvements-dod.md` — DoD Observation #1 (contract drift); `dod/p2.5b-saas-gui-m365-manual-adapters-dod.md` — Scope Deviation (multi-story contamination)
**Decided by:** Hamish

#### Context
Two Phase 2 PRs shipped files outside the DoR contract touch-point list: p2.1 included test-harness files not named in the contract; p2.5b bundled unrelated p2.11 implementation. Both PRs satisfied their ACs, but the scope deviations introduced traceability noise and made root-cause analysis harder.

#### Decision
The DoR contract touch-point list is binding at pre-merge review. PRs must not include changes to files not named in the DoR contract. When additional scope is identified as genuinely necessary, the DoR contract must be amended before merge — not silently included. The /verify-completion step must check that all changed files are in the contract before declaring a PR ready.

#### Consequences
**Easier:** Scope deviations are caught at review, not documented post-merge in DoD artefacts.
**Harder / constrained:** Operator must amend the DoR contract (a 5-minute edit) rather than bundling silent scope.
**Off the table:** Accepting "ACs satisfied, scope violations noted" as the normal pattern.

#### Revisit trigger
If the DoR contract proves too granular for fast-moving stories, introduce a tiered contract model (declared files + an allowed-extras list).

---

### ADR-009: Evaluation and write-back workflows must be separate triggers with separate permission scopes

**Status:** Active
**Date:** 2026-04-13
**Source finding:** `workspace/learnings.md` — feat/repo-tidy architectural fix learnings (2026-04-13)
**Decided by:** Hamish

#### Context
`assurance-gate.yml` combined evaluation (checking pipeline artefacts) and write-back (committing the trace record to the feature branch) in a single workflow triggered on `pull_request`. When the workflow committed back to the branch, GitHub generated a new `synchronize` event, which re-triggered the same workflow — producing an infinite loop. The root cause was not the commit itself but the structural conflation of evaluation and write-back roles within a single permission scope and trigger event.

#### Decision
Evaluation workflows receive `contents: read` only and fire on `pull_request`. They may upload artifacts (using `actions/upload-artifact`) and post comments, but must never commit to the branch. Write-back workflows receive `contents: write` and fire on `push` to `main` (post-merge). They download the uploaded artifact and commit it to the permanent audit record on the default branch. The two workflows must be separate YAML files with non-overlapping trigger events and permission grants.

#### Consequences
**Easier:** Infinite loop is structurally impossible — the evaluator cannot trigger itself. Maker/checker independence is enforced by permission scope, not convention. Clear audit separation: gate output is immutable post-evaluation; the write-back is a separate, auditable action.
**Harder / constrained:** Two workflow files required per gate instead of one. The artifact handoff introduces a timing dependency (the write-back workflow must wait for the artifact to be available). Runtime artefacts reach `workspace/traces/` only after PR merge, not during the branch review period.
**Off the table:** Single workflow that both evaluates a PR and commits back to that PR's branch.

#### Revisit trigger
If GitHub Actions introduces a native mechanism to safely commit audit records from within a `pull_request` workflow without triggering `synchronize`, re-evaluate whether the two-workflow split is still necessary.

---

### ADR-010: CI audit records must be persisted to main post-merge, not to feature branches

**Status:** Active
**Date:** 2026-04-13
**Source finding:** `workspace/learnings.md` — feat/repo-tidy architectural fix learnings (2026-04-13)
**Decided by:** Hamish

#### Context
The original `assurance-gate.yml` committed trace files to the feature branch. Feature branches are ephemeral — they are deleted after PR merge. A trace record written only to a branch may be lost when the branch is pruned. More importantly, `master` is the canonical permanent ledger; audit records on feature branches are second-class citizens that cannot be reliably queried from the main history.

#### Decision
All CI audit records (assurance gate traces, validation reports, verification artefacts) are committed to `main` post-merge by a dedicated write-back workflow. The evaluation workflow uploads the record as a GitHub Actions artifact during the PR phase. The write-back workflow, triggered by `push` to `main`, downloads the artifact and commits it to `workspace/traces/`. Feature branches never receive audit commits.

#### Consequences
**Easier:** Audit records live in main history permanently. They survive branch deletion. They can be queried chronologically from `workspace/traces/`. The trace commit does not appear in PR diffs.
**Harder / constrained:** A short window exists between PR merge and trace commit where the trace is in GitHub Actions artifact storage but not yet in `workspace/traces/`. The write-back workflow must use `[ci skip]` (or equivalent) so its commit does not itself trigger required checks on main.
**Off the table:** Committing audit artefacts to feature branches. Writing `workspace/traces/` files from within PR evaluation workflows.

#### Revisit trigger
If the two-workflow artifact handoff proves unreliable at scale (e.g. artifact expiry before write-back runs), consider alternative persistence mechanisms (e.g. writing directly to a separate audit branch or using GitHub Releases as an artifact store).

---

### ADR-011: Artefact-first — new skills, modules, governance scripts, dashboard logic, instructions, and structural state changes require a story artefact

**Status:** Active
**Date:** 2026-04-18 (scope extended from 2026-04-16 original)
**Source finding:** `workspace/retrospective-audit-2026-04-16.md` — Finding 2 (11 BETWEEN-STORIES items, 2 HIGH-risk); `workspace/learnings.md` D8 — empty-PR pattern caused by agent context budget exhaustion from oversized pipeline-state.json
**Decided by:** Hamish

#### Context
The retrospective artefact coverage audit (2026-04-16) found that 45% of post-pipeline CHANGELOG items had no covering story — including two HIGH-risk functional primitives (the `/estimate` and `/issue-dispatch` skills) added directly between story cycles. The platform's core traceability claim — that every behavioural change has a discoverable chain from problem statement to tested implementation — was violated for these items. The root cause was the absence of a structural constraint that made the violation visible before commit.

**2026-04-18 scope extension:** The D8 learning (empty-PR pattern) revealed that the original ADR-011 scope was too narrow. Dashboard behavioural changes (`dashboards/*.js`, `dashboards/*.html` logic), copilot-instructions.md behavioural changes, and structural changes to `pipeline-state.json` (schema evolution, file splitting, archive mechanisms) all change the rules by which agents and operators work, and all carry the same risk of silent divergence between codebase-as-delivered and codebase-as-specified. Data-only updates to dashboard static arrays (story phase/state changes reflecting pipeline-state.json) and pipeline bookkeeping updates (stage transitions, metric signals) remain exempt.

#### Decision
Any new or behaviourally modified file in the following categories committed to master must have a corresponding story artefact (discovery → benefit-metric → story → test-plan → DoR) committed to `artefacts/` before or alongside the implementation:

1. **SKILL.md files** under `.github/skills/`
2. **Modules** under `src/`
3. **Governance check scripts** under `tests/` or `scripts/`
4. **Dashboard behavioural changes** — new JS logic, new rendering functions, structural changes to `dashboards/pipeline-viz.html` or `dashboards/*.js` (NOT data-only updates to static arrays reflecting pipeline state)
5. **copilot-instructions.md behavioural changes** — new rules, guardrail additions, or workflow modifications that change agent behaviour (NOT typo fixes or clarifications of existing intent)
6. **Structural pipeline-state.json changes** — schema evolution, file splitting, archive mechanisms, new top-level fields (NOT pipeline bookkeeping: stage transitions, metric signals, dispatch records)

**Exemptions** (do not require a full artefact chain):
- Documentation-only changes (README, CHANGELOG, `workspace/` notes)
- Typo or configuration fixes that make no behavioural difference
- Changes explicitly recorded in the governed exemption register (`# no-artefact: [reason]` marker in the affected file)

**Retrospective path:** For work already committed without a chain, use `.github/templates/retrospective-story.md` to create a lightweight retrospective story. Retrospective stories close the traceability gap without requiring a full pre-implementation chain.

#### Consequences
**Easier:** Future audits will not find BETWEEN-STORIES items for functional primitives. The traceability claim the platform makes is substantiated by its own delivery history.
**Harder / constrained:** Lightweight between-cycle improvements (a quick skill tweak, a one-line script addition) now require at minimum a retrospective story to stay in compliance. This adds modest overhead for small improvements.
**Off the table:** Committing a new SKILL.md, `src/` module, or governance check script to master without either (a) a pre-existing story artefact or (b) a simultaneous retrospective story commit.

#### H9 enforcement
`/definition-of-ready` H9 (Architecture Constraints) checks that new SKILL.md and script additions referenced by a story do not already exist on master without a story artefact. Any violation is a H9 finding. The coding agent must read this ADR at DoR time and confirm compliance.

#### Revisit trigger
If a `check-artefact-coverage.js` CI governance gate is implemented (Phase 3 exit criterion — proposed in `workspace/retrospective-audit-2026-04-16.md` Finding 5, Prevention mechanism 3), this ADR transitions from a voluntary constraint to a CI-enforced constraint. Re-evaluate the exemption register mechanism at that point.

---

### ADR-012: Platform-agnostic architecture via adapters

**Status:** Active
**Date:** 2026-04-19
**Decided by:** Operator
**Triggered by:** ASSUMPTION-02 (T3M1 Q8 tamper-evidence registry implementation choice); Phase 3 MVP scope

#### Context
Phase 3 must implement a tamper-evidence registry for T3M1 Q8 (audit-readiness). Two options existed:

**Option A:** GitHub Artifact Attestation with OIDC-signed workflow identity. Fast, GitHub-native, cryptographically strong. Limitation: only works on GitHub Actions. Requires OIDC token support.

**Option B:** Read-only registry repository. Portable across GitHub, Bitbucket, GitLab, and any Git host. Append-only, immutable by design. Requires second repository; slower to query. Limitation: no cryptographic attestation layer.

The platform's founding principle (ADR-003, ADR-004, ADR-006) is platform neutrality: the pipeline operates across GitHub, Bitbucket, GitLab, and on-premise Git without code fragmentation. Adapters — modular interfaces keyed on `context.yml` settings — allow the core platform to remain Git-host-agnostic while supporting host-specific optimizations.

#### Decision
**Choose Option B (portable read-only registry).** The T3M1 Q8 implementation must not introduce GitHub-specific dependencies. The registry is a portable Git-based append-only store, not a GitHub Actions primitive. When an enterprise adopter targets Bitbucket or on-premise Git, the same registry implementation works without core changes.

The platform architecture commits to this posture: core infrastructure (gates, traces, registries, audit artefacts) uses portable primitives; host-specific optimizations (OIDC-signed attestation, GitHub Checks API integration, Bitbucket Deployment environments) land in adapter implementations, not the core platform code.

#### Consequences
**Easier:** Portable implementation from day one. No future migration cost if tooling changes. Enterprise adoption blocked only by adapter availability, not core incompatibility. Consistent mental model: all enterprise adapters follow the same pattern (`context.yml` → adapter selection → adapter-specific logic).

**Harder / constrained:** No GitHub-native optimizations (OIDC attestation, direct GitHub API trust anchors). The registry is slower to query than a database. Tamper-evidence relies on immutability-by-design (append-only storage, no write access granted to agents) rather than cryptographic proof.

**Off the table:** Assuming a default GitHub-Actions-only implementation and adding adapters "later" (deferral creates de facto GitHub-first expectations in the core code). Fragmented core implementations that differ between VCS hosts.

#### Alternatives considered
**Option A (GitHub OIDC attestation):** Rejected because it blocks Bitbucket and on-premise Git environments, contradicting ADR-003.

**Hybrid approach:** Use Option B now, add OIDC verification via an adapter layer on GitHub. Rejected because it adds complexity without solving the core problem — the registry still needs to be portable.

#### Implications on Phase 3 and Phase 4
- **T3M1 Q8 implementation (Phase 3):** Read-only registry repository. Delivery agents have no write access. Audit records committed post-merge by a dedicated workflow. Immutability enforced by access control and branch protection rules, not cryptography.
- **Enterprise adapters (Phase 3, Priority 8):** Teams and Jira adapters confirmed as minimum viable set. Both use portable auth mechanisms (OAuth, PAT) — no GitHub Checks API dependencies.
- **OIDC verification (Phase 4 or later):** If GitHub enterprises require attestation, a GitHub-specific adapter can optionally verify OIDC tokens against the registry. This is host-specific logic in an adapter, not platform core.
- **Cross-VCS trace aggregation (Phase 3, Priority 7):** Git-based, works identically on GitHub, Bitbucket, GitLab. Scheduled CI job aggregates `workspace/traces/` JSONL across squads into a shared `platform/traces/` partition.

#### Revisit trigger
If a future enterprise adopter requires cryptographic attestation and OIDC is not available in their environment (e.g. self-hosted Git without OIDC support), re-evaluate whether a time-stamping service or blockchain-based immutability service becomes necessary. The decision to remain portable supersedes any individual adopter's attestation preference unless the preference is universal.

---

### ADR-013: Phase 4 enforcement architecture — shared governance package as surface-adapter contract

**Status:** Active
**Date:** 2026-04-20
**Decided by:** Operator (heymishy)
**Triggered by:** Spike A (PROCEED), Spike B1 (PROCEED — MCP/VS Code surface), Spike B2 (PROCEED — CLI/regulated surface); all three verdicts confirmed this pattern before E3 stories begin implementation.

#### Context
Phase 4 must add per-invocation skill fidelity enforcement (P1–P4 properties) to at least two surface classes: interactive operator surfaces (VS Code / Claude Code via MCP) and regulated / CI surfaces (CLI). A naive approach would implement governance logic (hash verification, gate evaluation, trace writing) independently in each surface adapter. This would produce duplicated logic, divergent audit trails, and independent maintenance burdens.

Spike A investigated whether governance logic could be extracted into a shared package. Verdict: PROCEED. Spike B1 validated that the MCP surface adapter can call the 3-operation package contract without modification. Spike B2 validated that the CLI surface adapter can call the same 3-operation contract at three enforcement seams.

The 3-operation contract established by Spike A is:
- `resolveAndVerifySkill(skillName, skillsDir, expectedHash)` → hash verification at envelope-build time; returns `{ exists, path, content, hash, hashValid }`; a `hashValid: false` result is a hard abort (C5)
- `evaluateGateAndAdvance(feature, stories, gateId, proposedStateUpdate, pipelineState)` → gate evaluation before state transition; `newState: null` on gate failure prevents partial advancement
- `writeVerifiedTrace(executionData, artefactChain)` → chain-validated trace emission before the independent assurance gate re-verifies; `written: false` if chain is incomplete

#### Decision
The shared governance enforcement package — implementing the 3-operation contract — is the boundary between surface-specific adapter code and platform governance logic. No surface adapter implements hash verification, gate evaluation, or trace chain validation independently. Every surface adapter (MCP, CLI, and any future surface) calls into the shared package at the three enforcement seams. The package is the owner of the governance contract; adapters are the owners of the seam (envelope format, command vocabulary, surface-specific integration points).

#### Consequences
**Easier:** Single implementation of governance logic. Audit trail consistency across surfaces. Changes to governance policy (e.g. hash algorithm upgrade, gate schema evolution) land in one place. New surface adapters have a tested, documented contract to call.
**Harder / constrained:** The shared package must be stable before E3 implementation stories begin. A breaking change to the 3-operation interface requires coordinated updates to all surface adapters.
**Off the table:** Surface-specific reimplementations of hash verification, gate evaluation, or trace chain validation. A surface adapter that evaluates its own gate outcome without calling `evaluateGateAndAdvance`. A surface adapter that emits a trace without calling `writeVerifiedTrace`.

#### Scope note — P2/P4 PARTIAL for Mode 1 surfaces
Spike B1 (MCP/VS Code) found P2 (context injection exclusivity) PARTIAL for interactive mode: the enforcement tool delivers skill content correctly, but ambient workspace access is not structurally blocked. Spike B2 (CLI) found P2 and P4 both PARTIAL for Mode 1 (human-driven interactive): the envelope is assembled correctly but the agent's ambient session is not constrained after envelope handoff.

These PARTIAL findings are consistent and expected for interactive surface modes. They are not REDESIGN triggers for this ADR. The resolution path is Mode 2 (headless subprocess for CLI) and skill-file isolation (for MCP). Each E3 implementation story carries an explicit AC for its P2 closure approach. The ADR stands: the shared package contract is correct and complete; the P2/P4 closure is a per-surface implementation concern.

#### Alternatives considered
**A — Independent per-surface implementations:** Each surface adapter reimplements hash verification, gate evaluation, and trace writing. Rejected: duplicated governance logic with divergent behaviour risk; audit trail inconsistency; maintenance overhead scales with surface count.

**B — Single monolithic enforcement layer, no adapters:** One enforcement runtime that all surfaces invoke remotely. Rejected: violates C11 (no persistent hosted runtime); conflicts with the platform's non-fork distribution model.

**C — Defer until E3:** Begin E3 implementation without a defined shared contract; extract the package post-implementation. Rejected: Spikes A/B1/B2 exist precisely to define the contract before implementation begins; deferred extraction produces guaranteed rework.

#### Revisit trigger
If the 3-operation interface proves too coarse-grained for a future surface type (e.g. a surface that requires streaming trace emission or partial hash verification), re-evaluate whether the contract needs extension or whether a sub-contract pattern is more appropriate. Any extension to the 3-operation interface requires a spike before E4 (or the equivalent future phase) implementation stories can use it.

---

### ADR-014: Sidecar directory as the distribution boundary for skills files

**Status:** Active
**Date:** 2026-04-20
**Decided by:** Operator (heymishy)
**Triggered by:** Spike C (sidecar distribution feasibility — PROCEED), E2 distribution model stories delivered (8 stories, 27/27 registry tests).

#### Context
Phase 4 distribution (E2) needed a mechanism to deliver skill files to consumer repositories without requiring consumers to fork the platform repo or commit generated files into their repository's tracked history on every update.

Three distribution boundary options were evaluated during Spike C:
1. **Fork model** — consumer forks `heymishy/skills-repo`; merge upstream periodically. Simple but violates C1 (non-fork consumer requirement) and produces N diverging skill copies with no reliable upgrade path.
2. **Flat file copy into tracked repo** — skill files copied directly into consumer `.github/skills/` on each sync; committed to the consumer repo. Maximal visibility but zero-commit install is not achievable; every update produces a commit diff.
3. **Sidecar directory (`.skills-repo/`)** — a gitignored subdirectory at consumer repo root; files fetched and pinned here; consumer repo tracks only the `skills-lock.json` pointer. Consumer never commits skill file content; only the lockfile (pinned ref + hashes) enters tracked history.

#### Decision
The `.skills-repo/` sidecar directory is the authoritative distribution boundary for all skills files delivered to consumer repositories. Sidecar properties:
- Created at `init`; path is always `<consumer-repo-root>/.skills-repo/`.
- Appended to consumer `.gitignore` at `init` if not already present. The install module MUST check before appending to prevent duplicate entries.
- Contains only content sourced from the authoritative upstream (`skills_upstream.repo` in consumer `context.yml`). Consumers must not manually edit sidecar files — edits are overwritten on the next `upgrade` run.
- The `skills-lock.json` file at repo root (tracked) is the consumer's durable pointer to the sidecar content. It contains: `skillsRepoVersion`, `pinnedRef`, `upstream`, `installedAt`, `previousPinnedRef` (audit trail). It does NOT contain skill file content.
- All hash verification (`verifyLockfile`) re-computes SHA-256 from current sidecar file content and compares against the hash in `skills-lock.json`. Sidecar tamper is detected structurally, not by git diff.

#### Consequences
**Easier:** Zero-commit install by default. Consumers can upgrade skills without polluting their commit history. Hash verification is local and does not require network access after install. Consumer `context.yml` and `pipeline-state.json` are not touched by the distribution mechanism (permanent exclusion list enforced by CLI).

**Harder / constrained:** Sidecar files are not version-controlled in the consumer repo. If the sidecar is deleted or corrupted, a `skills-repo init` re-run is required. The lockfile pointer must always agree with sidecar content — drift is a hard verification failure.

**Off the table:** Distribution mechanisms that require the consumer to commit skill file content (violates zero-commit default). Distribution mechanisms that require a fork (violates C1). Writing to consumer `context.yml` or `pipeline-state.json` during install or upgrade (permanent exclusions).

#### Revisit triggers
- If a consumer requires hermetic offline operation (no git fetch), evaluate a bundle-based variant where the sidecar is pre-populated from a tarball instead of a git clone. The sidecar boundary is the same; only the population mechanism changes.
- If `skills-lock.json` needs to move (e.g. into a `.github/` subdirectory), this ADR must be updated and the `upgrade.js` lockfile-location search logic updated at the same time.

---

### ADR-phase4-enforcement: Mechanism selection — which enforcement mechanism applies to each surface class

**Status:** Active
**Date:** 2026-04-20
**Decided by:** Operator (heymishy)
**Triggered by:** Spike A (PROCEED — shared governance package feasibility), Spike B1 (PROCEED — MCP for VS Code / Claude Code interactive surface), Spike B2 (PROCEED — CLI for regulated / CI surface); three PROCEED verdicts enable mechanism selection before E3 implementation stories begin.

#### Context
Phase 4 adds per-invocation skill fidelity enforcement (P1–P4 properties) across multiple operator surface classes. ADR-013 established the shared 3-operation governance package as the contract all surface adapters call. This ADR records which enforcement mechanism is selected for each surface class so that E3 implementation stories have an unambiguous mandate.

Four surface classes must be addressed:

1. **Interactive operator surfaces** — VS Code / Claude Code and equivalent interactive environments consuming skills via MCP tools.
2. **Regulated / CI surfaces** — headless CI pipelines and regulated environments consuming skills via CLI.
3. **Chat-native progressive surfaces** — Copilot Chat and equivalent chat-native environments where skill delivery occurs through a conversational interface.
4. **Non-git-native surfaces** — Teams, Confluence, and equivalent non-git-native or messaging-based environments where skills surface through a bot or plugin layer.

Spike A confirmed the 3-operation package design is sound. Spike B1 validated MCP transport for the VS Code / Claude Code interactive surface. Spike B2 validated CLI enforcement at three seams for the regulated / CI surface. Spike D (non-git-native surface feasibility) has not yet returned a verdict.

#### Options considered
**Option A — MCP for all four surface classes:** Apply MCP transport uniformly. Rejected: CI/headless environments and non-git-native surfaces cannot reliably spawn an MCP subprocess. Chat-native progressive surfaces (Copilot Chat) use a different tool invocation model that has not been evaluated in a spike.

**Option B — CLI for all four surface classes:** Apply CLI enforcement uniformly. Rejected: interactive operator surfaces already invoke governance through MCP tool calls; requiring a CLI subprocess inside an MCP tool handler duplicates the enforcement seam without benefit.

**Option C — Mechanism per surface class (selected):** Select the most architecturally appropriate mechanism for each surface class based on spike evidence. Deferred surfaces require a PROCEED spike verdict before an E3 story targets them. Produces the cleanest seam definition per surface and avoids speculative implementation.

**Option D — Defer all mechanism decisions until E3 begins:** Begin E3 without upfront mechanism selection. Rejected: Spikes A, B1, and B2 exist precisely to produce this decision before E3; deferral discards the spike investment.

#### Decision
The mechanism for each surface class is:

1. **VS Code / Claude Code interactive → MCP (stdio-transport enforcement tool).** Spike B1 verdict: PROCEED. The MCP enforcement tool calls the 3-operation package at envelope-build time. P2 ambient bypass remains PARTIAL for interactive mode; the resolution path (skill-file isolation) is an explicit AC in the p4-enf-mcp story.

2. **Regulated / CI headless → CLI (command-line enforcement wrapper, Mode 1 declarative + Mode 2 headless subprocess).** Spike B2 verdict: PROCEED. The CLI wrapper calls the 3-operation package at three seams (envelope-build, gate-check, trace-write). P2 and P4 are PARTIAL for Mode 1; Mode 2 headless subprocess is the closure path and an explicit AC in the p4-enf-cli story.

3. **Chat-native progressive (Copilot Chat) → Deferred.** No spike has evaluated the Copilot Chat surface specifically. Spike B1 validated MCP for VS Code / Claude Code; Copilot Chat operates with a different tool invocation model that has not been confirmed as MCP-compatible without modification. Reason for deferral: no PROCEED spike verdict for this surface class. Revisit trigger: a dedicated Copilot Chat / chat-native progressive spike returning PROCEED before any E3 story targets this surface.

4. **Non-git-native (Teams, Confluence) → Stateless bot module pattern (Teams bot library).** Spike D verdict: PROCEED. E4 (non-technical access epic) delivered 5 stories (102/102 assertions) confirming C7 (0 violations across all prototype turns) and C11 (stateless handler, no persistent runtime). The Teams bot module (`bot-handler.js`, `bot-approval-router.js`, `standards-injector.js`, `artefact-assembler.js`, `ci-reporter.js`) is invoked per-message; all session state is passed in and returned; no module-level mutable state. The `AWAITING_RESPONSE` state lock makes Type B violations (advance-without-answer) structurally impossible. See ADR-014-addendum in decisions.md (spike-d entry) for the full mechanism rationale.

#### Addendum — 2026-04-20 (Spike D PROCEED, E4 shipped)
Spike D returned PROCEED. E4 (non-technical access) is now complete — all 5 stories delivered and 102 assertions passing. The "Non-git-native surfaces → Deferred" status is superseded. The Teams bot stateless module pattern is confirmed as the mechanism for non-git-native surfaces. Chat-native progressive (Copilot Chat) remains the one deferred surface class.

#### Consequences
**Easier:** E3 and E4 implementation stories all have unambiguous mechanism targets. No mechanism debate deferred to implementation time. Deferred surfaces (Copilot Chat only, post-E4) generate Phase 5 story requirements rather than Phase 4 technical debt.

**Harder / constrained:** One of four surface classes remains deferred. Chat-native progressive (Copilot Chat) surfaces are not covered by Phase 4 enforcement. Operators on these surfaces will not have P1–P4 enforcement until a later phase delivers it. Non-git-native surfaces (Teams) ARE now covered by E4.

**Off the table:** Implementing enforcement for Copilot Chat (chat-native progressive) surfaces without a preceding PROCEED spike verdict. Selecting a mechanism for any surface class not backed by spike evidence.

#### Revisit triggers
- **Spike D verdict:** RESOLVED — Spike D returned PROCEED 2026-04-20. Non-git-native surface (Teams) is now implemented via the stateless bot module pattern.
- **Chat-native progressive spike:** A dedicated spike targeting Copilot Chat must return PROCEED before this surface class receives an E3/E5 story.
- **Phase 5 planning:** If Copilot Chat spike returns PROCEED at Phase 5 planning, an ADR addendum for that class supersedes the "deferred" status recorded here.
- **MCP specification evolution:** If the MCP specification adds structural ambient context isolation (resolving the P2 PARTIAL for interactive surfaces), re-evaluate the p4-enf-mcp skill-file isolation approach.

---

### ADR-015: Two-tier artefact scope model — system corpus vs feature delivery

**Status:** Active
**Decided:** 2026-04-22
**Decided by:** Operator (heymishy)
**Triggered by:** `/modernisation-decompose` skill design — the skill must bridge two distinct artefact scopes (system-level corpus analysis and feature-level delivery artefacts) without polluting either.

#### Context

Legacy modernisation work produces two fundamentally different classes of artefact. The first is **corpus-level artefacts** — system-wide analysis outputs (reverse-engineering reports, module boundary maps, uncertainty inventories) that describe the target system as a whole and outlive any single feature delivery cycle. The second is **feature-level artefacts** — story chains, test plans, and delivery evidence scoped to a specific bounded change, stored under `artefacts/[feature-slug]/` and governed by the artefact-first rule (ADR-011).

Without an explicit scope boundary these two classes blur: corpus artefacts get committed into feature folders (polluting the trace chain), or feature deliverables reference corpus state that has changed since the feature was scoped (breaking traceability). Teams have historically tried to bridge these scopes ad hoc — copying files across directories, embedding corpus snippets in story ACs, or duplicating analysis work per feature.

#### Decision

The two artefact scopes are formally separated. Corpus-level artefacts live in `artefacts/[system-slug]/` (e.g. `reverse-engineering-report.md`, `corpus-state.md`, `candidate-features.md`). Feature-level artefacts live in `artefacts/[feature-slug]/` under the standard pipeline structure. The `/modernisation-decompose` skill is the **canonical and only authorised bridge mechanism** between these two scopes. It reads corpus state, selects a bounded scope of work, and writes the output as a feature-level `candidate-features.md` that the standard pipeline (discovery → definition → coding loop) can consume. No other mechanism for moving artefacts or context between the two scopes is permitted.

#### Consequences

**Easier:** Corpus analysis is stable across multiple feature cycles — teams are not forced to re-run system-wide analysis for each feature. Feature chains remain self-contained and traceable. The `/modernisation-decompose` skill provides a single auditable entry point for every corpus-to-feature transition.

**Harder / constrained:** Any corpus update (new modules discovered, uncertainty resolved) must be reflected in `corpus-state.md` before the next `/modernisation-decompose` invocation. A feature that depends on corpus state must re-invoke `/modernisation-decompose` if the corpus changes materially during delivery — it cannot silently inherit an outdated snapshot.

**Off the table:** Ad-hoc cross-scope artefact sharing — copying corpus files into feature folders, referencing corpus paths directly from story ACs, or writing feature deliverables into the corpus directory — is a violation of this ADR. If a legitimate cross-scope operation is identified that `/modernisation-decompose` cannot handle, an addendum to this ADR is required before implementation.

#### Revisit triggers

- If the corpus scope needs to be subdivided (e.g. per-bounded-context corpus directories), this ADR must be updated to specify the directory naming convention and the `/modernisation-decompose` path resolution rules.
- If a second bridge skill is introduced (e.g. `/modernisation-validate` that reads feature outcomes back into corpus state), this ADR must be extended to cover the reverse direction and the conditions under which it is safe to invoke.

---

## Operating Posture

### Solo operator / W4 RISK-ACCEPT posture

This repository is operated by a single engineer. The following posture applies to all delivery within this context and is applied uniformly — it is not a per-story judgment:

- **W4 RISK-ACCEPT is the standard posture.** The W4 warning (no second reviewer) is acknowledged and risk-accepted for every story in every phase. No individual story decision entry is required beyond the first W4 log per feature.
- **The single-operator constraint is a feature context, not an exception.** Skills and DoR checklists should treat W4 as expected, not flagged.
- **Human oversight level defaults to High.** Not because complexity demands it, but because the operator is also the reviewer and final approver — the oversight is implicit in the operating model.

**If the operating context changes** (second operator onboards, regulated enterprise adoption), this section must be updated and W4 handling revisited before the next feature begins.

---

## Guardrails Registry

<!--
  GUARDRAILS_REGISTRY — Machine-parseable guardrail index.
  
  This block is read by:
  - dashboards/pipeline-viz.html (Guardrails Compliance sub-panel in governance view)
  - /review skill (Category E checklist)
  - /definition-of-ready (H9 guardrail compliance check)
  - /trace (architecture compliance check)
  
  Each guardrail has a unique ID, category, and short label.
  Skills evaluate each applicable guardrail and write the result to
  feature.guardrails[] in pipeline-state.json.
  
  Categories:
    mandatory-constraint  — from Mandatory Constraints section above
    adr                   — from Active Repo-Level ADRs above
    pattern               — from Approved Patterns above
    anti-pattern          — from Anti-Patterns above
  
  NFR and compliance-framework items are NOT listed here — they come from
  artefacts/[feature]/nfr-profile.md and config.governance.complianceFrameworks
  respectively, and are added dynamically per feature.
  
  Format: YAML block fenced with ```yaml guardrails-registry / ```.
  The viz parses this block from the fetched .md file at runtime.
  
  IMPORTANT: Keep this registry in sync with the prose sections above.
  When you add a new mandatory constraint, ADR, pattern, or anti-pattern
  to the prose sections, add a matching entry here. When you remove or
  supersede one, remove or update the entry here. If this block is stale,
  the Guardrails Compliance Matrix in the pipeline visualiser will not
  reflect the actual guardrails in effect.
  
  The /trace skill can flag mismatches as LOW findings (e.g. an ADR-NNN
  in the ADR table with no matching id: ADR-NNN in this block).
-->

```yaml guardrails-registry
- id: MC-SEC-01
  category: mandatory-constraint
  label: "No user-supplied content in innerHTML without sanitisation"
  section: Security

- id: MC-SEC-02
  category: mandatory-constraint
  label: "No credentials, tokens, or personal data in committed files"
  section: Security

- id: MC-SEC-03
  category: mandatory-constraint
  label: "Viz reads local JSON only — no external fetch calls"
  section: Security

- id: MC-CORRECT-01
  category: mandatory-constraint
  label: "Gate logic reads evidence fields from pipeline-state.json (not stage alone)"
  section: Correctness

- id: MC-CORRECT-02
  category: mandatory-constraint
  label: "Fields written to pipeline-state.json must exist in schema"
  section: Correctness

- id: MC-CORRECT-03
  category: mandatory-constraint
  label: "Fields read by viz from pipeline-state.json must exist in schema"
  section: Correctness

- id: MC-SELF-01
  category: mandatory-constraint
  label: "dashboards/pipeline-viz.html renders without build step, server, or network"
  section: Self-containment

- id: MC-SELF-02
  category: mandatory-constraint
  label: "No npm devDependencies in dashboards/pipeline-viz.html runtime"
  section: Self-containment

- id: MC-CONSIST-01
  category: mandatory-constraint
  label: "Stage enum in schema updated when skill adds/removes stage"
  section: Consistency

- id: MC-CONSIST-02
  category: mandatory-constraint
  label: "Gate add/remove synced with SKILL.md criteria"
  section: Consistency

- id: MC-A11Y-01
  category: mandatory-constraint
  label: "Interactive elements keyboard-accessible"
  section: Accessibility

- id: MC-A11Y-02
  category: mandatory-constraint
  label: "Colour not sole indicator of gate status (icons/labels present)"
  section: Accessibility

- id: ADR-001
  category: adr
  label: "Single-file viz, no build step"
  section: Active ADRs

- id: ADR-002
  category: adr
  label: "Gates must use evidence fields, not stage-proxy"
  section: Active ADRs

- id: ADR-003
  category: adr
  label: "Schema-first: fields defined before use"
  section: Active ADRs

- id: ADR-004
  category: adr
  label: "context.yml is the single config source of truth"
  section: Active ADRs

- id: ADR-005
  category: adr
  label: "Agent instructions format driven by vcs.type (surface adapter concern)"
  section: Active ADRs

- id: ADR-006
  category: adr
  label: "Approval-channel adapter pattern for DoR sign-off"
  section: Active ADRs

- id: ADR-007
  category: adr
  label: "EA registry surface-type mapping table (technology.hosting → platform surface type)"
  section: Active ADRs

- id: ADR-008
  category: adr
  label: "DoR touch-point contract is binding at pre-merge"
  section: Active ADRs

- id: PAT-01
  category: pattern
  label: "Single-file HTML viz architecture"
  section: Approved Patterns

- id: PAT-02
  category: pattern
  label: "State access via parsed pipelineState global"
  section: Approved Patterns

- id: PAT-03
  category: pattern
  label: "Gate pass/fail by evidence fields"
  section: Approved Patterns

- id: PAT-04
  category: pattern
  label: "Schema evolution: add fields simultaneously"
  section: Approved Patterns

- id: PAT-05
  category: pattern
  label: "Config reading via context.yml"
  section: Approved Patterns

- id: PAT-06
  category: pattern
  label: "Execution pre-condition gate on runtime artefact existence (DoR PROCEED-BLOCKED)"
  section: Approved Patterns

- id: PAT-07
  category: pattern
  label: "Group instruction-text-only changes at the same SKILL.md exit point into one story"
  section: Approved Patterns

- id: AP-01
  category: anti-pattern
  label: "Gate logic checking feature.stage only"
  section: Anti-Patterns

- id: AP-02
  category: anti-pattern
  label: "Hardcoded org/tool names in skill files"
  section: Anti-Patterns

- id: AP-03
  category: anti-pattern
  label: "External CDN dependencies in viz at runtime"
  section: Anti-Patterns

- id: AP-04
  category: anti-pattern
  label: "Fields used by viz/skills but not in schema"
  section: Anti-Patterns

- id: AP-05
  category: anti-pattern
  label: "Committing viz changes without passing check-viz-syntax.js"
  section: Anti-Patterns

- id: AP-06
  category: anti-pattern
  label: "Directly mutating pipeline-state.json outside skills"
  section: Anti-Patterns

- id: AP-07
  category: anti-pattern
  label: "Bundling changes from story B into story A's PR (multi-story contamination)"
  section: Anti-Patterns

- id: AP-08
  category: anti-pattern
  label: "Committing runtime artefact churn (traces, validation reports) in story branches"
  section: Anti-Patterns

- id: ADR-009
  category: adr
  label: "Evaluation and write-back workflows must be separate triggers with separate permission scopes"
  section: Active ADRs

- id: ADR-010
  category: adr
  label: "CI audit records must be persisted to main post-merge, not to feature branches"
  section: Active ADRs

- id: PAT-08
  category: pattern
  label: "Two-workflow CI audit pattern: evaluate on pull_request (contents:read) + persist post-merge to main (contents:write)"
  section: Approved Patterns

- id: PAT-09
  category: pattern
  label: "git commit --allow-empty to force synchronize event when required check has not re-run"
  section: Approved Patterns

- id: AP-09
  category: anti-pattern
  label: "Required-check workflow committing back to the branch it evaluates (synchronize loop)"
  section: Anti-Patterns

- id: AP-10
  category: anti-pattern
  label: "[ci skip] on a branch with required checks (suppresses status reporting)"
  section: Anti-Patterns

- id: AP-11
  category: anti-pattern
  label: "Committing a new SKILL.md, src/ module, governance check script, dashboard behavioural change, copilot-instructions behavioural change, or structural pipeline-state change without a story artefact (artefact-first violation)"
  section: Anti-Patterns

- id: ADR-011
  category: adr
  label: "Artefact-first: new SKILL.md files, src/ modules, governance check scripts, dashboard behavioural changes, copilot-instructions behavioural changes, and structural pipeline-state.json changes require a story artefact before or alongside the commit"
  section: Active ADRs

- id: ADR-012
  category: adr
  label: "Platform-agnostic architecture: prefer portable multi-VCS implementations over vendor-specific optimisations; adapters enable platform adaptation without fragmentation"
  section: Active ADRs

- id: ADR-013
  category: adr
  label: "Phase 4 enforcement architecture: shared 3-operation governance package is the contract all surface adapters call — no surface adapter reimplements governance logic independently"
  section: Active ADRs

- id: ADR-phase4-enforcement
  category: adr
  label: "Mechanism selection: which enforcement mechanism (MCP, CLI, or deferred) applies to each Phase 4 surface class"
  section: Active ADRs

- id: ADR-015
  category: adr
  label: "Two-tier artefact scope model: system corpus vs feature delivery — /modernisation-decompose is the canonical bridge; ad-hoc cross-scope sharing not permitted"
  section: Active ADRs

- id: ADR-016
  category: adr
  label: "Two-file state authority model: pipeline-state.json is delivery evidence (viz source of truth); workspace/state.json is operator session state — skills must not conflate the two"
  section: Active ADRs

- id: ADR-017
  category: adr
  label: "Story nesting dual-structure: all new features use flat features[].stories[]; Phase 1/2 epics-nested shape is legacy and not migrated"
  section: Active ADRs

- id: ADR-018
  category: adr
  label: "Playwright is the E2E testing framework; specs in tests/e2e/; devDependency only; unit test chain (npm test) must not invoke Playwright; auth bypass is test-fixture-layer only (NODE_ENV=test guard)"
  section: Active ADRs

- id: ADR-025
  category: adr
  label: "Multi-tenancy is enforced at the application layer via tenant_id scoping (HTTP-layer guard + storage/session/DB namespacing) — not schema-per-tenant or database-per-tenant; delivered as 6 sequenced phases; retroactively formalises the decision previously mis-cited as ADR-030"
  section: Active ADRs
```


---

### ADR-016: Two-file state authority model

**Status:** Active
**Date:** 2026-05-02
**Story:** sfa.1 — Add workspace/state.schema.json and document state file authority model

#### Context

The pipeline uses two distinct state files that serve fundamentally different purposes and audiences. Without a documented authority model, contributors make inconsistent choices about which file to write to, which file to read from, and which file the dashboard/viz can trust as a source of truth.

#### Decision

The two state files have a fixed, non-overlapping authority:

**`pipeline-state.json`** — **delivery evidence**
- Schema-governed (`.github/pipeline-state.schema.json`)
- Written by pipeline skills at phase boundaries (review, test-plan, definition-of-ready, definition-of-done, etc.)
- Read by the dashboard/viz (`dashboards/pipeline-viz.html`, `dashboards/pipeline.html`) as the authoritative source for all feature and story health data
- Also read by CI governance checks (`scripts/check-pipeline-state-integrity.js`, `bash scripts/validate-trace.sh`)
- Contains: features, epics, stories, metrics, dispatch records, guardrails
- **The viz reads only `pipeline-state.json` for delivery state** — it does not read `workspace/state.json`

**`workspace/state.json`** — **operator session state**
- Schema-governed (`workspace/state.schema.json`) from sfa.1 onwards
- Written only by `/checkpoint` and operator-facing pipeline skills (e.g. the coding agent at session end)
- Not read by the viz or CI governance checks
- Contains: current phase, last updated timestamp, checkpoint block (resumeInstruction, contextAtWrite, pendingActions)
- Purpose: allow the next session to resume without verbal priming

#### Consequences

- Skills that need to update delivery evidence write to `pipeline-state.json` and validate against the schema
- Skills that need to save session context write to `workspace/state.json` and validate against `workspace/state.schema.json`
- The viz never reads `workspace/state.json` — any operator notes placed there are invisible to the dashboard
- Any new field on either file that has downstream readers must be added to the corresponding schema first (ADR-003)

---

### ADR-017: Story nesting dual-structure in pipeline-state.json

**Status:** Active
**Date:** 2026-05-02
**Story:** sfa.1 — Add workspace/state.schema.json and document state file authority model

#### Context

`pipeline-state.json` contains stories in two shapes:
1. **Phase 1/2 (legacy nested):** `features[].epics[].stories[]` — stories nested inside epics
2. **Phase 3+ (flat):** `features[].stories[]` — stories directly on the feature, no epic nesting

This dual-structure emerged organically. Scripts that traverse stories must handle both shapes. Without documentation, new contributors write code that handles only one shape and silently skips the other.

#### Decision

- **All new features use the flat `features[].stories[]` structure.** New stories are added directly to the feature's `stories` array. No new epic nesting is introduced.
- **Existing Phase 1/2 nested stories are not migrated.** The cost of migrating ~20 legacy stories (updating scripts, re-running tests, risk of schema breakage) outweighs the benefit. The legacy nested shape persists as-is.
- **Scripts that traverse stories must handle both shapes.** The canonical pattern is: check `feature.stories` first (flat); then check `feature.epics[].stories` (legacy nested). Any script that reads only one shape is a bug.
- **The `id` field (Phase 3+) vs `slug` field (Phase 1/2) difference is documented in the same codebase note** — scripts must check `story.id || story.slug` when resolving story identity.

#### Consequences

- New pipeline skill runs produce flat stories — no epic nesting
- All `validate-trace.sh` story resolution and all governance check scripts must use the dual-path pattern
- When a new story is added to a Phase 1/2 feature as part of a bugfix or retrospective story, it should still be added flat (as a top-level `stories` entry on the feature) rather than nested inside an existing epic

---

### ADR-019: Dynamic content is per-turn substitution — static list governs count and progress

**Status:** Active
**Date:** 2026-05-05
**Story:** dsq.1 — Dynamic next-question generation

#### Context

The web UI skill session presents questions from a static list extracted from SKILL.md headings. dsq.1 added a second model call that generates a contextually-adapted next question after each answer. A design decision was needed: does the dynamic output replace individual items in the static list, or does it produce its own parallel list that may have a different length?

#### Decision

The static question list is the single source of truth for question count, progress display (`Question X of N`), and fallback. Dynamic model output replaces individual items in place — one substitution per turn — and never changes the list length. The `dynamicQuestions[]` session array grows one entry per turn; entry `i` replaces static question `i+1` if present, otherwise the static question is shown. Progress display and commit-preview logic always derive `N` from the static list.

#### Rationale

- Operators need a stable progress indicator to know when a session will end; a model-generated list of variable length breaks that expectation.
- The static list is a verified known-good fallback; making it authoritative for count means the fallback path and the dynamic path have identical structure.
- One substitution per turn is the minimum viable change — it can be extended (e.g. model skips multiple questions) in a later story once the baseline is established.

#### Consequences

**Rules in:**
- Any story introducing model-generated questions, sections, or steps into a progress-counted UI sequence must treat the static/template version as the count authority.
- Test coverage must include a case asserting the denominator N is constant across all questions regardless of whether dynamic or static content was served.

**Rules out:**
- A model call that returns a variable-length question list and replaces the static list wholesale (breaks fallback and progress guarantees).
- Progress display that derives `N` from `dynamicQuestions.length` (dynamic list may be shorter than the session's total questions).

#### Revisit trigger

If a future story introduces section-skipping or adaptive session shortening, revisit whether `N` should remain static or be revised dynamically at confirmed section boundaries (where the operator has already confirmed a section is complete).

---

### ADR-020: GitHub Contents API is the write-back mechanism — authenticated user's token only, never a service account

**Date:** 2026-05-04
**Status:** Active
**Story:** wuce.3 — Attributed sign-off; wuce.8 — Annotation; wuce.15 — Artefact write-back

#### Context

The web UI's governance value proposition rests on every artefact write being attributed to the authenticated human who performed it. The question is: what mechanism performs the write, and whose identity does it carry?

#### Decision

All artefact write-back from the web UI (sign-off, annotation, session commit) MUST use the **authenticated user's GitHub OAuth token** via the GitHub Contents API (`PUT /repos/{owner}/{repo}/contents/{path}`). Service account tokens, bot tokens, and GITHUB_TOKEN from GitHub Actions are not acceptable for this operation.

- The token is retrieved from `req.session.accessToken` in the route handler
- It is passed via the `Authorization` header (OAuth token scheme) in the Contents API call
- The resulting commit appears in GitHub history under the authenticated user's identity with their avatar
- The OAuth App must request `repo` (or `contents:write` with fine-grained PAT) scope at authorisation time

#### Consequences

- Any story that introduces a new artefact write path must verify committer identity in its DoD (compare commit author in GitHub history against the authenticated user's login)
- If a service account or bot identity appears on a governance commit, it is a DoD failure — revert and re-run with correct token
- Read operations may use a service account or GITHUB_TOKEN where appropriate; write operations may not
- Future multi-SCM support (e.g. Bitbucket write-back) requires a parallel token flow — GitHub OAuth does not confer Bitbucket write access; these are two separate auth concerns that must not be conflated

---

### ADR-021: Copilot CLI subprocess is the Phase 2 skill execution engine — COPILOT_HOME isolated per user session

**Date:** 2026-05-02
**Status:** Active
**Story:** wuce.9 — CLI subprocess invocation; wuce.10 — Per-user session isolation; wuce.11 — SKILL.md discovery; wuce.12 — BYOK config

#### Context

Phase 2 of the web UI requires server-side execution of pipeline skills (SKILL.md files) on behalf of authenticated users. The discovery phase identified this as a high-risk assumption requiring a spike. The spike (outcome artefact: `artefacts/2026-05-02-web-ui-copilot-execution-layer/spikes/spike-copilot-cli-noninteractive-outcome.md`) returned PROCEED.

#### Decision

1. **GitHub Copilot CLI programmatic interface** (`-p` flag, `--no-ask-user`, `--allow-all-tools`, `--silent`, `--output-format=json`) is the Phase 2 skill execution engine. ACP server mode is the preferred option for multi-turn once it reaches GA; the `-p` subprocess path is the stable primary.
2. **Per-user `COPILOT_HOME` isolation is mandatory.** Each user session gets an isolated `COPILOT_HOME` directory. Sharing a `COPILOT_HOME` between concurrent sessions is a security violation — it allows one user's OAuth token and conversation history to leak into another's CLI context.
3. **BYOK (Bring Your Own Key) support** via `COPILOT_PROVIDER_TYPE`, `COPILOT_PROVIDER_BASE_URL`, `COPILOT_PROVIDER_API_KEY`, and `COPILOT_MODEL` env vars enables self-hosted deployments that do not route through GitHub's Copilot service.
4. **`COPILOT_SKILLS_DIRS`** must point to the pipeline's `.github/skills/` directory so skill routing resolves from the repo's own skill library.

#### Consequences

- Phase 2 requires a Copilot licence per execution user — documented in benefit-metric.md
- Any story that introduces a new skill execution path must include a `COPILOT_HOME` isolation unit test (see wuce.10 pattern: 17/17 tests)
- Any alternative execution engine (direct GitHub Models API, MCP-only) requires a new ADR before implementation — not a code-level decision
- The ACP server path (multi-turn TCP server mode) must be gated by a feature flag until it reaches GA; the subprocess path is the production fallback
- Revisit trigger: if GitHub deprecates the `-p` flag or ACP exits public preview with breaking changes

---

### ADR-022: Multi-skill journey orchestration is Option B — per-skill sessions with structured artefact handoff

**Date:** 2026-05-06
**Status:** Active
**Story:** ougl.1–ougl.7 (2026-05-06-web-ui-guided-outer-loop)
**Decided by:** Hamis — confirmed on spike PROCEED verdict 2026-05-06

#### Context

The ougl feature required orchestrating 7 outer loop skills (/workflow → /discovery → /benefit-metric → /definition → /test-plan → /review → /definition-of-ready) through the web UI. Two architectures were evaluated:

- **Option A:** A single long-running session where all skill stages run within one session context. /workflow SKILL.md loads once; subsequent SKILL.md content is injected as the session advances.
- **Option B:** One fresh session per skill stage. /workflow acts as a stateless router. Each skill stage runs in its own isolated session with a structured handoff block (prior artefact content) injected at session start.

#### Decision

**Option B is chosen. Option A is explicitly ruled out and must not be revisited without first refactoring the mfc.1 session model.**

Three structural blockers in the mfc.1 session model make Option A incompatible:

1. `session.done` fires on the first artefact signal and cannot be reset — /benefit-metric cannot start in a session where /discovery has already set `done: true`.
2. `buildSystemPrompt` is called once at session creation and stored as `session.systemPrompt` — the system prompt is immutable per session; swapping SKILL.md content between stages is not supported without session model changes.
3. Context budget risk — 7 SKILL.md files plus the full outer loop conversation history approaches the 128k token limit before any artefact output is produced.

Option B requires only additive changes to the existing codebase: a `priorArtefacts` parameter to `buildSystemPrompt`, a journey state store module, and gate-confirm route handlers.

#### Consequences

- Any future feature that orchestrates multiple skills through the web UI MUST follow Option B: one session per stage, handoff via artefact content injection.
- The journey state store (`src/web-ui/modules/journey-store.js`) is the canonical implementation. Future multi-stage features extend or reuse it — they do not introduce a new session-spanning model.
- Side-trips (/clarify, /decisions, /spike mid-journey) are each their own session when implemented. They are out of scope for ougl MVP but follow the same per-session-per-skill rule.
- Revisit trigger: if the mfc.1 session model is refactored to support session reset and hot-swappable system prompts, Option A can be re-evaluated. No such refactor is planned.

---

### ADR-023: Handoff schema between journey stages is artefact content injection (B-iii)

**Date:** 2026-05-06
**Status:** Active
**Story:** ougl.1, ougl.5 (2026-05-06-web-ui-guided-outer-loop)
**Decided by:** Hamis — confirmed on spike PROCEED verdict 2026-05-06

#### Context

With Option B (ADR-022), each new skill stage session receives context from prior stages via a handoff block injected into the system prompt. Three handoff schema options were evaluated:

- **B-i:** Replay the full Q&A turn history from prior sessions into the new session's message array.
- **B-ii:** Ask the model to synthesise a structured summary at each stage boundary; inject the summary as the handoff.
- **B-iii:** Read the prior-stage artefact file from disk and inject its content as named sections in the system prompt via `buildSystemPrompt`'s `priorArtefacts` parameter.

#### Decision

**B-iii (artefact content injection) is the active handoff schema.** B-i and B-ii are deferred, not discarded.

- **B-i** carries unbounded token cost (all Q&A across all prior sessions) and introduces a multi-persona context that the new session's model did not participate in — context confusion risk.
- **B-ii** adds a model call per stage boundary (latency, cost, fidelity risk — key decisions can be silently dropped in summaries) for marginal benefit over B-iii on the majority of use cases.
- **B-iii** maps directly to `buildSystemPrompt`'s existing reference materials injection pattern. Token budget for the largest expected injection (7-stage feature) is approximately 8k tokens — well within per-session budget. Artefacts are designed to be self-contained summaries of each stage's output.

#### Consequences

- The `buildSystemPrompt(skill, repoPath, webUiConfig, priorArtefacts)` function signature is the contract. The `priorArtefacts` parameter accepts `[{path, content}]` arrays. All callers must use this parameter for cross-stage context — never inject prior-session Q&A directly into the messages array.
- **Disk canonicity rule (companion constraint):** `content` in each `priorArtefacts` entry MUST be read from disk (via `fs.readFileSync`), not sourced from `session.artefactContent`. This ensures trace validation (which reads disk) is consistent with what the next stage model received. See web-ui-patterns.md — "Disk canonicity" section.
- **Known limitation (RISK-ACCEPT):** B-iii captures the structured output of each stage but not the deliberative reasoning path. If an operator heavily edits a model-generated artefact, the downstream stage receives only the final text, not the reasoning behind the edits. Monitoring signal: if MM2 coherence ratings drop below 4/5 on ≥2 features with heavily-edited artefacts, revisit B-ii as a post-MVP enhancement.
- Revisit trigger: operator-reported coherence degradation at stage transitions, or a model API that supports native session-to-session context handoff without token cost.

---

### ADR-024: GET /api/journey/:id response shape is the canonical contract for all web UI consumers

**Date:** 2026-05-08
**Status:** Active
**Story:** wsm.2, wsm.3 (2026-05-07-web-ui-session-management) — derived from AC1/3/6 implementation gaps
**Decided by:** Hamis — post-DoD improvement extract 2026-05-08

#### Context

During wsm.2 and wsm.3 delivery, `handleGetJourneyState` was implemented to satisfy the journey owner's forward-progress flow (active stage, completedStages, activeSkill). New consumers — viewer sync (wsm.2) and breadcrumb navigation (wsm.3) — were added in the same or subsequent stories without updating the response shape. `turns` and `stage` were absent from the viewer response; `stages[]` was absent from the breadcrumb response; `session-boundary` marker was not injected into the turns array. Six tests in wsm.2 and eight tests in wsm.3 failed at DoD with shape-assertion errors (`turns not an array`, `Cannot read properties of undefined (reading 'find')`). The root cause was not a logic bug but an undocumented, unverified response shape contract.

#### Decision

The `GET /api/journey/:id` response shape is a formally governed contract. The full required field set is defined in `.github/standards/web-ui/web-ui-patterns.md` ("Journey state GET response shape contract"). Any story that adds a new consumer of the journey GET endpoint must verify that the fields it depends on are present in the shape before the story is marked ready for DoR. Any change to `handleGetJourneyState` must verify the full test suite passes on the modified response.

#### Consequences

- The complete required field set (`turns`, `stages`, `stage`, `ownerId`, `completedStages`, `activeSkill`) is the minimum. Stories that require additional fields add them via story AC, documented in the shape contract.
- `turns` is always an array (never `undefined`). `stages` is always an array, derived from journey stage configuration on every GET.
- Session-boundary markers (`{ role: 'system', type: 'session-boundary' }`) are injected at GET time when persisted turns are present — not stored in the session state object.
- Any story that modifies `handleGetJourneyState` must include a task: "Run `node tests/check-wsm*.js` locally and confirm zero shape-assertion failures before opening the PR."
- Follow-up stories required: wsm.2 follow-up (add `turns`, `stage` to viewer GET; fix viewer count); wsm.3 follow-up (add `stages[]` to GET response; inject `session-boundary` marker). These are AC completions, not scope extensions.

---

**Status:** Active
**Date:** 2026-05-06
**Story:** wuce.17 — Playwright E2E test infrastructure

#### Context

The wuce feature has a browser execution layer (wuce.13–16) where important AC assertions — particularly rendering of markdown content, ARIA attribute transitions, OAuth redirect handling, and session restore after tab close — cannot be reliably verified by the Node.js unit test suite (jsdom). These scenarios require a real browser HTTP response cycle. Human "smoke test" steps in verification scripts cover these scenarios manually, but manual smoke tests are not deterministic CI signals and require operator time at every merge.

A browser E2E framework is needed. The decision is: which one, and what structural rules govern its use.

#### Decision

1. **Playwright** is the E2E testing framework for this repo. No other browser E2E framework (`cypress`, `puppeteer`, `selenium`) is introduced — a single framework reduces dependency and cognitive surface.
2. **All E2E spec files live under `tests/e2e/`**. No spec files outside this directory. New stories that introduce browser-facing ACs must add or extend a spec file in `tests/e2e/`.
3. **Playwright is a devDependency only.** It is never added to `dependencies`. The Playwright browser binary is installed separately with `npx playwright install chromium`. Do not add `--with-deps` to test-only CI jobs: on the `ubuntu-24.04` runner image it only installs fonts and upgrades Mesa libraries that are already present, from an apt mirror that is very slow on AWS-hosted runners (pwi-s1). Keep `--with-deps` only where the rendered output is user-facing (the capture worker).
4. **`npm test` (the unit test chain) must not invoke Playwright.** The E2E runner is always invoked separately: `npm run test:e2e`. Any contributor can run unit tests without Playwright installed.
5. **Auth bypass is fixture-layer only.** If a story's E2E tests require an authenticated user, the auth bypass must be implemented as a Playwright `test.extend` fixture, not as a server-side middleware flag. The fixture must guard bypass activation with `if (process.env.NODE_ENV !== 'test') throw new Error(...)`. This ensures the bypass cannot be activated by configuration error in production.
6. **DoR H-E2E gate is satisfied** by the existence of `playwright.config.js` at the repo root — once wuce.17 is merged, the H-E2E hard block auto-passes for any story with CSS-layout-dependent ACs.

#### Consequences

**Positive:**
- Manual "human smoke test" steps in verification scripts can progressively migrate to deterministic Playwright assertions
- E3/E4 subagents have a working test infrastructure and can add E2E tests without bootstrapping overhead
- The DoR H-E2E hard block unblocks for all future wuce stories with browser-facing ACs

**Constraints introduced:**
- Any PR that adds browser-facing ACs to a new story must also add or extend a `tests/e2e/` spec file as part of the story's DoR contract
- CI must run `npm run test:e2e` separately from `npm test`; E2E failures may be non-fatal in v1 (gated by `audit.e2e_tests: true` in `context.yml`) but must be visible in the PR status panel
- Contributors installing a new browser E2E framework alongside Playwright must first raise an ADR — adding a second framework requires a decision record and approval

#### Addendum — 2026-07-23 (a1-staging-safe-auth-stub)

**Context:** The original ADR-018 decision (above) scoped the auth bypass to a **test-fixture-layer** mechanism gated by `NODE_ENV=test` (`tests/e2e/fixtures/auth.js`), because it was written for the existing local-mocked harness, where the E2E web server itself is started with `NODE_ENV=test` (see `playwright.config.js`'s `webServer.env`). `wuce-staging` (the real deployed Fly app used for staging E2E coverage under the `2026-07-23-e2e-core-journey-coverage` feature) runs in production mode — no `NODE_ENV=test` guard exists there, and adding one would weaken production-mode auth for **all** traffic to that app, not just E2E traffic. A second, staging-only mechanism was needed.

**Decision:** A staging-only auth-stub mechanism (`src/web-ui/routes/auth-stub.js`, story a1-staging-safe-auth-stub) is added alongside the original `NODE_ENV=test` fixture-layer bypass, as a distinct and independently-gated mechanism:

- Two new routes, `POST /auth/e2e-stub/github` and `GET /auth/e2e-stub/audit`, exist in every environment's code but are a complete no-op (404) unless `process.env.E2E_STAGING_AUTH_STUB_SECRET` is set on the running server.
- Even when set, the routes require the request to also present a matching `x-e2e-stub-secret` header (compared with `crypto.timingSafeEqual`) — a double gate, so a single mistaken env var leak does not by itself allow the bypass to fire.
- `E2E_STAGING_AUTH_STUB_SECRET` is set **only** as a Fly secret on the `wuce-staging` app (`flyctl secrets set E2E_STAGING_AUTH_STUB_SECRET=<value> --app wuce-staging`) — it is never written to `fly.toml`, `fly.staging.toml`, or any other committed file, and never set on the production (`wuce.fly.dev`) Fly app. `tests/check-a1-fly-config-isolation.js` enforces its absence from `fly.toml` as an automated repo-level guardrail, run on every `npm test`.
- The stub only replaces the external GitHub OAuth round-trip (the part that would otherwise require a real third-party GitHub test account, explicitly out of scope per this story) — it does not bypass or shortcut session/tenant creation. A successful stub call populates the same session field shape (`userId`, `login`, `tenantId`, `authProvider`, `role`, session-ID rotation) that the real `GET /auth/github/callback` handler (`routes/auth.js`) populates, for a freshly generated, uniquely `e2e-test-`-tagged synthetic identity per call.

**Why this does not weaken production auth:** the mechanism is inert everywhere `E2E_STAGING_AUTH_STUB_SECRET` is unset — which is every environment except `wuce-staging` once an operator deliberately sets that one Fly secret. Production (`wuce.fly.dev`, `fly.toml`) has no code path, configuration file, or CI secret that could ever set this variable, so the 404 branch is the only reachable branch there. This is a staging-only addition, additive to the original ADR-018 decision — the original `NODE_ENV=test` fixture-layer bypass is unchanged and continues to gate the existing local-harness specs exactly as before.

#### Addendum — 2026-07-25 (dss-s1: staging-safe test endpoint gate)

**Context:** The `Staging smoke test (@mocked)` job (`.github/workflows/staging-deploy.yml`) runs `@mocked`-tagged Playwright specs against real `wuce-staging` (`E2E_BASE_URL: https://wuce-staging.fly.dev`). Several of these specs depend on `/test/*` support routes (a real-LLM-call counter, a Stripe-call counter, an onboarding-completion bypass, multi-user-role seeding) that sit inside the same `NODE_ENV === 'test'`-only block the original ADR-018 decision (above) scoped for the local harness — `wuce-staging` runs `NODE_ENV=staging`, so this whole block, and every specific route in it, has never been reachable there. Discovered while root-causing the `Staging smoke test (@mocked)` job's failures on 2026-07-25.

**Decision:** Exactly 4 of the 8 routes in that block — the ones actually called by `@mocked`-tagged specs (`GET /test/real-llm-call-count`, `POST /test/complete-onboarding`, `POST /test/seed-multi-user-roles`, `GET /test/stripe-call-count`) — get a second, independent admission path in `server.js`, following the exact same double-gate shape as this ADR's own a1 addendum and `serlb-s1` (`routes/auth-email.js`):

- Each named route's condition becomes `NODE_ENV === 'test' || (E2E_STAGING_AUTH_STUB_SECRET configured AND a matching x-e2e-test-endpoint-bypass header, constant-time compared)`.
- The secret is **reused**, not newly minted — the same `E2E_STAGING_AUTH_STUB_SECRET` already provisioned as both a Fly secret on `wuce-staging` and a GitHub Actions repo secret for a1's own use.
- A **new, distinctly-named header** (`x-e2e-test-endpoint-bypass`) for this mechanism specifically — matching the established one-secret/many-headers convention (`x-e2e-stub-secret` for a1, `x-e2e-rate-limit-bypass` for `serlb-s1`).
- The other 4 `/test/*` routes (`/test/session`, `/test/seed-definition-session`, `/test/canvas`, `/test/seed-board-journey`) are **not** touched — they remain `NODE_ENV=test`-only, since no `@mocked` spec run against staging calls them.
- The real-LLM-call counter's `https.request`-wrapping instrumentation (previously also nested inside the `NODE_ENV=test`-only block, so it was never actually wired on staging even before this fix) now runs unconditionally in every environment — it has no side effects on the underlying call (always forwards to the original `https.request`), so this is safe, and is the only way the widened read-route can report a true count on staging rather than always reading 0.

**Why this does not weaken production auth:** identical reasoning to the a1 addendum above — no code path, configuration file, or CI secret on production (`wuce.fly.dev`, `fly.toml`) can ever set `E2E_STAGING_AUTH_STUB_SECRET`, so all 4 widened routes remain exactly as unreachable there as they always were. `tests/check-a1-fly-config-isolation.js`'s existing guardrail already covers this secret's production-isolation; no new isolation test was needed since no new env var name was introduced.

**Why NOT a blanket `NODE_ENV === 'staging'` widening of the whole block instead:** that same block also seeds a fully authenticated session using a fixed, publicly-known token (see the `SECURITY` comment directly above the block in `server.js`) — widening the entire block would have fixed the smoke tests but also reopened that auth-bypass mechanism, and the other seeding routes' direct DB writes, on a real, internet-reachable server. Scoping to exactly the 4 routes actually needed keeps that exposure at zero.

---

### ADR-025: Multi-tenancy enforced at the application layer — tenant_id scoping, not schema/DB-per-tenant

**Status:** Active
**Date:** 2026-07-09 (formalised retroactively — decision was made and implemented 2026-06-22 through 2026-06-29, never previously recorded as a numbered ADR)
**Story:** wuce-multi-tenancy (2026-06-22-wuce-multi-tenancy), phases 0–5
**Decided by:** Hamish King — retroactive formalisation via /decisions, 2026-07-09

#### Context

Three artefacts (`artefacts/2026-06-22-wuce-multi-tenancy/dod/feature-dod.md`, `reference/beta-readiness-assessment.md`, `reference/oq7-vendor-recommendation.md`) cite "ADR-030" as the governing record for the multi-tenancy model. No ADR-030 was ever written — the ADR log in this file stops at ADR-024. All three citations trace back to an external document, `wucemultitenancybillingreference.md`, which does not exist in this repo. The citation chain terminates in nothing: a foundational architectural decision — how tenant isolation is implemented — was made and shipped across six phases without ever being recorded as a governed ADR. This ADR closes that gap by documenting the decision as it was actually made and implemented, and the three orphaned citations should be read as referring to this ADR-025 going forward.

The underlying problem being solved: the web UI was originally single-tenant (one process, one filesystem root, one GitHub OAuth app, no organisation concept). A live security bug existed where any authenticated user could read any other user's journey by guessing a `journeyId` (no ownership or tenant check on read routes). A tenancy model was needed both to fix that bug and to support multiple organisations using the platform with data isolation between them.

#### Options considered

| Option | Pros | Cons |
|--------|------|------|
| **Application-layer tenant_id scoping (chosen)** — a single shared process/database/filesystem, with every resource carrying a `tenantId` and an HTTP-layer guard (`requireJourneyAccess`, `isSameTenant`) enforcing the boundary on every read/write, plus storage paths namespaced by `tenantId` | Deliverable incrementally by a solo operator with no new infrastructure per tenant; the existing live security bug (P1) could be fixed in Phase 0 with zero dependency on the rest of the tenancy work; onboarding a new tenant costs nothing operationally | The boundary is enforced by application code, not infrastructure — a missed guard on a new route is a real class of bug (mitigated by ADR-024-style shape/consumer contracts and the tenant-isolation test suites required in every phase) |
| Schema-per-tenant (separate Postgres schema per tenant, shared database instance) | Stronger structural isolation than row-scoping; a missed `WHERE tenant_id = ?` can't leak across schemas | Requires per-tenant schema provisioning/migration tooling that doesn't exist and isn't solo-operator-friendly; no such infrastructure exists today (Phase 3 Postgres was still being provisioned at time of this decision) |
| Database-per-tenant (separate Postgres instance/branch per tenant) | Strongest isolation; a compromised query literally cannot reach another tenant's data | Highest operational cost and complexity per new tenant; directly contradicts the solo-founder-operability constraint (Persona: "Solo founder / operator" in the wuce-multi-tenancy discovery) that every phase must be deliverable by one person with no dedicated platform engineering |

#### Decision

Application-layer tenant_id scoping was chosen and implemented across six sequenced phases: **Phase 0** (authorization guard — `requireJourneyAccess`/`isOwner`/`isSameTenant`, closing the live read-any-journey bug independent of tenancy), **Phase 1** (identity — `tenantId` resolved at OAuth callback via `TENANT_ORG_ALLOWLIST`, extending the session shape), **Phase 2** (storage scoping — filesystem and session store paths namespaced by `tenantId`), **Phase 3** (Postgres/Redis persistence, injectable adapters), **Phase 4** (performance isolation — per-tenant rate limiting), **Phase 5** (security hardening — adversarial path-traversal tests). The primary reason: solo-operator deliverability. Every phase had to ship without dedicated platform engineering or new infrastructure per tenant, which ruled out schema-per-tenant and database-per-tenant as the *initial* model — those remain available as a future hardening step if a customer's compliance requirements demand it, not as the day-one architecture.

#### Consequences

- **Easier:** onboarding a new tenant is zero-infrastructure — a GitHub org login added to `TENANT_ORG_ALLOWLIST` (or, per the team-identity-roles feature, a first-class team entity). No per-tenant provisioning step.
- **Harder / more constrained:** every new route or data access path that touches tenant-scoped resources must go through the guard (`requireJourneyAccess`/`isSameTenant`) or an equivalent tenant_id check — there is no infrastructure backstop if a guard is missed. This is why a tenant-isolation test suite is required in every phase (Phase 2's two-tenant filesystem/session isolation tests, Phase 5's 14/14 adversarial path-traversal tests) and why `2026-07-09-team-identity-roles` (this session) explicitly targets zero regression on existing tenant-isolation tests.
- **Off the table (for now):** schema-per-tenant and database-per-tenant isolation as the baseline model. Not ruled out permanently — see revisit trigger.

#### Revisit trigger

If a customer's compliance/security requirements demand infrastructure-level tenant isolation (not just application-code enforcement) — e.g. a regulated customer requiring physically separate data stores — revisit toward schema-per-tenant or database-per-tenant for that customer's data, layered on top of (not replacing) the existing application-layer guard.

---

### ADR-026: Reuse an existing entity/primitive when its shape already covers a new concept, rather than introducing a new one

**Status:** Active
**Date:** 2026-07-17
**Story:** 2026-07-16-product-rollup, discovery/decisions phase
**Decided by:** Hamish King, via /improve promotion of a feature-scoped ARCH decision — original decision made 2026-07-17 during product-rollup discovery

#### Context

The product-rollup discovery initially framed "Product" as a candidate new named primitive alongside Skill, Surface adapter, Pipeline state, Eval suite, Learnings log, and Context graph — a manifest entity referencing feature slugs and owning no independent content of its own. But the SaaS web UI already has a `products` table carrying repo-association columns (`prc-s1.1`) and standards-hierarchy columns (`psh-s3`) that already covers the exact shape a "Product" primitive would need — a tenant's "product" already is a repo-associated entity, and this platform's own dogfooding case (skills-framework registering itself as a product) is the degenerate case of that same entity, not a distinct concept requiring a new table or manifest.

#### Options considered

| Option | Pros | Cons |
|--------|------|------|
| **Unify with the existing entity (chosen)** — designate "Product" as the eighth primitive, documented as an existing entity (the `products` table + its web UI), not new schema | No new table, no new sync/consistency mechanism between two representations of the same thing, immediately compatible with every tenant's existing product row | Requires recognising, at discovery time, that an apparently-new concept is actually already modelled — easy to miss if discovery doesn't ground itself in current repo state first |
| Net-new manifest entity referencing feature slugs, separate from `products` | Conceptually clean if "Product" were genuinely distinct from a SaaS tenant's product | Reopens the exact traceability/consistency gap the unification avoids — two representations of "product" that must be kept in sync, for zero actual benefit since the shapes coincide |

#### Decision

Designate the existing `products` table + its web UI as the "Product" primitive outright, rather than building a parallel manifest entity. Applies beyond this feature: before introducing a new named primitive, manifest entity, or top-level concept anywhere in this platform, first check whether an existing entity's shape already covers it — grounding discovery in actual current repo state (schema, tables, existing UI) rather than the proposing document's own framing.

#### Consequences

- **Easier:** any future "is X a new primitive?" question has a concrete first check — does an existing table/entity already have this shape? — before any new schema or manifest is designed.
- **Harder / more constrained:** discovery must actually inspect current repo state (not just reason from the feature request's own framing) before proposing a new entity — a discovery that skips this grounding step risks proposing genuine duplication.

#### Revisit trigger

If a future concept is proposed that is superficially similar to an existing entity but has a materially different consistency/ownership model (e.g. cross-repo aggregation, a different tenancy boundary), revisit whether unification still applies or whether a genuinely new entity is warranted.

#### Relaxation: gates view diagram (2026-12-14-gates-audit-configurable-checks, story gac-s2)

For the gates view (`GET /gates`) only, this decision's "reuse what exists" rule is relaxed for drawing: the diagram is purpose-built server-side SVG (scalable vector graphics) in `src/web-ui/modules/gates-svg.js`, not the existing diagram renderer, which cannot draw an outer loop with an inner loop inside it. The relaxation does not extend to other features. The picture is first built as a renderer-neutral description (`src/web-ui/modules/gates-picture.js`), so the drawing step can be replaced without changing what is shown. Decided by Hamish King at the design step, 2026-12-17 (feature `decisions.md` and `design.md`).

---

### ADR-027: Live SaaS-user-facing mechanisms are ordinary application code, not governed SKILL.md skills

**Status:** Active
**Date:** 2026-07-17
**Story:** 2026-07-16-product-rollup, discovery/decisions phase
**Decided by:** Hamish King, via /improve promotion of a feature-scoped ARCH decision — original decision made 2026-07-17 during product-rollup discovery

#### Context

The product-rollup discovery initially considered a new `/product-sync` SKILL.md skill, reading a locally-checked-out `pipeline-state.json` to regenerate rollup views. But a tenant viewing their own product's rollup is a live feature for any authenticated browser user — it happens on every page load of `/products/:id`, not inside an agent-driven pipeline session. `sign-off.js`'s `handleArtefactRead` already proves the exact mechanism needed (GitHub Contents API + the requesting user's own OAuth token), and the `standards` table already establishes the per-product-row Postgres-caching convention to follow.

#### Options considered

| Option | Pros | Cons |
|--------|------|------|
| **Ordinary application code in `src/web-ui/` (chosen)** — a route handler using the existing Contents API + OAuth pattern, cached in Postgres per `product_id` | Matches how every other live, user-triggered SaaS feature in this platform is built; no artificial split between "agent workflow" and "web feature" for something that is unambiguously the latter | None identified — this is the same shape as every other `src/web-ui/routes/*.js` handler already in the codebase |
| A new `/product-sync` SKILL.md skill | Would fit the pattern used by other governed pipeline mechanisms (DoD, trace, improve) | Wrong mental model — a skill is invoked in an agent-driven pipeline session by an operator running the delivery pipeline, not by an arbitrary authenticated tenant loading a page in a browser; would require an agent session to exist for something that must work for any logged-in user at any time |

#### Decision

Any mechanism that a live, authenticated SaaS user triggers directly through the web UI (not through an agent-driven pipeline session) is ordinary application code under `src/web-ui/`, using the platform's existing adapter/session/caching conventions — never a governed SKILL.md skill. SKILL.md skills remain reserved for agent-invoked pipeline workflows (discovery, definition, DoD, trace, improve, etc.), where a human operator or CI process runs a session against a specific feature slug.

#### Consequences

- **Easier:** a clear test for any future "should this be a skill or app code?" question — does this run inside an operator's pipeline session against a specific feature slug (skill), or does any authenticated tenant trigger it directly through the live product (app code)?
- **Harder / more constrained:** app-code mechanisms don't get the hash-verification/governance machinery that skills get — they're governed by ordinary code review, tests, and NFRs instead. This is intentional (ADR-003's hash-verification bar applies to governed, agent-produced artefacts, not live SaaS features computed from already-governed input), not an oversight.

#### Revisit trigger

If a future mechanism is ambiguous between the two (e.g. triggered by both an operator's pipeline session AND a live tenant action), revisit whether a shared underlying module invoked from both a skill and a route handler is the right shape, rather than forcing the whole mechanism into one category.

---

### ADR-028: A derived structure needs exactly one canonical builder — every consumer reads from it, none re-derive it

**Status:** Active
**Date:** 2026-09-06
**Story:** 2026-09-06-canonical-artefact-trace (discovery phase) — generalised from a same-session audit covering `bsgm-s1`, `sri-s1`, `adlr-s1`, `fadm-s1`
**Decided by:** Hamish King, discovery-time promotion of a cross-cutting pattern found during delivery, not deferred to /improve

#### Context

Five separate bugs in one session (`bsgm-s1`, `sri-s1`, `adlr-s1`, `fadm-s1`, and an unfixed `2026-04-19-skills-platform-phase4` case) all traced back to the same root shape: "what artefacts exist for a feature, and which epic/story does each belong to" was independently re-derived in 10 different places — `pipeline-state.json`'s two schema shapes, `feature-story-structure.js`, `artefact-list.js`'s disk walk, `artefact-fetcher.js`'s GitHub-API resolution, `features.js`'s table/matrix rendering, 5 different label/subdirectory tables, and 3 separate `archived/`-prefix fallback implementations. None of the 10 shared a source. Each bug was fixed in isolation, in a different file, without addressing why the same class of defect kept recurring. A direct audit found ~90 of this repo's 260 features (~35%) have some live divergence between what `pipeline-state.json` believes exists and what's actually on disk — this is not a one-off, it is the predictable outcome of the pattern.

#### Options considered

| Option | Pros | Cons |
|--------|------|------|
| **One canonical builder per derived structure, every consumer reads from it (chosen)** — e.g. a single `buildArtefactTrace()` for feature/epic/story/artefact structure; new consumers are required to call it, not write their own traversal | Structural drift becomes impossible by construction — there is only one place the derivation logic lives, so a fix there fixes every consumer at once; a missing/inconsistent case becomes visible in one place instead of silently degrading differently in each of N places | Requires an explicit "does a canonical builder already exist for this?" check before writing a new derivation — easy to skip under time pressure, which is exactly how this got to 10 |
| Continue fixing each divergence where it's found, story by story | Fast in the moment, no upfront design cost | Proven by this exact session to not converge — 5 stories fixed 5 symptoms of 1 cause; the 6th (`phase4`) was already waiting, undiscovered, the whole time |

#### Decision

Whenever a piece of derived structure or state (not raw stored data, but something computed *from* stored data by walking, joining, or interpreting it) is needed by more than one consumer, there must be exactly one canonical builder function that produces it, and every consumer — present and future — reads from that builder's output rather than re-deriving its own copy. Before adding a new piece of code that walks a directory, joins across data sources, or interprets a schema shape to answer a question another part of the codebase already answers, first check whether a canonical builder for that question already exists. If it does, use it. If it doesn't, and a second consumer of the same derived answer is now being written, extract the existing ad hoc logic into one canonical builder before adding the second copy — do not let a second independent derivation reach master. This applies beyond the artefact-trace case that surfaced it: any future "compute X by looking at Y" logic needed in two or more places is a candidate for this same rule.

#### Consequences

- **Easier:** a fix to a canonical builder immediately fixes every consumer; a new consumer gets the correct, complete behaviour (including edge cases like an `archived/` fallback or an unregistered-but-real record) for free, without needing to know those edge cases exist.
- **Harder / more constrained:** a genuinely new consumer's author must find and understand the existing canonical builder before writing code, rather than writing the narrowest logic that satisfies their own immediate need — a small upfront cost, deliberately traded against the much larger cost this session already paid finding and fixing 5 independent copies of the same gap.

#### Revisit trigger

If a canonical builder's own generality starts forcing awkward compromises for a genuinely different consumer need (e.g. a consumer needs a materially different shape, not just a subset/view of the same one), revisit whether that consumer is really the same derived structure or a distinct one that deserves its own builder — this ADR does not mandate one builder per codebase, only one builder per genuinely-shared derived structure.

---

### ADR-029: The local filesystem checkout is canonical for artefact content; `pipeline-state.json` is enrichment metadata, not the source of truth for what exists

**Status:** Active
**Date:** 2026-09-06
**Story:** 2026-09-06-canonical-artefact-trace (discovery/review phase)
**Decided by:** Hamish King, formalising a convention this codebase has followed informally since `feature-story-structure.js`'s own original authorship (`wuce.2`/`fapg-s1`), discovered to be an incorrect citation (that code's own comment cites "ADR-023," which documents an unrelated topic — no ADR for this principle existed before now) during this feature's own `/review` pass.

#### Context

Every story that has touched artefact discovery this session (`bsgm-s1`, `sri-s1`, `adlr-s1`, `fadm-s1`, and this feature's own discovery/design) has relied on the same unstated assumption: when determining what artefacts exist for a feature and how they're structured, the real files on the local filesystem checkout (`artefacts/<slug>/` or `artefacts/archived/<slug>/`) are the ground truth, and `pipeline-state.json`'s own `epics[]`/`stories[]` registration is enrichment metadata (names, groupings) layered on top — not itself authoritative over what files exist. This was never written down as a decision; it was inherited from `feature-story-structure.js`'s own code comment, which cites "ADR-023" for it — a real ADR number, but one that documents a completely different topic (journey-stage handoff schema). The miscitation was propagated, uncorrected, into this feature's own discovery, design, epic, and story artefacts before being caught during `/review`.

#### Options considered

| Option | Pros | Cons |
|--------|------|------|
| **Formalise as its own ADR (chosen)** — disk-first, `pipeline-state.json` as enrichment only | Gives this already-load-bearing principle a real, correctly-numbered citation; makes the convention discoverable for the next story that needs it, rather than relying on tribal knowledge encoded in one file's comment | None identified — this is documenting an existing, already-proven-correct convention, not introducing a new one |
| Leave it as an informal convention, correct the comment to remove the false citation | Smaller change | Leaves the underlying principle itself undocumented anywhere a future story could cite it correctly — guarantees the same miscitation (or a fresh one) recurs |

#### Decision

The local filesystem checkout is canonical for "what artefact content exists for a feature." `pipeline-state.json`'s `epics[]`/`stories[]` registration provides names and groupings for that content when present, but its absence, incompleteness, or disagreement with disk never overrides what's actually on disk — a divergence is a data-quality gap to surface (per ADR-028's own canonical-trace builder), not grounds to trust the registration over the real files. This applies to any future code that needs to answer "what does this feature actually contain."

#### Consequences

- **Easier:** any future story needing to resolve "what exists for a feature" has one correct, citable ADR to reference, instead of re-deriving or miscopying the convention from existing code comments.
- **Harder / more constrained:** confirms the archived-prefix, unregistered-content, and orphaned-registration handling this session's stories have already built must all resolve in disk's favour when disk and `pipeline-state.json` disagree — codified as a hard constraint, not an implicit assumption.

#### Revisit trigger

If a future deployment shape makes the local filesystem checkout genuinely unavailable or unreliable as a canonical source (e.g. a fully disk-less serverless runtime with no local checkout at all), revisit whether Postgres or another durable store should become canonical instead — this ADR assumes disk is reliably present, which `/clarify` on this same feature confirmed holds for this deployment's own dogfooding case but left genuinely open for the multi-tenant `WUCE_TENANT_ROOT_BASE` case.

---

### ADR-030: Merged-PR state must be periodically reconciled against live GitHub, not trusted from self-reported `pipeline-state.json` fields alone

**Status:** Active
**Date:** 2026-09-13
**Story:** 2026-09-12/13 pipeline-state DoD-triage sweep (`eatrl-s1`, `srmw-s1` retroactive DoDs)
**Decided by:** Hamish King, from a pattern found twice in one sweep

#### Context

`eatrl-s1` (PR #573) and `srmw-s1` (PR #560) were both fully merged, fully working PRs — real fixes, real tests, real evidence — that sat with `prStatus: none`/`draft` and no DoD for roughly seven weeks. Each story's own merge commit correctly advanced `pipeline-state.json` to reflect the merge, but something afterward — most plausibly a later, unrelated PR's merge-conflict resolution on the same shared file picking the wrong side, the same class of corruption already named in `cdg.6`/B2 for epic-nested stories, but occurring here on flat stories via ordinary conflict resolution — reverted the fields back to a pre-merge state. This went undetected because the existing "is any merged PR missing a DoD" check reads `prStatus` from `pipeline-state.json` itself: the exact field that had silently gone wrong. The check reported a clean result while two real gaps sat in plain sight, discovered only when the operator happened to ask for a broader audit.

#### Options considered

| Option | Pros | Cons |
|--------|------|------|
| **Periodic reconciliation against live GitHub (chosen)** | Catches this class of corruption within one reconciliation run regardless of cause; does not depend on `pipeline-state.json`'s own internal consistency | Requires `gh` CLI availability and network access at reconciliation time; needs pagination/rate-limit handling on repos with many PRs |
| Rely on manual/ad hoc audits only (status quo) | No new tooling | Proven this session to leave real gaps invisible for seven weeks — depends entirely on someone thinking to ask |
| Eliminate the corruption at its source (better `pipeline-state.json` merge-conflict tooling) | Addresses root cause directly | This repo has iterated on merge-conflict reduction for this file multiple times (`pcr-s1` and others) without eliminating the class entirely; does not catch corruption from other causes (a bad manual edit, a bad rebase) |

#### Decision

A reconciliation check must run on a recurring cadence (session-start, or a scheduled job) that fetches merged PRs via `gh pr list --state merged --json number,mergedAt` and cross-references every story's recorded `prUrl` against that list. A story whose `prUrl` corresponds to a real merged PR, but whose own `prStatus`/`stage` says otherwise, is flagged as a reconciliation gap — treated with the same severity as "merged but DoD not complete," since it is a superset of that condition (the DoD-completeness check itself becomes unreliable once this can happen).

#### Consequences

- **Easier:** this class of gap becomes detectable within one reconciliation pass instead of an accidental discovery during an unrelated audit.
- **Harder / more constrained:** the check has an external dependency (network, `gh` auth) that purely-local checks don't; needs to degrade gracefully (warn, don't hard-fail) when `gh` is unavailable.

#### Revisit trigger

If `pipeline-state.json` merge-conflict corruption is eliminated at the source (e.g. by moving story state to a database rather than a single shared JSON file — see ADR-029's own disk-vs-metadata framing), revisit whether this reconciliation step is still needed as a standing safeguard or was only ever compensating for that specific failure mode.

---

### ADR-031: A DoD's Follow-up Action that names a specific future fix must be recorded as a structured, closeable link back to the origin story — not prose alone

**Status:** Active
**Date:** 2026-09-13
**Story:** 2026-09-12/13 pipeline-state DoD-triage sweep
**Decided by:** Hamish King, from a pattern found five times in one sweep

#### Context

Five separate times in one sweep, a follow-up story (`tgid-s1`, `wusl-s2`, `aldl-s1`, `csd-s7`, `obpf-s1`) genuinely closed a gap another story's own DoD had self-reported (`bri-s1.4`, `wusl-s1`, `csd-s2`, `csd-s5`/`csd-s6`, `rb-s5`/`scr-s1` respectively) — but the origin story's own DoD text and `pipeline-state.json` health were never updated to reflect the closure. Each was discovered only via a broad, manually-run audit, not because anything in the pipeline prompted a check. A DoD's "Follow-up actions" section is free text in a markdown file that nothing re-scans; closing one depends entirely on whoever does the later work independently remembering to also open a different, older file and edit its DoD and health fields by hand.

#### Options considered

| Option | Pros | Cons |
|--------|------|------|
| **Structured, closeable follow-up registry (chosen)** | Makes an open follow-up a queryable, listable item instead of prose scattered across N files; closing one becomes a checklist step at `/definition-of-done` time, not something to remember | Adds one more mandatory field/step to `/definition-of-done`'s authoring process; requires a one-time backfill of existing DoDs' prose follow-ups into the new structure to have full historical coverage |
| Leave as prose only, rely on periodic manual re-reading of all DoDs (status quo) | No new mechanism | This is exactly the untriggered, easily-ignored mechanism this whole ADR exists to fix — proven five times over in one sweep |
| Fully automate closure detection via keyword/story-ID text-mining across all DoD files | No authoring-time discipline required | High false-positive/negative risk without a human confirming the match; a structured pointer set at authoring time is more reliable than inferring intent from prose after the fact |

#### Decision

Any DoD "Follow-up Action" that names a specific future fix (not "operator discretion" or "no action needed" items) must also be recorded in a structured, queryable registry, keyed by the origin story's ID, with at minimum: `originStory`, `description`, `raisedAt`. When a later story's own DoD documents closing a previously-recorded follow-up, `/definition-of-done` must check this registry for entries naming the current story and, as a mandatory step (not optional), update the origin story's own health and DoD text to reflect the closure — the same way this sweep did it manually, five times, by hand.

#### Consequences

- **Easier:** an open follow-up is a queryable backlog item; closing one is a checklist step baked into `/definition-of-done` itself, not a thing to remember unprompted.
- **Harder / more constrained:** requires deciding where the registry lives (a `pipeline-state.json` field vs. a standalone file) and a one-time backfill pass over this repo's existing DoD history before it has full coverage — out of scope for this ADR itself, tracked as its own follow-up.

#### Revisit trigger

If the registry itself proves to have low signal — few follow-ups ever get raised through it, or it becomes just another file nobody checks — reconsider a lighter-weight or more automated mechanism instead.
