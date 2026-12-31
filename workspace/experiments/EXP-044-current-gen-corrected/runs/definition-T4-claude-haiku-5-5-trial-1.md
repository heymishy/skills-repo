# /definition: Automated Dependency Security Scanning

**Non-interactive run.** I cannot read or write files in this environment, so the artefacts below are the full content to save, not confirmations that files exist. I also could not check `reference/`, `.github/architecture-guardrails.md`, `.github/standards/index.yml`, or `.github/pipeline-state.json`. Those checks are marked where they affect the output.

## Entry condition check

- Discovery artefact: provided, Status Approved (Chris Walker, 2026-04-18). ✅
- Benefit-metric artefact: provided, Status Active, two metrics with targets (M1, M2). ✅
- Reference materials: not checked (no file access).

## Step 1: Feature scope

> **Discovery loaded:** Automated Dependency Security Scanning
> **MVP scope items found:** 4
> **Benefit metrics found:** 2 (M1 CVE exposure window, M2 High-severity CVE merge rate)
> **Personas identified:** Platform Engineer, Security Engineer, Squad Tech Lead

## Step 1.5: Architecture constraints

`.github/architecture-guardrails.md` could not be read. Proceeding without the guardrail check. Stories below carry only the discovery constraints. Re-run once the guardrails file is confirmed.

## Step 2: Slicing strategy

**Recommended: 4, Risk-first.** The discovery's own assumptions are unverified: scanner compatibility with the current GitHub org plan, and the scanner's impact on the 3-minute pipeline budget. Risk-first puts a viability spike first, so the blocking gate is not built on an unconfirmed platform.

## Step 3: Epic structure

The feature has 7 stories, under the 8-story threshold, so one epic is enough.

- **Epic 1: Dependency security scanning** (7 stories, risk-first sequence). Grouping rationale: all stories share one scanner, one PR pipeline, and one metric set.

Saved path: `artefacts/automated-dependency-security-scanning/epics/dependency-security-scanning.md`

---

### Epic: Dependency security scanning

**Slicing strategy:** Risk-first
**Metrics served:** M1 (CVE exposure window), M2 (high-severity CVE merge rate)
**Guardrails status:** Not checked (file not readable)

**Goal:** Detect vulnerable dependencies on incoming PRs to main, block merges that introduce CVSS ≥ 7.0 issues, report open vulnerabilities weekly, and auto-raise patch-version updates, within the 3-minute pipeline budget and £3,000/yr cost ceiling.

**Sequence (risk-first):**
1. `scanner-viability-spike`: confirms the platform risk before anything depends on it
2. `pr-dependency-scan-observe`: scan without blocking, to measure real overhead
3. `pr-block-high-severity`: enforce the block
4. `pr-block-reason-summary`
5. `exception-record-audit`: scope addition (see Step 6)
6. `weekly-vuln-digest-slack`
7. `auto-patch-pr`

**Platform-availability gate (D2-platform):** GitHub Actions and the chosen scanner on the current org plan are unverified. Stories 2–7 do not assert plan-specific behaviour until story 1 confirms it. If story 1 fails, stories 2–7 are deferred and a SCOPE decision is logged.

---

### Story 1: `scanner-viability-spike`

**Persona:** Platform Engineer
**So that** the blocking gate is not built on a scanner the org plan cannot run, and the pipeline budget is known before commitment.
**Metric link:** M2 (enables the block gate), constraint 1 and 2.

**Acceptance criteria**
- **AC1:** Given the current GitHub organisation plan, when the chosen scanner is run on a test repository, then the org-plan entitlement is recorded in writing as supported or not supported, without a paid tier upgrade.
- **AC2:** Given a representative PR with a typical dependency footprint, when the scanner runs in the pipeline, then its added duration is recorded and is at most 3 minutes.
- **AC3:** Given the chosen scanner's licensing and runner cost, when annual cost is estimated, then the estimate is recorded and is at most £3,000/yr.
- **AC4:** Given AC1 fails, when the outcome is recorded, then stories 2–7 are marked deferred and a SCOPE decision is logged with a revisit trigger.

