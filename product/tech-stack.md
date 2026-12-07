# Product: Skills Platform — Tech Stack and File Structure

**Document type:** Product reference — technical architecture and file layout
**Last updated:** 2026-12-06 (refreshed against the repository by story pcx-s1, `artefacts/2026-12-06-product-context-refresh/`)

**Sections reviewed in this refresh:** Architectural framing, Repository structure, Runtime dependencies, Web UI layer, E2E test infrastructure. **Not reviewed** (written April to May 2026 and may be stale): Surface adapter interface, `standards/index.yml`, `context.yml` example, Workspace primitives, Decision trace schema, MCP server configuration, Phase 4 enforcement architecture.

---

## Architectural framing

The skills platform has two parts. The governance layer (skills, standards, templates, artefacts, pipeline state) is file-system-native: every structural element is a file in a git repository, and agents run on standard continuous integration (CI) with no hosted agent service. The web product (`wuce`, under `src/web-ui/`) is a hosted web service on Fly with Postgres, Redis, Stripe billing, PostHog analytics and email, used by teams through a browser. How these two relate to constraint 11 (no persistent agent runtime dependency) is being clarified; see `artefacts/2026-12-06-product-context-refresh/decisions.md`, decision D1.

### Harness engineering vocabulary

The field has coalesced around "harness engineering" as the practice of configuring everything around an agent — system prompt, tools/MCPs, context, sub-agents — to improve reliability. SKILL.md files are the primary harness surface. The four configuration levers:

1. **System prompt** — `copilot-instructions.md` (always-on) and SKILL.md files (phase-sequenced progressive loading)
2. **Tools / MCPs** — MCP server configuration in `context.yml`; credentials in secrets store, never in configuration files
3. **Context** — `context.yml` and assembled standards documents; delivery surface classification injected at story start
4. **Sub-agents** — dev / review / assurance / improvement agent roles, each with a distinct SKILL.md

"Skills pipeline" and "governed instruction delivery" remain the primary vocabulary for stakeholder and regulatory audiences. "Harness engineering" is the engineering-layer vocabulary for contributors and the improvement loop.

---

## Repository structure

### Platform repository (core tier)

Top-level folders as of 2026-12-06:

```
skills-repo/
├── skills/<name>/SKILL.md           # One folder per skill (the instruction set an agent follows)
├── standards/                       # Discipline standards, routed by standards/index.yml, each with POLICY.md floors
├── templates/                       # Artefact templates (discovery, story, test-plan, benefit-metric, decision-log, ...)
├── src/                             # Product and governance code: web-ui/ (wuce), enforcement/, improvement-agent/,
│                                    #   trace-registry/, surface-adapter/, approval-channel/, teams-bot/, and others
├── scripts/                         # Check, build, deploy and pipeline scripts (run-all-tests.js, register-deferral.js, ...)
├── tests/                           # Unit and check scripts (tests/check-*.js are discovered automatically); tests/e2e/ holds Playwright specs
├── artefacts/                       # One folder per feature: discovery, stories, test plans, DoR, decisions, research
├── workspace/                       # Session state, learnings, capture log, incident records, eval results
├── product/                         # Standing product context: mission, roadmap, constraints, tech-stack, decisions
├── docs/                            # As-built references, runbooks, onboarding, model risk
├── .github/                         # context.yml, pipeline-state.json, architecture-guardrails.md, workflows/, copilot-instructions.md
├── bin/ and cli/                    # The `skills` command-line interface (advance, gate-advance, and others)
├── dashboards/, fleet/, contexts/, eval-config/
├── Dockerfile, fly.toml, fly.staging.toml   # Deployment of the web product (production and staging on Fly)
└── package.json
```

Skill count (folders containing a SKILL.md): 52

The authoritative list of skills is the `skills/` folder itself. Earlier versions of this file showed a different layout (skills inside a core subfolder, a surfaces folder and a decisions file at the repository root); none of that matched the repository.

---

## Surface adapter interface <!-- ADDED: 2026-04-09 -->

The brain's relationship to any delivery surface is through a uniform interface. The brain never branches on surface type internally.

**Contract:**
```typescript
execute(surface: SurfaceType, context: StoryContext) → AdapterResult

type SurfaceType = 'git-native' | 'iac' | 'saas-api' | 'saas-gui' | 'm365-admin' | 'manual'

type AdapterResult = {
  status: 'complete' | 'blocked' | 'failed'
  evidence: string[]          // verification evidence for DoD gate
  traceRef: string            // reference to execution trace
  dodGate: DoDGateResult
}
```

