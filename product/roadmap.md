# Product Roadmap

## Current goals (set 2027-01-02)

For the next couple of months the hosted web app for individuals and small teams comes first; enterprise adoption of the pipeline is not being worked towards in this period. UX means user experience and CX means customer experience (finding, signing up, getting value, getting help and paying). The numbers are proposals the owner accepted with the goals and may be revised by the spikes. Decisions: `artefacts/2027-01-02-first-users-goals/decisions.md`.

| Goal | Done when |
|------|-----------|
| 1. A stranger can finish something useful | 5 outside individuals or small teams sign up, and 3 get from idea to a signed-off story without the owner's help |
| 2. They can trust it with their work and money | No known way to see another tenant's data, or to use the model without limit |
| 3. It feels like a well-designed product | Those users need no term explained, and the core journey matches mock-ups the owner has approved |

Goals 1 and 3 run together. Parked for this period: the Effect rewrite and the Phase 6 governance workstreams.

---

## Adoption path

Squads adopt incrementally. Named patterns: **Subset** (current context only) → **Augment** (add as context expands) → **Progressive** (validate each addition before the next). The designs-in-hand variant applies for squads arriving with existing discovery artefacts — enter at Phase B without running Phase A.

---

## Phase 1–2 — Foundation, distribution, and self-improving harness

Status as of 2026-12-06: not re-audited in this refresh. Deliverables of this phase exist in the repository (for example `src/improvement-agent/`, `src/trace-registry/`, `src/enforcement/`), but delivery status per item was not checked.

**Outcome:** A platform team can maintain the skills platform and at least two squads can consume skills without forking. The assurance agent runs as an automated CI gate. The improvement loop is operational. Context window management is structural. At least three core discipline standards are live.

### Phase 1 deliverables (summary)

- **Distribution + progressive skill disclosure** — versioned skill package model, tribe/squad override model, `copilot-instructions.md` as assembled base layer, on-demand skill loading, phase-sequenced progressive disclosure as formal context management pattern
- **Surface adapter model (foundations)** — `execute(surface, context) → result` interface; two-path surface type resolution (`context.yml` Path B in Phase 1; EA registry Path A in Phase 2); multi-surface declaration support; DoD criteria by surface type; git-native reference implementation
- **Assurance agent as CI gate** — CI-triggered assurance, `inProgress`→`completed` trace emission, structural CI gate checks (hash, agent independence, trace transition, watermark)
- **Watermark gate** — `workspace/results.tsv`, two-check gate logic, regression alert
- **`workspace/state.json` + `workspace/learnings.md`** — dual purpose: cross-session continuity and mid-session checkpoint; durable structured state separated from rendered context view; phase boundary ownership table; `/checkpoint` human override
- **Living eval regression suite** — `workspace/suite.json` auto-growing from assurance agent failure patterns
- **Standards model Phase 1** — software engineering, security engineering, quality assurance core standards + POLICY.md floors
- **Model risk documentation** — `MODEL-RISK.md` for regulatory audit readiness
- **Designs-in-hand workflow variant** — entry path for squads with existing discovery artefacts

### Phase 2 deliverables (summary)

- **Full platform adapter model** — remaining five surface adapters; **EA registry integration (Path A)** — automatic surface type classification and cross-platform dependency detection; Path B squads unaffected
- **Improvement agent** — stateless session design, two signal types (failure + staleness), queryable trace interface, challenger pre-check before human review
- **Cross-team observability** — skill usage registry, drift detection, contribution channel
- **Remaining discipline standards** — 8 remaining disciplines at core tier; domain-tier standards for pilot domains
- **Estimation calibration loop** — actual vs estimated velocity, calibration gaps to outer loop, EVAL.md estimation dimension

---

## Phase 3 — Enterprise scale and autoresearch

Status as of 2026-12-06: not re-audited. Workflows for trace aggregation, fleet aggregation, compliance reporting and the improvement agent schedule exist in `.github/workflows/`, which suggests parts are in place; status per theme was not checked.

