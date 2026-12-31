# /definition: Automated Dependency Security Scanning

**Run mode:** Non-interactive. I took the recommended option at every decision point and list each choice below.

**Tooling limitation:** I have no file read or write tools in this session. The artefacts below are complete as text, but nothing has been written to disk. Save them to the paths shown, and apply the state-file and decisions updates in the State update section.

---

## Entry condition check

| Check | Result |
|---|---|
| Discovery at `artefacts/[feature]/discovery.md`, status Approved | ✅ Approved by Chris Walker, 2026-04-18 |
| Benefit-metric at `artefacts/[feature]/benefit-metric.md` | ✅ Active |
| At least one metric with a defined target | ✅ M1 (median < 7 days), M2 (zero unrecorded CVSS ≥ 7.0 merges) |

**Discovery loaded:** Automated Dependency Security Scanning
**MVP scope items found:** 4
**Benefit metrics found:** 2 with targets
**Personas identified:** Platform Engineer, Security Engineer, Squad Tech Lead

---

## Decisions taken without operator reply

1. **Architecture guardrails (Step 1.5):** `.github/architecture-guardrails.md` could not be read in this session. I have proceeded without a guardrail check. **Action:** run `/definition` again with file access, or confirm the file's absence, before `/definition-of-ready`.
2. **Slicing strategy (Step 2):** **Walking skeleton.** The first story proves the scanner works end-to-end in non-blocking mode. Blocking and reporting are then layered on top. The GitHub plan eligibility of the scanner is still unverified, so the skeleton must come first.
3. **Scope guard (Step 4):** The discovery's success metric M2 requires a "recorded exception" for CVSS ≥ 7.0 merges, but the discovery defines no exception path. I took option 1 and added a minimal exception path to MVP scope as story S2.2. **Action:** update the discovery artefact to record this scope addition.
4. **Platform-availability gate (D2-platform):** Scanner eligibility on the current GitHub organisation plan is unverified. Blocking ACs and the reporting story are gated behind S1.1's eligibility check. This is logged as a SCOPE decision (see State update).
5. **Domain tags:** No `domain` set on any story. `.github/standards/index.yml` could not be read, and no story clearly touches a listed domain.
6. **Migration story detection:** None of the stories is a migration, cutover, or parallel-run story.
7. **Regulated constraint check (Step 4a):** Skipped. The discovery lists no regulated constraints; the cost and performance constraints are not regulated.
8. **Learnings exit step and `/estimate` prompt:** Skipped (non-interactive).

---

## Epic structure

**Epic 1: Scan and merge gate.** Slicing strategy: **walking-skeleton**. Grouping: the scan, its merge gate, and the exception path form one reviewable unit. 3 stories.

**Epic 2: Reporting and patch automation.** Slicing strategy: **walking-skeleton**. Grouping: both depend on S1.1's scan results and serve the security team and patch cadence. 2 stories.

---

## Epic 1: Scan and merge gate

**File:** `artefacts/automated-dependency-security-scanning/epics/scan-and-merge-gate.md`
**Slicing strategy:** walking-skeleton
**Goal:** Every PR to main is scanned for dependency vulnerabilities and, once eligibility is confirmed, blocked when it introduces CVSS ≥ 7.0 without a recorded exception.
**Metrics moved:** M2 (primary), M1 (detection precondition)
**Architecture guardrails:** not checked (see decision 1)

### Story S1.1: `pr-scan-foundation`

**Title:** Scan dependency changes on every PR targeting main (non-blocking)
**Persona:** Platform Engineer
**Metric linkage:** M2. Every PR to main produces a recorded scan result in the pipeline audit log.
**Dependencies:** None
**Domain:** none

**User story:** As a Platform Engineer, I want every PR targeting main to run an automated dependency vulnerability scan, so that every merge candidate has a recorded scan result for the M2 audit log.

**Acceptance criteria:**
1. **Given** a PR targets main and changes a dependency manifest, **When** the PR pipeline runs, **Then** a dependency scan step executes and records its outcome (pass, or fail with CVE IDs) in the pipeline audit log.
2. **Given** a PR targets main and changes no dependency manifest, **When** the pipeline runs, **Then** the scan step records "no dependency changes" and completes.
3. **Given** the scan step is in place, **When** 20 consecutive PRs to main are measured, **Then** the scan adds no more than 3 minutes at p90, and total pipeline time stays at or below 15 minutes at p90.
4. **Given** this is the first deployment, **When** scanner eligibility on the current GitHub organisation plan is checked, **Then** the result (eligible or not eligible, with evidence) is recorded in the pipeline audit log and in `decisions.md` before S2.1 starts.
5. **Given** the scan finds a CVSS ≥ 7.0 vulnerability, **When** the PR pipeline completes, **Then** the PR is not blocked by this story. The finding is reported as a warning only.