Each file in `surfaces/` is the implementation of this interface for that surface type. The assurance agent receives an `AdapterResult` — it does not know which surface produced it. Surface-specific complexity is entirely behind the adapter.

---

## `standards/index.yml` — routing table

```yaml
version: "1.0"
disciplines:
  software-engineering:
    core: standards/software-engineering/core.md
    policy-floor: standards/software-engineering/POLICY.md
    injection-points: [tdd, bootstrap, release, review]
  security-engineering:
    core: standards/security-engineering/core.md
    policy-floor: standards/security-engineering/POLICY.md
    injection-points: [release, review, assurance]
  quality-assurance:
    core: standards/quality-assurance/core.md
    policy-floor: standards/quality-assurance/POLICY.md
    surface-variants:
      saas-gui: standards/quality-assurance/saas-gui-variant.md
      manual: standards/quality-assurance/manual-variant.md
    injection-points: [tdd, release, assurance]
```

---

## `context.yml` — context configuration

```yaml
squad: "payments-core"
tribe: "payments"
domain: "payments"
# delivery-surface: declared here (Path B) or resolved from EA registry (Path A - Phase 2+)
# Both paths are permanently valid. Multi-surface: delivery-surface: [git-native, saas-gui]
delivery-surface: "git-native"
regulatory-frameworks: [RBNZ, PCI-DSS]
discipline-tags: [software-engineering, security-engineering, regulatory-compliance]

design:
  design-system: "xxx"
  accessibility-level: "WCAG-2.1-AA"

security:
  secret-scanning: "trufflehog"
  dependency-scanning: "trivy"
  owasp-target-level: "OWASP-Top-10-2021"

quality:
  coverage-threshold: 80
  e2e-framework: "playwright"

regulatory:
  pci-dss-level: "Level-1-SAQ"
  rbnz-model-risk: true
```

---

## Workspace primitives

### `workspace/state.json` — durable state and checkpoint <!-- ADDED: 2026-04-09 -->

Dual purpose: (1) cross-session continuity — written at session end so a new session can resume; (2) mid-session checkpoint — written at each phase boundary so a crashed or intentionally-exited session leaves recoverable state. Same file, same write, both purposes served by every phase boundary write.

```json
{
  "cycle": {
    "discovery": {
      "problemStatement": "",
      "benefitMetric": { "metric": "", "baseline": 0, "target": 0, "timebound": "" },
      "surfaceType": "git-native",
      "completedAt": "2026-04-09T09:00:00Z"
    },
    "spike": {
      "recommendation": "",
      "decision": "",
      "completedAt": null
    },
    "stories": [],
    "readiness": { "gate": "pass|fail|pending", "blockers": [] }
  },
  "execution": {
    "storyId": "",
    "skillSetHash": "",
    "phase": "implementation|review|assurance",
    "status": "inProgress|completed",
    "traceRef": ""
  },
  "improvement": {
    "cycleId": "",
    "tracesAnalysed": 0,
    "failurePatternsFound": 0,
    "stalenessSignalsFound": 0,
    "proposalsWritten": [],
    "pendingHumanInput": [],
    "status": "inProgress|completed"
  }
}
```

**Phase boundary ownership:**

| Phase | Skill | Writes |
|---|---|---|
| Discovery | discovery | `state.cycle.discovery` |
| Spike | spike | `state.cycle.spike` |
| Story decomposition | story-decomp | `state.cycle.stories` |
| DoR gate | dor-gate | `state.cycle.readiness` |
| Story start | bootstrap | `state.execution` (inProgress) |
| Story completion | trace | `state.execution` (completed) |
| Improvement cycle | improvement-agent | `state.improvement` |

### `workspace/learnings.md` — rendered view <!-- ADDED: 2026-04-09 -->

Generated from `state.json` at session start. Optimised for the agent's context window. Not the source of truth — `state.json` is. Can be restructured as context engineering improves without touching the durable record.

```markdown
# Session context — {date}

## Last completed phase
[Read from state.cycle]

## Active story
[Read from state.execution if status = inProgress]

## Improvement cycle status
[Read from state.improvement]

## Pending human input
[Read from state.improvement.pendingHumanInput]

## Next action
[Derived from state]
```