**Outcome:** 50 teams consuming the platform. Improvement loop operates at cross-team scale. Autoresearch runs continuously. Queryable trace interface promotes to cross-team registry.

### Phase 3 themes

- **Cross-team autoresearch** — improvement agent reads cross-team traces; failure and staleness patterns aggregate across squads; impact-ranked proposals
- **Cross-team trace registry** — squad-level queryable `getTraces(filter)` interface promotes to platform-level registry with squad/tribe/domain dimensions; OpenTelemetry standard adopted; `standards-composition` span added
- **Standards autoresearch** — recurring standards exceptions surface to CoP leads as proposed floor adjustments; CoP co-owner approval gate
- **Estimation calibration EVAL dimension** — real delivery records as corpus; calibration proposals from improvement agent
- **EA registry live integration** — live query at discovery; cross-platform dependency tracking
- **Squad-to-platform contribution flow** — governed contribution process distinct from platform engineer publish flow
- **Compliance monitoring report** — audit agent periodic attestation; platform team and risk function review

---

## Phase 4 — Multi-surface structural enforcement and second-line independence

**Status: ✅ Complete (all 27 stories DoD as of 2026-04-21)**

Status as of 2026-12-06: recorded as complete in this file on 2026-04-21; not re-verified.

**Outcome:** Agent execution is structurally mediated — not merely instructed — across all primary delivery surfaces. A shared governance package (ADR-013) provides three operations (`resolveAndVerifySkill`, `evaluateGateAndAdvance`, `writeVerifiedTrace`) that every surface adapter calls. No surface reimplements governance logic independently. A risk function or independent CoP co-owns the assurance-gate SKILL.md files, making second-line independence a structural fact rather than a claim. The distribution model reaches squads without forking.

### Phase 4 themes delivered

- **Shared governance package (ADR-013)** — three-operation contract: skill resolution and hash verification, gate evaluation and state advance, verified trace write. Two enforcement spoke adapters: `p4-enf-mcp` for VS Code and Claude Code surfaces; `p4-enf-cli` for regulated and CI contexts.
- **Distribution foundation (Theme B partial)** — `sync-from-upstream.sh/ps1`, assurance gate hash check, `secretRef` credential pattern. Full versioned lockfile and `upgrade` command deferred to Phase 5 (see scope narrowing note below).
- **Second-line organisational independence (Theme F)** — CoP co-ownership model for assurance-gate SKILL.md changes; risk function reviewer designation; independent assurance agent review path.
- **Spike programme** — Spike B1 (MCP boundary structural or conventional), Spike B3 (LangGraph vs Foundry for non-technical channel), Spike C (distribution architecture sub-problems), Spike D (interaction model for non-technical disciplines).

### Phase 4 scope narrowing — items deferred to Phase 5 and Phase 6

Phase 4 was narrowed to the three architectural survival problems — structural enforcement mediation, distribution update channel, and second-line independence — when scoping confirmed that attempting full distribution versioning, the non-technical channel, and operational domain standards in the same phase exceeded safe delivery scope. The following committed Phase 4 items are carried into Phase 5 as WS0:

- **Distribution completion (Theme B remainder: 4.B.4–4.B.9)** — versioned lockfile, `upgrade` command, upstream authority model, non-git consumer distribution, Phase 3 migration path, CI-native artefact attachment.
- **Non-technical discipline channel (Theme C: 4.C.1–4.C.4)** — interaction surface, plain-language gate translation, artefact parity, discipline standards injection. Gated on Spike D output.

The following originally-labelled Phase 4 items are delivered in Phase 5 and Phase 6:
- **Operational domain standards** — Phase 5 (WS7): incident response, change management, capacity planning; requires multi-surface distribution to reach operational participants.
- **Agent identity layer** — Phase 6 (WS9): signed identity per agent execution traceable to model version and instruction-set version; requires Phase 5 sidechain transcript (WS2.3) and lockfile model (WS4.3).
- **Policy lifecycle management** — Phase 6 (WS8): POLICY.md floor change lifecycle; requires Phase 4 Theme F proven in operation and Phase 5 improvement signal derivation (WS5.4).