**Out of scope:**
- Merge blocking on CVSS ≥ 7.0 (S2.1)
- Exception recording (S2.2)
- Weekly digest (S3.1)
- Auto-generated patch PRs (S4.1)
- Container image scanning (separate CIS workstream)
- Retrospective re-scan of historical dependencies
- Custom CVE suppression rules (Phase 2)

**Architecture constraints:** None recorded (guardrails not read).
**NFR:** Pipeline time budget per Constraint 1. Tooling cost within Constraint 2 (£3,000/year).

---

### Story S2.1: `merge-block-cvss-gate`

**Title:** Block merge when a new or changed dependency carries CVSS ≥ 7.0
**Persona:** Platform Engineer (the Squad Tech Lead reads the check result)
**Metric linkage:** M2. Prevents CVSS ≥ 7.0 merges without a recorded exception.
**Dependencies:** S1.1 (scan outcome recorded, and eligibility confirmed per S1.1 AC4)
**Domain:** none

**User story:** As a Platform Engineer, I want a required status check to block merge when a PR introduces or changes a dependency with a CVSS ≥ 7.0 vulnerability, so that no such vulnerability reaches main without a recorded exception.

**Acceptance criteria:**
1. **Given** a PR adds or changes a dependency that has a CVSS ≥ 7.0 CVE, **When** the required check runs, **Then** the check fails, merge is disabled, and the check output lists CVE ID, package, version, and CVSS score.
2. **Given** a PR changes no dependency with a CVSS ≥ 7.0 CVE, **When** the check runs, **Then** the check passes and does not block merge.
3. **Given** a CVSS ≥ 7.0 vulnerability exists in a dependency the PR does not change, **When** the check runs, **Then** the check does not block merge. Only new or changed dependencies are in scope.
4. **Given** S1.1 AC4 has not recorded an eligible result, **When** this story is prepared for build, **Then** it is not started. This is a hard gate.

**Out of scope:**
- Exception recording and approval (S2.2)
- Suppression rules (Phase 2)
- Jira ticket creation (post-MVP)
- Retrospective scanning

**Architecture constraints:** None recorded (guardrails not read).
**NFR:** Check must return within the S1.1 time budget.

---

### Story S2.2: `exception-recording`

**Title:** Record a named, expiring exception that allows a blocked CVSS ≥ 7.0 merge
**Persona:** Security Engineer
**Metric linkage:** M2. The "recorded exception" in the M2 target only exists if this path exists.
**Scope note:** Not in the discovery MVP scope. Added under decision 3. Requires discovery update.
**Dependencies:** S2.1
**Domain:** none

**User story:** As a Security Engineer, I want a blocked CVSS ≥ 7.0 PR to be merged only through a recorded exception with a named approver, reason, and expiry, so that every high-severity merge is auditable against M2.

**Acceptance criteria:**
1. **Given** a PR is blocked by S2.1, **When** an approver records an exception with a name, reason, and expiry date, **Then** the required check passes and the exception record appears in the pipeline audit log.
2. **Given** an exception is submitted without an approver name or reason, **When** the check runs, **Then** the check remains failed and the rejection is logged.
3. **Given** a recorded exception passes its expiry date, **When** the PR is next checked, **Then** the check fails again.

**Out of scope:**
- Suppression rules or CVE-level allowlists (Phase 2)
- Jira ticket creation
- Exception self-approval by the PR author

**Architecture constraints:** None recorded (guardrails not read).
**NFR:** Exception records retained for at least the M2 monthly audit period. Retention period to be confirmed.

---

## Epic 2: Reporting and patch automation

**File:** `artefacts/automated-dependency-security-scanning/epics/reporting-and-patch-automation.md`
**Slicing strategy:** walking-skeleton
**Goal:** The security team sees open dependency vulnerabilities weekly, and patch-eligible updates arrive as PRs without manual discovery.
**Metrics moved:** M1 (primary)
**Architecture guardrails:** not checked

### Story S3.1: `weekly-digest-slack`