### `workspace/suite.json` — living eval regression suite

```json
{
  "suite": [
    {
      "id": "suite-001",
      "description": "TDD skill must produce failing test before implementation",
      "skill": "tdd",
      "surface": "git-native",
      "expected": "failing-test-present-before-implementation-commit",
      "failurePattern": "agent implemented first, added tests after",
      "signalType": "failure",
      "added": "2026-04-07",
      "addedBy": "assurance-agent"
    }
  ]
}
```

`signalType` is either `failure` (added from failure signal) or `staleness` (added from staleness signal — guards against re-introduction of a removed constraint).

### `workspace/results.tsv` — performance watermark

```
timestamp	skill-set-hash	surface-type	suite-pass-rate	full-score	gate-verdict
2026-04-09T09:00:00Z	sha256:abc123	git-native	0.92	0.87	pass
2026-04-09T14:30:00Z	sha256:def456	git-native	0.94	0.89	pass
```

Watermark for a given skill/surface combination = highest `full-score` recorded. Any run scoring below watermark fails the gate.

### `workspace/traces/` — queryable trace interface <!-- ADDED: 2026-04-09 -->

Traces are written as JSONL files during execution (not on completion). Each trace has an `inProgress` state that transitions to `completed` on clean exit.

The improvement agent queries traces through a structured filter interface — not full directory scans:

```typescript
getTraces(filter: {
  surface?: SurfaceType
  skill?: string
  signalType?: 'failure' | 'staleness'
  after?: ISO8601Date
  before?: ISO8601Date
  minMargin?: number   // for staleness queries: minimum over-satisfaction margin
}) → TraceRecord[]
```

This interface is designed to promote to the Phase 3 cross-team trace registry without schema changes. Additional filter dimensions (squad, tribe, domain) are added in Phase 3 without breaking existing queries.

### `workspace/proposals/` — improvement agent proposed diffs

Each proposal is a directory containing:
- `diff.md` — proposed SKILL.md change
- `evidence/` — failure or staleness traces that motivated it
- `rationale.md` — improvement agent's analysis
- `precheck.md` — challenger pre-check result (Phase 2+)
- `selfReflection.md` — anti-overfitting gate result

---

## Decision trace schema

```json
{
  "traceId": "uuid",
  "storyId": "PROJ-123",
  "agentRole": "assurance",
  "timestamp": "2026-04-09T09:00:00Z",
  "status": "inProgress|completed",
  "skillSetHash": "sha256:abc123",
  "standardsInjected": [
    "software-engineering/core.md@v1.2",
    "security-engineering/core.md@v1.1"
  ],
  "surfaceType": "git-native",
  "gateVerdict": "pass",
  "evalSuitePassRate": 0.92,
  "fullScore": 0.87,
  "watermarkDelta": "+0.02",
  "stalenessFlags": [],
  "policyFloorChecks": [
    { "floor": "automated-test-suite-required", "result": "pass" }
  ]
}
```

---

## MCP server configuration <!-- UPDATED: 2026-04-09 -->

The Atlassian toolchain integration uses the community `mcp-atlassian` server. Credentials are never in `context.yml` — they live in the secrets store and are fetched by the proxy at call time.

```yaml
# context.yml — reference secret name, not the credential
mcp:
  atlassian:
    type: url
    server: mcp-atlassian
    auth: secrets-store
    secretRef: BITBUCKET_PAT          # Name of secret in Bitbucket pipeline secrets
    bitbucket-url: https://bitbucket.org
    jira-url: https://jira.org
```

---

## Runtime dependencies

Runtime dependencies in `package.json` as of 2026-12-06, and what each is used for. A check script (`tests/check-pcx-s1-tech-stack.js`) fails if a runtime dependency is missing from this table.