**Out of scope:** Choosing between scanner vendors beyond the first viable option; the merge gate itself; container image scanning.

**Dependencies:** None.
**NFR:** Scanner adds ≤ 3 min to the 12-minute baseline (15-minute hard ceiling). Cost ≤ £3,000/yr.
**Architecture constraints:** Not checked (guardrails file not readable).

---

### Story 2: `pr-dependency-scan-observe`

**Persona:** Platform Engineer
**So that** real scan timing and finding volume are measured before any merge is blocked, protecting the pipeline ceiling.
**Metric link:** M2 (baseline for the gate).

**Acceptance criteria**
- **AC1:** Given a PR targeting main, when the pipeline runs, then a dependency vulnerability scan executes on every PR to main.
- **AC2:** Given the scan completes, when the PR is reviewed, then the check result is visible but does not block merge.
- **AC3:** Given a batch of PRs over one week, when pipeline timings are reviewed, then the added scanner duration stays within 3 minutes and total pipeline time stays under 15 minutes.

**Out of scope:** Blocking behaviour (story 3); reason summaries (story 4); scheduled digests.

**Dependencies:** `scanner-viability-spike`
**NFR:** Pipeline total ≤ 15 min, scanner ≤ 3 min.
**Architecture constraints:** Not checked.

---

### Story 3: `pr-block-high-severity`

**Persona:** Squad Tech Lead
**So that** a PR that introduces a known CVSS ≥ 7.0 vulnerability cannot be merged to main without a visible decision.
**Metric link:** M2 (zero unrecorded CVSS ≥ 7.0 merges).

**Acceptance criteria**
- **AC1:** Given a PR that adds or changes a dependency with a CVSS ≥ 7.0 vulnerability, when the scan completes, then the PR check fails and merge is blocked.
- **AC2:** Given a PR that changes no dependencies, when the scan completes, then the check does not block merge, even if pre-existing vulnerabilities exist elsewhere.
- **AC3:** Given a PR blocked by the check, when the author fixes the dependency to a version without CVSS ≥ 7.0, then the check passes on the next run.

**Out of scope:** Custom suppression rules (Phase 2); exception recording (story 5); Jira ticket creation.

**Dependencies:** `pr-dependency-scan-observe`
**NFR:** No added pipeline time beyond story 2.
**Architecture constraints:** Not checked.

---

### Story 4: `pr-block-reason-summary`

**Persona:** Squad Tech Lead
**So that** the tech lead can decide on a blocked PR without opening the scanner report.
**Metric link:** M1 (faster triage shortens exposure time).

**Acceptance criteria**
- **AC1:** Given a blocked PR, when the check fails, then the check summary names each blocking package, CVE identifier, CVSS score, and the first fixed version.
- **AC2:** Given a PR with several blocking findings, when the summary is shown, then all blocking findings are listed, not only the first.
- **AC3:** Given a blocked PR, when the reviewer reads the check output, then it states how to request an exception (see story 5).

**Out of scope:** Summaries of non-blocking findings in the PR check (covered by the digest).

**Dependencies:** `pr-block-high-severity`
**NFR:** None beyond story 3.
**Architecture constraints:** Not checked.

---

### Story 5: `exception-record-audit`

> ⚠️ **SCOPE NOTE: Exception recording was not in the discovery MVP scope.**
> M2's target ("zero merges without a recorded exception") cannot be measured without a way to record one. Custom suppression rules are out of scope, so this is a minimal, manual override only.

**Persona:** Security Engineer
**So that** every merge of a CVSS ≥ 7.0 dependency has a named, auditable approval that the monthly M2 review can count.
**Metric link:** M2 (measurement).