*Note: Challenger model previously listed as Phase 4 ADR candidate — moved to Phase 2 as agent composition.*

---

## Phase 5 — Harness infrastructure, spec integrity, platform intelligence, and distribution completion

**Status: 🟡 Active — Web UI workstreams delivered; model evaluation in definition** (this line is the May 2026 status)

Status as of 2026-12-06: the web UI has grown well beyond the May list below into a hosted, multi-tenant product (see the commercialisation track and "Tracks added since the phases were written"). The status of the harness workstreams WS0 to WS7 is given on each line below, from a search of `.github/pipeline-state.json`, `package.json` and the repository; where nothing was found by name it says "Unknown" and does not mean not started.

### Phase 5 workstreams delivered (as of 2026-05-14; not updated since)

The web-UI layer is the primary Phase 5 delivery to date. These workstreams are complete or at definition-of-done stage:

- **Web UI — model-first chat architecture (mfc.1–2)** — Replaced the earlier form-based Q&A flow. The model now receives the full SKILL.md as system prompt and drives the entire conversation. Express-less Node.js HTTP server; injectable adapters (D37/ADR-009); GitHub Copilot Chat Completions API integration. ✅ Released
- **Web UI — streaming live draft (wusl.1–2)** — Animated thinking dots, SSE streaming for artefact content after `---ARTEFACT-START---`, progressive draft panel updates. ✅ Released
- **Web UI — dynamic skill questions (dsq.1–5)** — Dynamic question generation, section confirmation loops, post-session clarify gate. ✅ Released
- **Web UI — guided outer loop (ougl.1–7)** — Full outer loop (discovery through DoR) navigable via the web UI. ✅ Released
- **Web UI — outer loop extensions (owle.1–6)** — Benefit metric, review, definition-of-done, trace skills exposed via web UI. ✅ Released
- **Web UI — session management (wsm.1–3)** — Session persistence, resume, and history. wsm.2 and wsm.3 complete-with-deviations (follow-up stories needed). ✅ Released (with deviations)
- **Web UI — copilot execution layer (wuce, 35 stories)** — Per-answer model response in skill HTML flow; injectable `skill-turn-executor.js` module. 📋 At definition-of-done stage
- **Web UI — session wizard / copilot chat parity (wucp.0–4)** — Context auto-loader, slash command router, session start wizard. 📋 In definition

### Model evaluation capability (2026-05-10)

A structured evaluation programme for the skill library has been initiated as a Phase 5 capability:

- **EVAL.md specification format** — per-skill evaluation rubrics with corpus cases and scoring dimensions; `/model-sweep` SKILL.md; `scripts/run-model-sweep.js` for programmatic Layer 2 sweeps
- **EXP-001 (discovery skill evaluation)** — Layer 1 manual sweep comparing `claude-sonnet-4-6` vs `claude-opus-4-6` across 5 corpus cases. Run-3 complete (T2/T4 final verdicts); run-3b planned for T1/T3/T5
- **EXP-002b (constraint surfacing evaluation)** — Complete; T5 constraint surfacing baseline established (0.490–0.562)
- **EXP-003 (end-to-end pipeline evaluation)** — Pending; will cover constraint propagation fidelity across the full discovery → definition → test-plan → DoR chain

**Outcome:** Every governance property the platform claims — enforcement tier, execution isolation, context scope, spec integrity, cross-team intelligence, dynamic checklist composition — has a specific, inspectable mechanism. A risk examiner can trace any agent execution to a versioned, hash-pinned instruction set, a specific model version, and a human approval record. Non-technical discipline participants (product managers, business analysts, UX practitioners) have a governed delivery channel with artefact parity. Operational domain standards (incident response, change management, capacity planning) are live on at least one non-engineering surface.

### Phase 5 workstreams (sequenced by dependency order)