| Dependency | Used for |
|---|---|
| `@upstash/redis` | Redis client for the session store and capture nonces (`src/web-ui/adapters/session-redis.js`, `capture-nonce-store.js`) |
| `bcrypt` | Password hashing for email and password sign-in (`src/web-ui/modules/password.js`) |
| `drawflow` | The node canvas used by the customer journeys pages (`src/web-ui/routes/journey.js`, `journeys.js`) |
| `mermaid` | Diagram rendering in the as-built diagram pages (`src/web-ui/routes/as-built-diagrams.js`) |
| `passport` | Authentication middleware framework for the magic-link strategy (`src/web-ui/auth/magic-link-strategy.js`) |
| `passport-magic-login` | Email magic-link sign-in (`src/web-ui/auth/magic-link-strategy.js`) |
| `pg` | Postgres client for journeys, ideas, the sync log and exports (`src/web-ui/adapters/journey-store-pg.js`, `sync-log.js`, `ideas-store-pg.js`) |
| `pino` | Structured logging (`src/web-ui/logger.js`) |
| `posthog-node` | Analytics, feature flags and error capture (`src/web-ui/modules/posthog-config.js`, `error-capture.js`) |
| `resend` | Sending email (sign-in links) from `src/web-ui/server.js` |
| `stripe` | Billing: checkout, webhook and portal (`src/web-ui/modules/stripe-client.js`) |

Development dependencies: `@playwright/test` (browser tests) and `jsdom`.

---

## Web UI layer (wuce)

The platform includes a browser product, `wuce`, delivered as a Node.js HTTP server with no web framework (`http.createServer()`, route matching in `src/web-ui/server.js`, and string-built HTML pages). It started in May 2026 as a skill session interface and is now a multi-tenant hosted product.

### What it covers

The authoritative route list is the files in `src/web-ui/routes/` (41 at the time of writing). By layer:

- **Authentication and accounts:** GitHub OAuth, Google OAuth, email and password, email magic link, account linking, client login (`auth.js`, `auth-email.js`, `account-linking.js`, `client-login.js`).
- **Billing:** Stripe checkout, webhook and portal (`billing.js`).
- **Tenants and roles:** application-layer tenant isolation (ADR-025 in `.github/architecture-guardrails.md`), per-person roles, team management, organisation activation, impersonation, admin credit tools (`team-management.js`, `org-activation.js`, `org-conversion.js`, `impersonation.js`, `admin-credits.js`).
- **Skill sessions:** model-driven chat sessions for each skill, streaming responses, artefact preview, commit and sign-off (`skills.js`, `artefact.js`, `execute.js`, `sign-off.js`, `annotation.js`, `export.js`).
- **Products and features:** products, features, the dashboard and kanban views, pods, product repositories (`products.js`, `features.js`, `dashboard.js`, `pods.js`, `product-repo.js`).
- **Customer journeys:** journeys and their stages, with a node canvas (`journey.js`, `journeys.js`).
- **Playback and capture:** feature playback evidence and automated capture (`playback.js`, `playback-evidence.js`, `capture-worker-auth.js`).
- **Signals and diagrams:** the signals panel and as-built diagrams (`signals.js`, `signals-panel.js`, `as-built-diagrams.js`, `as-built-system-architecture.js`).
- **Public pages and health:** landing, public, health and version (`landing.js`, `public.js`, `health.js`, `version.js`).

### Deployment shape

- **Hosting:** Fly. Production is the `skills-framework` app (`fly.toml`) and staging is `wuce-staging` (`fly.staging.toml`), both in the Sydney region, built from the repository `Dockerfile`. The deploy workflow is `.github/workflows/staging-deploy.yml`; read it for the promotion path to production.
- **Data:** Postgres through `pg` and Redis through Upstash. The roadmap's commercialisation track names Neon for staging Postgres. Whether an in-memory fallback still exists when Redis is not configured was not re-verified in this refresh.
- **Models:** the turn executor (`src/modules/skill-turn-executor.js`) calls both `api.anthropic.com` and `api.githubcopilot.com`. Which is used when, and model routing, are set in configuration; this file does not describe them.
- **Other services:** Stripe (billing), PostHog (analytics, feature flags, error capture) and Resend (email).

### Runtime rules that still hold

- Node.js CommonJS only: `require()`, no ES modules, no TypeScript.
- No web framework such as Express: `http.createServer()` with route matching in the server.
- Injectable adapters (D37): every external dependency is wired through a setter, and default stubs throw rather than return null. The rule is defined in `CLAUDE.md`.
- `req.session.accessToken` is the canonical field for the GitHub token; never `req.session.token`.
- Full-page handlers use `renderShellWithNav` (see `.github/architecture-guardrails.md` and `web-ui-patterns.md`).

### Key source files