**Acceptance criteria**
- **AC1:** Given a blocked PR, when an authorised approver records an exception with a reason and expiry date, then the block is released for that PR only.
- **AC2:** Given an exception is recorded, when the pipeline audit log is queried, then it shows approver, PR, CVE identifier, reason, and expiry.
- **AC3:** Given an exception expires or the PR is closed, when the next PR scan runs, then the exception no longer applies.

**Out of scope:** Suppression rules applying to future PRs; approval workflow tooling beyond the audit record.

**Dependencies:** `pr-block-high-severity`
**NFR:** Audit records retained for the M2 measurement period, at minimum 12 months (proposed; confirm with the security team).
**Architecture constraints:** Not checked.

---

### Story 6: `weekly-vuln-digest-slack`

**Persona:** Security Engineer
**So that** open dependency vulnerabilities are seen weekly by severity, not only in post-merge audits.
**Metric link:** M1 (visibility of open exposure).

**Acceptance criteria**
- **AC1:** Given the week ends, when the digest job runs, then a message is posted to the security-alerts Slack channel.
- **AC2:** Given open vulnerabilities across main, when the digest is posted, then they are grouped by severity with counts and CVE identifiers.
- **AC3:** Given no open vulnerabilities, when the digest runs, then it posts a message stating zero open findings, not silence.

**Out of scope:** Jira ticket creation; per-team routing; historical audits.

**Dependencies:** `pr-dependency-scan-observe`
**NFR:** Digest contains dependency metadata only (Internal classification). No secrets or source content.
**Architecture constraints:** Not checked.

---

### Story 7: `auto-patch-pr`

**Persona:** Platform Engineer
**So that** patch-version fixes reach main quickly without a quarterly manual review.
**Metric link:** M1 (directly shortens CVE exposure).

**Acceptance criteria**
- **AC1:** Given a dependency has a patch-version update available, when the scheduled job runs, then a PR is opened containing only patch-version bumps.
- **AC2:** Given an update is a minor or major version change, when the job runs, then no PR is opened for it.
- **AC3:** Given an auto-generated PR is opened, when the pipeline runs, then the same dependency scan and merge gate apply, and the PR is not auto-merged.

**Out of scope:** Minor and major version updates; auto-merge; container images.

**Dependencies:** `pr-dependency-scan-observe`
**NFR:** Assumption to verify: fewer than 20 patch PRs per week. If exceeded, batch or cap and record a DESIGN decision.
**Architecture constraints:** Not checked.

---

## Step 4a: Regulated constraint check

Skipped. The discovery Constraints contain no regulated frameworks.

## Step 5: Benefit coverage matrix

| Metric | Stories that move it |
|---|---|
| M1 CVE exposure window | `pr-block-reason-summary`, `weekly-vuln-digest-slack`, `auto-patch-pr` |
| M2 High-severity merge rate | `scanner-viability-spike`, `pr-dependency-scan-observe`, `pr-block-high-severity`, `exception-record-audit` |

No metric gap. No story gap: every story links to M1 or M2.

**Metric risk (surfaced, not a gap):** M1 is a *median* across all disclosed CVEs. The patch-only auto-PR (story 7) cannot fix CVEs that need a minor or major bump. Those will still depend on manual work. The M1 target may not be reachable with MVP scope alone. Recommended: measure the share of CVEs fixable by patch bump during the first 90 days.

## Step 6: Scope accumulator

- MVP scope items: 4
- Stories written: 7
- Stories with scope notes: 1 (`exception-record-audit`)
- Stories deferred: 0
- Stories with no metric link: 0
- Coverage: 4 of 4 MVP items covered

**Scope ratio:** 7 / 4 = 1.75, above the 1.5 threshold.

> ⚠️ **SCOPE DRIFT DETECTED**
> Additions: `scanner-viability-spike` (enabler, required by the platform risk) and `exception-record-audit` (required to measure M2).
>
> **Recommended option 1: Intentional growth.** Both additions are needed to deliver and measure the existing MVP. Neither adds a new capability. The discovery artefact should be updated to list them explicitly. This was not applied because I cannot edit files.