- **WS0 — Phase 4 completion track (first; blocks all other WS)** Status: Partly delivered. `package.json` has `platform:init`, `platform:fetch`, `platform:pin` and `platform:verify`, and `docs/skill-lockfile.schema.json` exists (lockfile and pinning, ADR-016 in `product/decisions.md`). The non-technical channel is only an ideation (`2026-04-23-non-technical-channel`, stage ideation). The rest was not checked. — distribution versioning and lockfile, upgrade command, upstream authority resolution, non-git consumer distribution, Phase 3 migration path, CI-native artefact attachment, non-technical channel build. Gated on Phase 4 Themes A and F stable and Spike D complete.
- **WS1 — Harness infrastructure** Status: Unknown. No feature found by name; the code was not checked. — hook event schema (pre-tool, post-tool, turn-start, turn-end), enforcement tier declaration in SKILL.md, structural multi-layer context budget management, hook consumer interface. Maps to ref doc 5.E (agent behaviour observability).
- **WS2 — Subagent isolation** Status: Unknown. No feature found by name; the code was not checked. — capability manifest per skill, deny-list enforcement, structural sidechain transcript, permission tier declaration in context.yml. Gated on Spike B1 verdict and WS1.1.
- **WS3 — Context governance** Status: Unknown. No feature found by name; the code was not checked. — context scope declaration, context boundary trace record, practitioner review gate (governance evidence record, `oversightLevel: high` trigger, no auto-pass in regulated profile), session continuity protocol.
- **WS4 — Spec integrity** Status: Unknown. No feature found by name; the code was not checked. — spec drift detection (scheduled CI), pre-flight artefact validation, lockfile-backed skill hash assertion, iteration cap and doom loop detection. Maps to ref doc 5.F (skills drift observability). WS4.2 and WS4.3 depend on WS0.1 lockfile.
- **WS5 — Platform intelligence** Status: Unknown. Assumption cards for the /ideate web UX are described in `product/decisions.md` (ADR-018 to ADR-020); delivery was not checked. — assumption card schema (typed by Desirability/Usability/Feasibility/Viability/Ethical/Scalability/Legal), delivery-to-assumption feedback loop, cross-team trace query interface (resolves ADR-004 tension), improvement signal derivation from cross-team patterns. Maps to ref doc 5.H (cross-team trace registry).
- **WS6 — Human capability** Status: Unknown. No feature found by name; the code was not checked. — dynamic DoR checklist composition (tagged blocks, context.yml composition rules, default matches current static list), brownfield onboarding path, maturity-gated skill disclosure, comprehension checkpoints (learning record, no pipeline consequence).
- **WS7 — Operational domain standards** Status: Unknown. The reactive and operational features (see "Tracks added") touch this ground but were not mapped to WS7. — incident response, change management, capacity planning. Encodes the same encode→gate→trace pattern as software delivery standards. WS7.2 (change management) gated on WS0.7 non-technical channel reaching operational participants.

**Phase 5 MVP (minimum set for entry value):** WS0 distribution track (WS0.1–WS0.3, WS0.5, WS0.6) + WS1 hook events (WS1.1–WS1.4) + WS4 spec integrity items (WS4.1, WS4.2, WS4.4). This closes distribution, enforcement tier, hooks, compaction, spec drift, pre-flight validation, and doom loop detection.

---

## Phase 6 — Policy lifecycle, agent identity, second model review, and enterprise federation

Status as of 2026-12-06: no feature was found by workstream name (WS8 to WS11) in `.github/pipeline-state.json`, and the entry conditions were not checked.

**Outcome:** The platform's governance chain is complete end-to-end: every POLICY.md floor change has a governed lifecycle with CoP review and measurement; every agent execution is signed with a traceable identity; an independent second model provides human approvers with a challenger assessment at DoR sign-off; cross-organisation trace federation enables platform-level benchmarking. The platform's regulator audit claim shifts from "we have governance processes" to "you can replay exactly what happened."

### Phase 6 workstreams (entry conditions from Phase 5)