| File | Purpose |
|------|---------|
| `src/web-ui/server.js` | HTTP server entry point and dependency wiring |
| `src/web-ui/routes/` | Route handlers by area (see above) |
| `src/web-ui/adapters/` | Injectable adapters for storage, fetching and writing |
| `src/web-ui/modules/` | Billing, analytics, passwords, error capture and similar modules |
| `src/modules/skill-turn-executor.js` | Model call for a skill turn, streaming and non-streaming |
| `src/web-ui/public/` | Static assets |
| `docs/web-ui-skill-session-as-built.md` | As-built reference for the skill session layer (written May 2026; not re-verified) |
| `docs/web-ui-file-index.md` | File index for the web UI layer (not re-verified) |

The PAT value never appears in any tracked file. The MCP proxy fetches it from the secrets store at call time using the `secretRef` name.

---

## Changelog

| Date | Change | Section |
|---|---|---|
| 2026-04-09 | Surface adapter interface section added — `execute(surface, context) → result` contract | §Surface adapter (new) |
| 2026-04-09 | `surfaces/interface.md` added to repository structure | §Repository structure |
| 2026-04-09 | `workspace/state.json` — dual purpose formalised; full schema with cycle/execution/improvement layers; phase boundary ownership table | §state.json |
| 2026-04-09 | `workspace/learnings.md` — reframed as rendered view generated from state.json | §learnings.md |
| 2026-04-09 | `workspace/traces/` — queryable `getTraces(filter)` interface; inProgress trace state | §traces |
| 2026-04-09 | `workspace/proposals/` — precheck.md added to proposal directory | §proposals |
| 2026-04-09 | `workspace/suite.json` — `signalType` field added (failure vs staleness) | §suite.json |
| 2026-04-09 | Decision trace — `status`, `stalenessFlags` fields added | §Decision trace |
| 2026-04-09 | MCP configuration — credentials moved to secrets store; `secretRef` pattern replaces inline credential | §MCP |
| 2026-04-07 | Harness engineering vocabulary; workspace/ directory; workspace primitives initial set | All |
| 2026-04-21 | Phase 4 enforcement architecture section added — shared governance package (ADR-013), enforcement spoke adapters, `pipeline-state.json` formal fields | §Phase 4 enforcement (new) |
| 2026-12-06 | Refreshed against the repository (pcx-s1): framing, repository structure, runtime dependencies table, Web UI layer, E2E infrastructure and CI jobs; corrected the claims that nothing is hosted, that there are no dependencies, that nothing is persisted, and the skill count; unreviewed sections are listed at the top | §Framing, §Repository structure, §Runtime dependencies, §Web UI layer, §E2E |

---

## Phase 4 enforcement architecture <!-- ADDED: 2026-04-21 -->

Phase 4 introduces a shared governance package (ADR-013) that all enforcement surface adapters call through. No surface reimplements governance logic independently.

### Shared governance package — three-operation contract

```javascript
// All operations are pure: no side effects beyond the outputs described.
// Called by every surface adapter in exactly this sequence.

resolveAndVerifySkill(skillName, lockfileEntry)
// → { skillPath, contentHash, verified: boolean }
// Reads the SKILL.md at the resolved path, computes SHA-256, compares to lockfileEntry.hash.
// Returns verified: false (not an exception) on mismatch — adapter decides whether to block.

evaluateGateAndAdvance(storyId, gateId, evidenceFields, pipelineState)
// → { verdict: 'pass' | 'fail' | 'warn', advancedTo: phase | null, gateRecord }
// Reads evidence fields from pipelineState for the named gate. Does not check stage alone (ADR-002).
// Writes the gate record to pipelineState in-memory. Caller persists.

writeVerifiedTrace(tracePayload, destination)
// → { traceRef: string, written: boolean }
// Writes a completed trace entry with hash, model version, standards injected, gate verdict.
// destination is 'workspace/traces/' for in-flight; 'traces/' branch for post-merge.
```

### Enforcement spoke adapters

| Adapter | Surface | Mechanism | Delivery |
|---------|---------|-----------|----------|
| `p4-enf-mcp` | VS Code, Claude Code | MCP tool boundary — governance package called at tool invocation | Phase 4 |
| `p4-enf-cli` | Regulated contexts, CI | CLI prompt injection — governance package called at command entry point | Phase 4 |