**Title:** Post a weekly digest of open dependency vulnerabilities to security-alerts
**Persona:** Security Engineer
**Metric linkage:** M1. The monthly exposure audit reads from this digest.
**Dependencies:** S1.1
**Domain:** none

**User story:** As a Security Engineer, I want a weekly digest of open dependency vulnerabilities by severity posted to the security-alerts Slack channel, so that exposure can be tracked against the M1 target.

**Acceptance criteria:**
1. **Given** open dependency vulnerabilities exist, **When** the weekly schedule fires, **Then** a digest is posted to security-alerts within 1 hour, showing counts by severity (Critical, High, Medium, Low) and listing CVE IDs for every CVSS ≥ 7.0 item.
2. **Given** no open vulnerabilities exist, **When** the weekly schedule fires, **Then** the digest posts a "zero open alerts" message.
3. **Given** Slack delivery fails, **When** the digest is posted, **Then** the failure is recorded in the pipeline log and retried once. The failure is not silent.
4. **Given** the digest is posted, **When** its contents are compared to the scanner's open alert feed for main, **Then** counts match. Coverage of the main-branch dependency graph depends on the scanner feed, which is confirmed under S1.1 AC4.

**Out of scope:**
- Jira integration (post-MVP)
- Real-time alerts (the digest is weekly only)
- Historical audit of past vulnerabilities
- Suppression rules

**Architecture constraints:** None recorded (guardrails not read).
**NFR:** Digest contains CVE metadata only. Classify as Internal.

---

### Story S4.1: `auto-patch-prs`

**Title:** Open a PR for each patch-version dependency update
**Persona:** Platform Engineer
**Metric linkage:** M1. Shortens the time from disclosure to patch on main.
**Dependencies:** S1.1
**Domain:** none

**User story:** As a Platform Engineer, I want patch-version dependency updates to arrive as PRs automatically, so that patch-eligible CVEs reach main within the M1 target window.

**Acceptance criteria:**
1. **Given** a patch-version update (x.y.z to x.y.z+1) is available for a dependency, **When** the scheduled job runs, **Then** a PR is opened that contains only patch-version bumps.
2. **Given** an update is a minor or major version change, **When** the scheduled job runs, **Then** no PR is created by this story.
3. **Given** an auto-generated patch PR is open, **When** it is checked, **Then** the S1.1 scan and S2.1 gate run on it. It is not auto-merged.
4. **Given** more than 20 patch PRs are opened in one week, **When** the week closes, **Then** the count is recorded in the pipeline audit log. This tests the discovery assumption; no hard cap applies in MVP.

**Out of scope:**
- Auto-merge of patch PRs
- Minor or major version updates
- Container image updates
- Jira integration

**Architecture constraints:** None recorded (guardrails not read).
**NFR:** Scheduled job must not exceed the pipeline budget per Constraint 1.

---

## Benefit coverage matrix

| Metric | Stories that move it | Gap? |
|---|---|---|
| M1: CVE exposure window (median < 7 days) | S3.1, S4.1 (S1.1 provides detection) | None |
| M2: High-severity merge rate (zero unrecorded merges) | S1.1, S2.1, S2.2 | None |

**Stories with no metric linkage:** None.

---

## Scope accumulator: Automated Dependency Security Scanning

- **Discovery MVP scope items:** 4
- **Stories written:** 5
- **Coverage:** 4 of 4 MVP items covered
  - Item 1 (PR scan on main): S1.1
  - Item 2 (block merge on CVSS ≥ 7.0): S2.1
  - Item 3 (weekly digest): S3.1
  - Item 4 (patch PRs): S4.1
- **Scope additions (approved via scope note):** 1 (S2.2, exception path; pending discovery update)
- **Scope ratio:** 5 stories / 4 MVP items = 1.25
- **Result:** ✅ Scope check passed. Ratio is below 1.5 and the single addition is explicitly recorded.

---

## NFR profile: Automated Dependency Security Scanning

**File:** `artefacts/automated-dependency-security-scanning/nfr-profile.md`

- **Performance:** Scan adds ≤ 3 min at p90. Total pipeline ≤ 15 min at p90 (baseline 12 min).
- **Security:** Block merge on CVSS ≥ 7.0 in new or changed dependencies. Exceptions require a named approver, reason, and expiry.
- **Data classification:** Internal (vulnerability metadata)
- **Data residency:** Not applicable
- **Availability SLA:** Not defined. Requires operator input.
- **Cost:** Tooling and infrastructure ≤ £3,000/year (Constraint 2)
- **Compliance frameworks:** None identified
- **Status:** Active. Reviewed 2026-12-30. Gaps are Availability SLA and exception record retention period.