- **WS8 — Policy lifecycle management** — POLICY.md floor change lifecycle (proposal → CoP review → staged rollout → measurement → retire or promote), improvement agent integration via WS5.4 signals, standards autoresearch extending the Phase 3 autoresearch loop to POLICY.md content. Entry: Theme F proven in operation + WS5.4 delivered.
- **WS9 — Agent identity layer** — execution identity record (model version, instruction-set version from WS4.3 lockfile hash, timestamp, surface), model version attribution in improvement signals. Entry: WS2.3 sidechain transcript + WS4.3 lockfile stable + WS5.3 trace query delivered.
- **WS10 — Second model review** — challenger trigger at DoR sign-off boundary (independent assessment, informs not blocks), challenger calibration over time. Entry: WS9 agent identity delivered + WS1.4 hook consumer interface stable.
- **WS11 — Enterprise federation and OST visualisation** — cross-organisation trace federation with pseudonymisation model, Opportunity Solution Tree connected graph visualisation (requires WS5 assumption cards at 3-team-scale adoption). Entry: WS5.3 adopted by 3+ squads + WS9.1 data governance model.

---

## Commercialisation track — wuce SaaS beta path

**Status: 🟡 Active.**

Status as of 2026-12-06: staging and production are deployed (`workspace/state.json` records deployments to both and a staging deploy run that passed deploy, smoke and real-staging checks; the Fly apps are `skills-framework` and `wuce-staging`). Whether any paying customers exist: operator to confirm. The sections below were written on 2026-07-14 and are annotated where later evidence changes them.

This track is parallel to, not part of, the Phase 1–6 platform-maturity numbering above. Phases 1–6 track the skills-platform's own governance maturity (distribution, enforcement, autoresearch, policy lifecycle); this track is the go-to-market path for `wuce` — the hosted, commercial delivery surface of that same platform (the web-UI layer, §Web UI layer in `tech-stack.md`) — reaching its first real beta customers.

**Outcome:** wuce operates safely as a real product with paying, external teams — not just a solo-operator tool — with tenant isolation, per-person roles, a rehearsal environment before production, and deterministic coverage of the flows that would cost the business its first customers' trust if broken.

### Shipped

- **Multi-auth** — GitHub OAuth, Google OAuth, email/password (`2026-07-01-landing-auth-billing`, merged 2026-07-05)
- **Billing** — Stripe checkout, webhook, billing portal (`2026-07-01-landing-auth-billing`); several post-merge fixes (form-parsing, plan-limit gating, GitHub OAuth first-login bug) landed 2026-07-06–09
- **Multi-tenancy foundation (ADR-025)** — application-layer tenant_id scoping across 6 phases: authz guard, identity resolution, storage scoping, Postgres/Redis persistence, rate-limit isolation, security hardening (`2026-06-22-wuce-multi-tenancy`)
- **Admin role + billing-gate bypass** — role-based access foundation (`2026-07-03-admin-role-panel`, arl-s1–s4)
- **Per-person roles across auth providers (`2026-07-09-team-identity-roles`)** — DoD-complete (8/8 stories, 2026-07-13), admin/engineer/product/viewer role model, schema validated for real at 100-member scale (tir-s6, re-verified against real Postgres 2026-07-14). (Update 2026-12-06: the defect `tir-s9` is `definition-of-done` and merged in `.github/pipeline-state.json`; all 9 stories of this feature are at definition-of-done.)
- **Beta infra epics 1–2 (`2026-07-09-beta-readiness-infra`)** — feature flags (PostHog, tenant-targeted) and staging-environment code/config (Fly + Neon + Upstash) DoD-complete (2026-07-14). (Update 2026-12-06: all 17 stories of `2026-07-09-beta-readiness-infra` are at definition-of-done, including `bri-s3.3` and `bri-s1.4`.)

### Immediate blockers to first beta (listed 2026-07-14; status as of 2026-12-06)

1. **`tir-s9`** (merge the shared-tenant role-resolution fix). **Resolved.** Evidence: story `tir-s9` is `definition-of-done` with `prStatus: merged` in `.github/pipeline-state.json`.
2. **`bri-s3.3`** (the multi-user-within-tenant journey spec). **Resolved.** Evidence: story `bri-s3.3` is `definition-of-done` with `prStatus: merged`.
3. **Live infrastructure provisioning.** **Resolved** for staging and deployed to production. Evidence: `fly.staging.toml` and `fly.toml` exist, and `workspace/state.json` records deployments to staging and production and a staging deploy run that passed deploy, smoke and real-staging checks. Whether each backing service (Neon, Upstash, PostHog staging project) exists as the stories assumed was not checked separately.
4. **`bri-s1.4`** (`identifyTenantGroup()` never called from a live request path). **Resolved.** Evidence: story `bri-s1.4` is `definition-of-done` with `prStatus: merged`. Whether the group records now populate in PostHog was not checked.

