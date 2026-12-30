# Definition: Automated Dependency Security Scanning

I've written one epic with six stories below. **Four points need Chris Walker's decision before the Definition of Ready check (DoR).** I've proceeded on the recommended option for each.

| # | Issue | Option taken |
|---|---|---|
| 1 | M2 and the success indicators allow a "recorded exception", but the MVP has no way to record one. A hard block would also stop urgent merges when no fix exists. | Add a narrow per-PR exception (S4). This is **not** the Phase 2 suppression rules. |
| 2 | The weekly digest must list *all* open vulnerabilities, but the out-of-scope section says only incoming PRs are scanned. | The digest scans the current state of `main`. Re-scanning past commits or PRs stays out of scope. |
| 3 | **M1 (median under 7 days) is at risk.** Auto PRs cover patch bumps only, and they still need a human to merge them. A weekly digest can leave other fixes unnoticed for up to 7 days. | Keep the MVP as is. S5 checks daily, and S6 highlights fixes that aren't patch-level. Consider a daily High/Critical alert if month 1 data is poor. |
| 4 | The scanner and plan are unverified. As I understand it, GitHub's own PR dependency review on private repos needs a paid per-committer licence, which could break the £3,000 cap. | S1 verifies this first. An open-source scanner (e.g. OSV-Scanner, Trivy) is the fallback. |

## Run notes
- **Entry conditions:** met (discovery Approved; benefit-metric Active with two targets).
- **Not read:** I had no file access, so I haven't checked reference materials, `architecture-guardrails.md`, the standards index or the templates. The story layout follows the skill's rules, and no domain tags are set.
- **Not written:** nothing has been saved. The paths below show where each artefact belongs.
- **Slicing strategy:** **risk-first (option 4)**, because plan, cost and runtime could change the choice of tool.
- **Epic structure:** one epic, since there are six stories.
- **Regulated constraints:** none (the constraints are runtime and cost), so Step 4a is skipped.
- **Data model diagram:** none, as no database tables or columns are proposed.

---

## `epics/dependency-vulnerability-control.md`

**Epic:** Dependency vulnerability control
**Slicing strategy:** Risk-first
**Guardrails:** not available in this run

**Goal:** Stop new high-severity dependency vulnerabilities reaching `main`, and shorten the time existing ones stay unpatched.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    PR[PR to main] --> SCAN[PR scan workflow]\n    SCAN --> GATE[Severity gate check]\n    EXC[Exception record] --> GATE\n    GATE --> LOG[Audit log]\n    SCHED[Daily schedule] --> PATCH[Patch PR configuration]\n    PATCH --> PR\n    WEEK[Weekly schedule] --> DIGEST[Digest workflow]\n    DIGEST --> SLACK[security-alerts Slack channel]"}}---

**Stories in order:** S1 → S2 → S3 → S4 → S5 → S6

---

## Stories

### S1: `verify-scanner-fit`
**As a** Platform Engineer, **I want** to prove a scanner fits our GitHub plan, budget and pipeline time, **so that** the control behind M2 (and M1) can be built within constraints.

**Scope note:** enabling work that isn't a named MVP item. It supports MVP 1.

**Acceptance criteria**
1. **Given** the current GitHub organisation plan, **when** the candidate scanner runs on a trial private repository, **then** a written record states whether it runs, and whether required status checks can be enforced.
2. **Given** the current number of committers, **when** annual cost is calculated, **then** the record shows a total in GBP against the £3,000 cap.
3. **Given** the largest dependency manifest in use, **when** the scan runs 10 times, **then** the record shows the added pipeline time for each run, with none over 3 minutes.
4. **Given** a sample of known CVEs, **when** they are scanned, **then** the record shows the score source for each and which have no CVSS score.
5. **Given** the current repositories, **when** outstanding patch updates are counted, **then** the record compares the expected weekly PR volume with the assumption of fewer than 20.

**Out of scope:** production rollout; container image scanning.
**Architecture constraints:** ≤3 min added runtime; ≤£3,000 per year.
**Dependencies:** none.
**NFRs:** cost, performance.
**Complexity:** 2

### S2: `scan-pull-requests`
**As a** Security Engineer, **I want** every PR to `main` scanned for vulnerable dependencies, **so that** I see new CVE risk before merge (M2).