Spike B1 verdict determines whether MCP boundary is structurally enforced or conventionally enforced. If B1 resolves unfavourably (boundary is bypassable), `p4-enf-mcp` isolation guarantees are scoped to CLI-first surfaces. Phase 5 WS2 (subagent isolation) accounts for both outcomes.

### `pipeline-state.json` formal fields added in Phase 4

Fields now declared in `pipeline-state.schema.json` (ADR-003 compliance):

| Field | Type | Purpose |
|-------|------|---------|
| `regulated` | boolean | Activates H-NFR2, H-NFR3 DoR hard blocks; restricts permission tiers |
| `complianceProfile` | `"standard" \| "regulated"` | Surface-level compliance profile; read by governance package |
| `dorStatus` | `"not-started" \| "in-progress" \| "signed-off"` | Gate evidence field for DoR (not stage-proxy — ADR-002) |

Field `oversightLevel: low/medium/high` is present in pipeline-state data as an informal convention. Phase 5 WS2 prerequisite promotes it to a formally declared schema field before WS2 and WS3.3 depend on it.

### Phase 5 additions (upcoming — not yet delivered)

The following Phase 5 primitives will be added to this section on delivery:

- **Hook event schema (WS1.1)** — typed pre-tool / post-tool / turn-start / turn-end event vocabulary; written to sidechain transcript by governance package.
- **Capability manifest in SKILL.md (WS2.1)** — declared required capabilities per skill; validated at invocation time against permission tier.
- **Consumer lockfile (WS0.1)** — per-release lockfile with per-skill hash pinning; read by `resolveAndVerifySkill` as the authoritative hash source at invocation time.
- **`oversightLevel` formal schema field (WS2 prerequisite)** — promoted from informal convention to declared field in `pipeline-state.schema.json`.

---

## E2E test infrastructure (wuce.17) <!-- ADDED: 2026-05-06 -->

The web UI feature (wuce) introduces a Playwright-based E2E test layer as a complement to the existing Node.js unit suite. This section documents the stack additions and the structural rules that govern E2E testing (ADR-018).

### E2E testing stack

| Layer | Tool | Scope |
|-------|------|-------|
| Unit + integration | Node.js `assert` / custom `async test()` helper | Backend logic, route handlers, adapters |
| E2E (browser) | Playwright `@playwright/test` (devDependency) | Full browser HTTP+DOM; verification of rendering, routing, and session lifecycle |

### File structure

```
playwright.config.js              # Runner config at repo root; testDir is tests/e2e/, the webServer starts src/web-ui/server.js in NODE_ENV=test
tests/e2e/
├── fixtures/                     # Auth bypass and staging auth fixtures
├── *.spec.js                     # About 100 Playwright specs (one or more per story)
└── capability-matrix.json        # Registry of specs; a spec not registered here fails a CI check
```

### npm scripts

| Script | Purpose |
|--------|---------|
| `npm run test:e2e` | Run the full local E2E suite (Playwright, headless Chromium) against a test-mode server |
| `npm run test:e2e:ui` | Open Playwright UI mode for local debugging |
| `npm test` | Unit and check-script chain only (`scripts/run-all-tests.js`); never includes Playwright |

### Auth bypass pattern

The auth bypass is a Playwright fixture in `tests/e2e/fixtures/auth.js`. It injects a synthetic `session_id` cookie and re-seeds the session through `GET /test/session` before each test. The `/test/*` endpoints are available only when `NODE_ENV=test` (or with a staging bypass secret and header). It does not modify any production `src/` file.

### CI integration

Three Playwright jobs live in `.github/workflows/e2e.yml`, switched on by flags in `.github/context.yml`:

- `e2e` (`audit.e2e_tests: true`) runs the local suite against a mocked test server on every pull request. It is non-blocking: the run step uses `continue-on-error: true`, so failures appear as a signal and do not block merge.
- `scenario-a-staging-e2e` (`audit.staging_e2e_scenario_a: true`) runs real-staging scenario A and is **blocking**.
- `scenario-b-staging-e2e` (`audit.staging_e2e_scenario_b: true`) runs real-staging scenario B and is **blocking**.

Playwright traces and screenshots on failure are uploaded as artefacts.

### Governing decision

ADR-018 (`.github/architecture-guardrails.md`): Playwright is the sole E2E framework. All browser-facing AC verification must be in `tests/e2e/`. The unit chain is immutable.