---

## Program design canvas marker

Emitted once for this session, in the first epic's Goal section:

```
---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    PR[PR to main] --> SCAN[dependency scan step]\n    SCAN --> GATE{CVSS at or above 7.0 in new or changed dep}\n    GATE -->|no exception| BLOCK[block merge]\n    GATE -->|exception recorded| MERGE[merge allowed]\n    SCAN --> LOG[pipeline audit log]\n    LOG --> DIGEST[weekly digest to security-alerts]\n    SCAN --> APR[auto patch PR job]"}}---
```

**Data model marker:** Not emitted. S2.2 writes exception records, but the schema is not defined in any existing migration file. Emit once the schema is decided.

---

## State update

**Timing record:** Not written. I cannot call `appendTimingRecord` in this session. Append the following line to `.github/pipeline-timings.jsonl` manually: `{"skill":"definition","featureSlug":"automated-dependency-security-scanning","storySlug":null,"stage":"definition"}` with `startedAt` and `durationMs` filled in.

**Proposed `.github/pipeline-state.json` feature update** (not written; apply manually):

```json
{
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "walking-skeleton",
  "guardrails": [],
  "epics": [
    {
      "slug": "scan-and-merge-gate",
      "name": "Scan and merge gate",
      "status": "not-started",
      "stories": [
        { "slug": "pr-scan-foundation", "name": "Scan dependency changes on every PR targeting main", "stage": "definition", "health": "green" },
        { "slug": "merge-block-cvss-gate", "name": "Block merge when a new or changed dependency carries CVSS ≥ 7.0", "stage": "definition", "health": "green" },
        { "slug": "exception-recording", "name": "Record a named, expiring exception for a blocked CVSS ≥ 7.0 merge", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "reporting-and-patch-automation",
      "name": "Reporting and patch automation",
      "status": "not-started",
      "stories": [
        { "slug": "weekly-digest-slack", "name": "Post a weekly digest of open dependency vulnerabilities to security-alerts", "stage": "definition", "health": "green" },
        { "slug": "auto-patch-prs", "name": "Open a PR for each patch-version dependency update", "stage": "definition", "health": "green" }
      ]
    }
  ]
}
```

**Metric backfill:** `contributingStories` for M1 = `["pr-scan-foundation", "weekly-digest-slack", "auto-patch-prs"]`. For M2 = `["pr-scan-foundation", "merge-block-cvss-gate", "exception-recording"]`. Apply to `feature.metrics[]`.

**Guardrails seeding:** Set `guardrails: []`. The guardrails file was not readable (decision 1).

**Decisions to log in `decisions.md`:**
- **SCOPE:** S2.2 (exception recording) added to MVP scope to satisfy M2's "recorded exception" condition. Update the discovery artefact.
- **SCOPE:** Blocking (S2.1) and reporting (S3.1) gated on scanner eligibility confirmation under S1.1 AC4, because the GitHub plan assumption is unverified. Revisit trigger: reinstate when eligibility is recorded.
- **DESIGN:** Walking-skeleton slicing chosen, so the scanner is proven in non-blocking mode first.

**Capture signal (for `workspace/capture-log.md`, source: agent-auto):**
- The discovery's success metric M2 implied an exception path that the MVP scope did not define. Check future discovery artefacts for success metrics that depend on unscoped mechanisms.
- Scanner eligibility on the GitHub plan is an unverified platform assumption and gates the entire merge-blocking chain.

---

**Definition complete (with open items)**

- **Epics:** 2, at `artefacts/automated-dependency-security-scanning/epics/` (not written)
- **Stories:** 5, at `artefacts/automated-dependency-security-scanning/stories/` (not written)
- **Slicing strategy:** walking-skeleton
- **Scope check:** ✅ Clean, with 1 addition (S2.2) pending discovery update
- **NFR profile:** ✅ Generated. Availability SLA and exception retention open.
- **Blocking items before `/definition-of-ready`:**
  1. Verify GitHub plan eligibility for the scanner (S1.1 AC4).
  2. Provide access to `architecture-guardrails.md` for the guardrail check.
  3. Update the discovery artefact with S2.2.

Pipeline state: **not updated**. Apply the proposed JSON above manually, then run `/review` on the five stories.