## Step 7: NFR profile

Saved path: `artefacts/automated-dependency-security-scanning/nfr-profile.md`

- **Performance:** Scanner adds ≤ 3 min. Total pipeline ≤ 15 min (baseline 12 min).
- **Security:** Scan data and digest are Internal. Exception audit records are retained, at minimum 12 months (proposed).
- **Data classification:** Internal
- **Data residency:** Not applicable
- **Availability SLA:** Not defined (weekly digest only; no real-time SLA identified)
- **Compliance frameworks:** None named
- **Cost:** ≤ £3,000/yr (discovery constraint 2)

**Status:** Active. No named regulatory clauses, so no human sign-off gate applies. Reviewed at 2026-12-31.

## Canvas marker (csd-s3)

Emitted once for the feature, on the epic file's Goal section:

```
---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    PR[PR to main] --> SCAN[dependency scan job]\n    SCAN --> GATE{CVSS >= 7.0 in changed deps?}\n    GATE -->|yes, no exception| BLOCK[block merge + reason summary]\n    GATE -->|no, or exception recorded| PASS[check passes]\n    BLOCK --> AUDIT[exception audit log]\n    SCAN --> DIGEST[weekly digest job]\n    DIGEST --> SLACK[security-alerts]\n    PATCH[scheduled job] --> PATCHPR[patch-only PR]\n    PATCHPR --> PR"}}---
```

No `data-model` marker: the exception audit record is the only persisted shape, and its schema is not yet defined.

## Stories not written and steps not run

- **Domain tags:** Not checked (standards index not readable). No `domain:` fields set.
- **Learnings exit (D3):** Skipped in non-interactive mode.
- **Estimate prompt (E2):** Skipped. Recommend running `/estimate` next, now that the story count is known (7 stories).

## Quality checks

- Every epic records its slicing strategy: ✅
- Every story's "So that" links to M1 or M2: ✅
- Every story has an out-of-scope section: ✅
- Every story has at least 3 Given/When/Then ACs: ✅
- Benefit coverage matrix complete: ✅
- Scope accumulator run, drift flagged: ✅
- Architecture constraints checked: ❌ (guardrails file not readable)

## Decisions to log (`decisions.md`)

1. **DESIGN:** Risk-first slicing chosen to sequence the scanner viability spike before merge-gate work.
2. **SCOPE:** `exception-record-audit` added as a minimal manual override needed to measure M2. Suppression rules remain out of scope.
3. **SCOPE:** Platform gate applied to GitHub org plan and scanner. Stories 2–7 deferred if story 1 fails. Revisit trigger: scanner viability spike result.
4. **RISK:** M1 median may be unreachable for CVEs needing minor or major bumps. Measure patch-fixable share in the first 90 days.

## State update (not applied)

I could not update `.github/pipeline-state.json` or append the timing record. Apply the following when file access is available:

- `feature.stage`: `"definition"`, `health`: `"green"`, `slicingStrategy`: `"risk-first"`
- `epics[0].slug`: `"dependency-security-scanning"`, with the 7 stories nested in `epics[0].stories[]`, each `stage: "definition"`, `health: "green"`
- `metrics[M1].contributingStories`: `["pr-block-reason-summary", "weekly-vuln-digest-slack", "auto-patch-pr"]`
- `metrics[M2].contributingStories`: `["scanner-viability-spike", "pr-dependency-scan-observe", "pr-block-high-severity", "exception-record-audit"]`
- `guardrails`: `[]` (guardrails file not read; re-seed when available)
- Timing record: `skill: "definition"`, `stage: "definition"`, `storySlug: null`, `featureSlug: "automated-dependency-security-scanning"`

**Pipeline state update: not applied. Manual step required.**