**Acceptance criteria**
1. **Given** a PR targeting `main`, **when** it is opened or updated, **then** a dependency scan check runs on the latest commit.
2. **Given** a PR that adds or changes a direct or transitive dependency with a known vulnerability, **when** the scan finishes, **then** the PR shows the package, version, CVE or advisory ID, score, score source and any fixed version.
3. **Given** a PR with no dependency changes, **when** the scan finishes, **then** the check passes and reports no new or changed dependencies.
4. **Given** the scanner errors or times out, **when** the check completes, **then** it reports a failure, not a pass.
5. **Given** any PR, **when** the scan runs, **then** it adds no more than 3 minutes and total pipeline time stays at or below 15 minutes.

**Out of scope:** blocking rules (S3); scanning PRs to other branches; containers.
**Architecture constraints:** runs in GitHub Actions; ≤3 min.
**Dependencies:** S1.
**NFRs:** performance; fail closed.
**Complexity:** 2

### S3: `block-high-severity-merges`
**As a** Squad Tech Lead, **I want** a PR that introduces a CVSS ≥ 7.0 vulnerability to be blocked, **so that** none reaches `main` unnoticed (M2).

**Acceptance criteria**
1. **Given** a new or changed dependency with a score of 7.0 or higher, **when** the check completes, **then** it fails and the PR cannot be merged.
2. **Given** only findings below 7.0, **when** the check completes, **then** it passes and lists them.
3. **Given** a vulnerable dependency the PR does not change, **when** the check completes, **then** it does not block the PR.
4. **Given** an advisory with no NVD score, **when** it is evaluated, **then** the advisory source's CVSS score is applied and labelled.
5. **Given** an advisory with no score from either source, **when** the check completes, **then** the PR shows an "unscored" warning and is not blocked on that finding.

**Out of scope:** custom suppression rules; internal scoring; exceptions (S4).
**Architecture constraints:** the check is required by branch protection on `main`.
**Dependencies:** S2.
**NFRs:** administrator bypass of the check is disabled, or any bypass is logged.
**Complexity:** 2

*Criterion 5 leaves a gap: an unscored but serious vulnerability can merge. NVD has had scoring backlogs, so the Security Engineer should confirm this choice.*

### S4: `record-merge-exception`
**As a** Security Engineer, **I want** to record an exception for one blocked finding on one PR, **so that** urgent merges can proceed while every high-severity merge stays accounted for (M2).

**Scope note:** not in the discovery MVP (decision 1). Proposed amendment: *"5. A recorded per-PR exception, approved by a security engineer, with an audit log."*

**Acceptance criteria**
1. **Given** a blocked PR, **when** an authorised security engineer records an exception with a reason, **then** the check passes for that finding only.
2. **Given** a user who is not authorised, **when** they attempt an exception, **then** the PR stays blocked.
3. **Given** a PR with an exception, **when** a new high-severity finding appears, **then** the check fails again.
4. **Given** any block or exception, **when** the audit log is read, **then** it shows the PR, finding, score, outcome, time and, for exceptions, approver and reason.
5. **Given** a log entry 12 months old, **when** the Security Engineer retrieves it, **then** it is still available.

**Out of scope:** suppression across PRs; expiry workflows; Jira tickets.
**Architecture constraints:** the log must not depend only on workflow run logs, which expire. The 12-month retention period is my proposal.
**Dependencies:** S3.
**NFRs:** auditability; access control.
**Complexity:** 2

### S5: `auto-patch-pull-requests`
**As a** Platform Engineer, **I want** patch-level dependency updates raised as PRs automatically, **so that** fixes reach `main` sooner without manual review rounds (M1).

**Acceptance criteria**
1. **Given** a patch release that fixes a known vulnerability, **when** the daily check next runs, **then** a PR to `main` exists within 24 hours of the advisory and fix being available to the scanner.
2. **Given** only a minor or major release fixes a vulnerability, **when** the check runs, **then** no auto PR is raised for it.
3. **Given** a patch release with no security fix, **when** the scheduled update runs, **then** a patch PR is raised.
4. **Given** an auto-generated PR, **when** it is opened, **then** the S2 and S3 checks and existing CI run on it, and it is not merged automatically.
5. **Given** a week of operation, **when** PRs are counted, **then** the count is recorded and any week with 20 or more is reported to the Platform Engineer.