### Path to beta

1. The four blockers above, each marked with its status as of 2026-12-06.
2. First beta customer(s) onboarded as a real team (not solo), exercising the per-person role model for the first time outside of test data.
3. Beta feedback informs the deferred items below — none of them block first beta, but real usage should decide which to prioritize next, not upfront guesswork.

### Deferred past first beta (from discovery Out-of-Scope sections)

- Self-serve team/org creation and invite flow (`team-identity-roles`)
- Per-seat/usage-based Stripe billing (`team-identity-roles`)
- Full feature-access matrix across every screen, beyond the one proven role-gated feature (`team-identity-roles`)
- Multi-team switching UX (schema supports it; UI doesn't yet) (`team-identity-roles`)
- Self-serve staging, multi-region/HA staging, canary/blue-green deploys (`beta-readiness-infra`)
- Full production monitoring/alerting overhaul (`beta-readiness-infra`)
- LLM evals, A/B flag testing, span-level pipeline events, frontend group analytics (`posthog-llm-analytics`)
- Self-serve signup/waitlist, profile pages, email/magic-link invites, org onboarding wizard, interactive tutorial (`beta-entry-experience`)

### Flagged for reconsideration (deferred for schedule reasons, not low value — reviewed 2026-07-14)

A cross-feature scope review found several deferred items that read as genuinely low-priority in isolation but become real gaps once paying customers and real usage exist. None block first beta; all are worth revisiting once beta traffic makes them concrete rather than hypothetical:

- **Cross-tenant prompt-cache leak mitigation is incomplete, not just deferred** (`wuce-multi-tenancy` Decision 8) — the cache-scope embedding logic exists but session threading into the call stack was never activated, so cache entries are not reliably scoped per tenant. This is a live, unclosed cross-tenant data-boundary gap, not a nice-to-have — worth its own fix-forward story before beta, not just a "revisit later" note. Status: Unchecked. `src/web-ui/adapters/cache-key.js` exists and `src/modules/skill-turn-executor.js` references cache keys; whether session threading is now active was not checked.
- **CSRF tokens on POST endpoints** (`security-perf-hardening`) — deferred as a separate story; matters more once billing/admin forms are reachable by paying customers. Status: Open, partly addressed. Many fixes have shipped since (for example `2026-08-27-csrf-token-not-persisted-across-restart`, `2026-10-08-journeys-csrf-guard-gap`, `2026-10-24-dashboard-skill-start-csrf`, `2026-11-20-e2e-session-reseed-csrf`, all at definition-of-done), but `2026-08-17-remaining-csrf-form-coverage` is still at stage definition, and whether the original story is complete was not checked.
- **Distributed rate limiting is in-process-only** (`wuce-multi-tenancy` Decision 7, echoed in `security-perf-hardening`) — fine solo, breaks the moment Fly scales beyond one machine. Status: Unchecked. `src/web-ui/middleware/rate-limiter.js` exists; whether it is shared across machines was not read.
- **Self-serve team invite flow** (`team-identity-roles`) — every beta customer today requires the operator to manually add teammates, direct friction on the exact thing beta is testing. Status: Done in its stories. `2026-08-14-wuce-self-serve-invites` has 6 stories at definition-of-done, although its own feature-level stage still reads branch-setup, which should be reconciled.
- **No audit log of admin credit top-ups** (`admin-role-panel`) — matters once real money moves and a customer disputes a balance. Status: Unchecked. Related features exist (`2026-07-23-credits-admin-topup-tenant-check-fix` at definition-of-ready, `2026-09-12-res-s2-audit-log-fields` at branch-complete); whether a top-up audit log exists was not checked.
- **GitHub OAuth users can't get admin, only email-auth users can** (`admin-role-panel`) — inconsistent with the primary auth path, likely to surface as a support request. Status: Unchecked.
- **Session-ID rotation on privilege escalation** (`security-perf-hardening`) — more relevant now that per-person roles exist and can change mid-session. Status: Unchecked. `src/web-ui/middleware/session.js` mentions rotation; it was not read for this purpose.
- **Full production monitoring/alerting overhaul** (`beta-readiness-infra`) — staging rehearsal doesn't cover live incident detection once real customer traffic exists. Status: Unchecked. The reactive-work features `2026-11-08-incident-triage-and-respond` and `2026-11-08-cicd-observability-hardening-automation` address parts of it; the overhaul itself was not mapped.
- **Cross-tenant pipeline-state leak fix** (`2026-10-29-cross-tenant-pipeline-state-leak-fix`) — at stage `review` since 2026-10-29; the first item in this list already treats cross-tenant gaps as a pre-beta need. Decision pending: the operator has not yet said whether it is still wanted (`artefacts/2026-12-06-product-context-refresh/decisions.md`, D4). Status: Open.

---

## Tracks added since the phases were written

Status as of 2026-12-06. These tracks are not in the phase numbering above. Stages are the feature-level `stage` in `.github/pipeline-state.json`; a feature's stories can be further along than its own stage field shows.

- **Reactive and operational work** (mission, "Reactive and operational work", added 2026-11-08): `2026-11-08-unified-reactive-proactive-visibility`, `2026-11-08-cicd-observability-hardening-automation`, `2026-11-08-programme-entry-points`, `2026-11-08-incident-triage-and-respond` and `2026-11-08-deferred-decision-follow-through`, each at definition-of-ready with some stories already at definition-of-done. The fifth, `deferred-decision-follow-through`, is not listed in the mission.
- **Customer journeys:** `2026-10-05-customer-journey-as-first-class` (definition-of-done, 14 stories), `2026-10-11-journey-cx-redesign` (definition-of-ready), `2026-10-14-journey-authoring-experience` (definition-of-done), plus many journey fixes.
- **Products and dashboard:** product rollup, repository connection, navigation and dashboard triage features (for example `2026-07-16-product-rollup`, `2026-09-02-product-dashboard-triage`, `2026-11-15-products-list-page`), and `2026-09-14-production-always-on`.
- **Playback and capture:** `2026-10-07-feature-playback-demo-with-video-and-or-screens-` (released), `2026-10-19-real-playback-capture-automation` and `2026-10-20-production-playback-capture`.
- **Design quality:** `2026-09-18-design-system-adoption` (definition-of-ready, 7 stories at definition-of-done) and `2026-12-06-design-mockup-generation` (benefit-metric stage). Deferred from the mock-up feature's discovery: importing Figma links or images, multi-screen clickable flows, automatic comparison of the built screen with the mock-up, and editing by dragging. A separate story map redesign, starting from the "Summary with pills" view, is planned and not started.
- **Test and CI reliability (November 2026):** a run of short-track features at definition-of-done, for example `2026-11-17-testing-cicd-audit`, `2026-11-18-flake-policy`, `2026-11-20-ci-speed` and `2026-11-19-promotion-safety`.
- **Ideations without a direction decision:** `2026-11-11-web-ui-platform-fit` and `2026-11-11-framework-scaling-and-architecture-evolution` (both at ideation).

---

## What is not on the roadmap

- The platform is not a full design editor — it generates mock-ups only as a guide for human approval (see `constraints.md` item 10, changed 2026-12-06)
- The platform does not replace Jira, Confluence, or project management tooling
- The platform does not host a persistent agent runtime
- The platform does not make compliance decisions — it produces compliance evidence for human review
- The platform does not provide continuous discovery tooling, product strategy visualisation, or OKR management (OST visualisation in Phase 6 is a data query view, not a product strategy tool)
- The platform does not manage POLICY.md floors autonomously — the improvement loop proposes; humans review and approve at every stage without exception