**Out of scope:** auto-merge; minor or major bumps.
**Architecture constraints:** patch versions only.
**Dependencies:** S1, S3.
**NFRs:** PR volume.
**Complexity:** 2

### S6: `weekly-vulnerability-digest`
**As a** Security Engineer, **I want** a weekly Slack summary of open dependency vulnerabilities on `main`, **so that** unpatched exposure is seen and acted on (M1).

**Acceptance criteria**
1. **Given** the weekly schedule, **when** it runs, **then** a digest is posted to `#security-alerts`, grouped by severity, including unscored findings.
2. **Given** an open finding, **when** it appears in the digest, **then** it shows repository, package, ID, days since disclosure, and whether a patch fix, a minor or major fix, or no fix exists.
3. **Given** no open findings, **when** the schedule runs, **then** a message says so.
4. **Given** the scan of any repository fails, **when** the digest is produced, **then** it names that repository as not scanned.

**Out of scope:** historical re-scans; Jira; real-time alerts.
**Architecture constraints:** the Slack credential is held as a repository or organisation secret. Posting access to the channel still needs confirming.
**Dependencies:** S1.
**NFRs:** confidentiality (restricted channel).
**Complexity:** 1

---

## Benefit coverage matrix

| Metric | Stories that move it |
|---|---|
| M1: exposure window | S1 (enabler), S5, S6 |
| M2: high-severity merge rate | S1 (enabler), S2, S3, S4 |

There are no metric gaps and no unlinked stories. Coverage does not mean M1's target will be met (decision 3).

## Scope accumulator
- **MVP items:** 4, all covered (1: S1, S2; 2: S3; 3: S6; 4: S5)
- **Stories:** 6
- **Additions:** S1 (enabler) and S4 (new capability), **both pending approval**
- **Deferred:** none
- **Ratio:** 1.5, at but not above the drift threshold

⚠️ Review needed: the discovery artefact is unchanged until S4 is approved.

## `nfr-profile.md`
**Status:** Active (draft, pending confirmation)

| Area | Requirement |
|---|---|
| Performance | Scan adds ≤3 min; pipeline ≤15 min |
| Cost | ≤£3,000 per year |
| Security | Fail closed; restricted exception rights; secrets stored securely |
| Audit | Exception and block log kept 12 months (proposed) |
| Data classification | Confidential (proposed, as it lists unpatched weaknesses) |
| Data residency | None stated |
| Availability SLA | Not defined |
| Compliance frameworks | None stated |

## `decisions.md` entries
- **SCOPE (pending):** add the S4 exception capability.
- **SCOPE (pending):** the digest scans the current `main`, with no historical audit.
- **DESIGN:** risk-first slicing; transitive dependencies included; advisory score used when NVD has none; unscored findings warn only; scanner errors block.
- **ASSUMPTION:** `main` is the production branch. The problem statement says "production branches", so confirm this.

## State update (not applied)
Apply to the feature in `.github/pipeline-state.json`, setting `updatedAt` when saved:

```json
{
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "metrics": [
    {"id": "M1", "contributingStories": ["verify-scanner-fit", "auto-patch-pull-requests", "weekly-vulnerability-digest"]},
    {"id": "M2", "contributingStories": ["verify-scanner-fit", "scan-pull-requests", "block-high-severity-merges", "record-merge-exception"]}
  ],
  "epics": [{
    "slug": "dependency-vulnerability-control",
    "name": "Dependency vulnerability control",
    "status": "not-started",
    "stories": [
      {"slug": "verify-scanner-fit", "name": "Verify scanner fit", "stage": "definition", "health": "green"},
      {"slug": "scan-pull-requests", "name": "Scan pull requests", "stage": "definition", "health": "green"},
      {"slug": "block-high-severity-merges", "name": "Block high-severity merges", "stage": "definition", "health": "green"},
      {"slug": "record-merge-exception", "name": "Record a merge exception", "stage": "definition", "health": "green"},
      {"slug": "auto-patch-pull-requests", "name": "Auto-generate patch PRs", "stage": "definition", "health": "green"},
      {"slug": "weekly-vulnerability-digest", "name": "Weekly vulnerability digest", "stage": "definition", "health": "green"}
    ]
  }]
}
```

The timing record and capture log were also not written. Capture note: check that every metric's wording (here, "recorded exception") has an MVP item that delivers it.

**Next:** get the four decisions, then run `/review`. I skipped the optional learnings entry and `/estimate`.