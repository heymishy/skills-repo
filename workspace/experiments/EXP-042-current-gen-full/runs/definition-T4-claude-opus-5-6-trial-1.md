# Definition: Automated Dependency Security Scanning

**Result:** 2 epics and 7 stories, sliced risk-first. All 4 MVP items and both metrics are covered.

**Not saved:** I have no file tools in this run, so the artefacts are inline below under their intended paths. `pipeline-state.json` and the timing record have not been written.

## Needs a decision from Chris Walker

I took the recommended option on each so the breakdown could be completed. All three change or interpret the approved discovery.

1. **The PR-only boundary conflicts with MVP items 3 and 4, and with M1.** Discovery says the "scanner operates on incoming PRs only". A PR scan cannot see a CVE disclosed after a dependency has merged, and that is the exposure M1 measures. *Taken:* scan the current state of main daily (S2.1), and keep historical audit out of scope.
2. **M2 allows a "recorded exception", but no MVP item creates one.** *Taken:* add a per-PR exception story (S1.4). It is not a suppression rule, so Phase 2 scope is unchanged.
3. **Scanner entitlement is unverified and could break the £3,000 cap.** Some GitHub-native PR dependency review features need a paid licence on private repositories. *Taken:* verify this first (S1.1), and hold all other stories until it passes.

## Entry check and choices taken

| Step | Outcome |
|---|---|
| Entry condition | Met: discovery approved, benefit metric active, 2 metrics with targets |
| Reference materials | None supplied |
| Architecture guardrails | `architecture-guardrails.md` not supplied, so **not checked**. Check before /review |
| Slicing strategy | Option 4, **risk-first**: one unverified assumption can invalidate every other story |
| Epic grouping | Accepted as proposed: pre-merge gate (4), exposure on main (3) |
| Domain tags | Omitted: `.github/standards/index.yml` not supplied |
| Data Model diagram | Not applicable: no database tables touched |
| Regulated constraints (Step 4a) | Skipped: neither constraint is regulatory |
| Prerequisite check (D1-prereq) | Not triggered: no RISK-ACCEPT entry supplied |

---

## Epic 1: Pre-merge vulnerability gate
`artefacts/automated-dependency-security-scanning/epics/pre-merge-vulnerability-gate.md`

**Goal:** No CVSS ≥ 7.0 dependency vulnerability reaches main without a recorded exception.
**Slicing strategy:** Risk-first
**Metrics:** M2 (primary), M1 (through S1.1)
**Stories:** S1.1, S1.2, S1.3, S1.4
**Guardrails:** Not available at definition
**Out of scope:** Container scanning, suppression rules, Jira integration

File names in the diagram are proposed, not taken from the repository.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    PR[Pull request to main] --> PRWF[workflows/dependency-pr-scan.yml]\n    PRWF --> SCAN[Selected scanner]\n    SCAN --> GATE[scripts/evaluate-gate]\n    EXC[scripts/record-exception] --> GATE\n    GATE --> CHECK[Required PR check]\n    GATE --> AUDIT[Pipeline audit log]\n    EXC --> AUDIT\n    CRON[workflows/main-daily-scan.yml] --> SCAN\n    SCAN --> OPEN[Open vulnerability list]\n    OPEN --> DIGEST[workflows/weekly-digest.yml]\n    DIGEST --> SLACK[security-alerts Slack channel]\n    OPEN --> PATCH[Patch PR generator]\n    PATCH --> PR"}}---

### S1.1: Verify and select the scanner
`stories/verify-and-select-scanner.md` | Complexity: 2

**As a** Platform Engineer, **I want** proof that a scanner works within our GitHub plan, budget and pipeline limit, **so that** the controls that move M1 and M2 rest on a tool we can run.

> ⚠️ **SCOPE NOTE:** Not an MVP item. Needed because the scanner assumption is unverified. *Taken: option 1, add to MVP.*

**Acceptance criteria**
1. **Given** a representative repository in our GitHub organisation, **when** the candidate scanner runs on a PR containing a known CVSS ≥ 7.0 dependency, **then** its output lists the CVE ID, CVSS score, and affected package and version.
2. **Given** the current organisation plan and committer count, **when** the evaluation finishes, **then** `decisions.md` records the licence required and an annual cost of £3,000 or less, or records the candidate as rejected.
3. **Given** the 12-minute baseline pipeline, **when** the scan runs on 10 PRs, **then** the added time for each is recorded and none exceeds 3 minutes.
4. **Given** the current dependency footprint, **when** the baseline is measured, **then** the record shows expected patch PRs per week and the share of open vulnerabilities fixable by a patch bump.
5. **Given** the security-alerts channel, **when** a test message is sent from GitHub Actions, **then** it appears in the channel.

**Out of scope:** Organisation-wide rollout; building a custom scanner; an internal CVE scoring framework.
**Architecture constraints:** C1 (3 minutes added, 15-minute ceiling); C2 (£3,000 per year).
**NFRs:** Performance and cost, as in ACs 2 and 3.
**Dependencies:** None. If no candidate passes, stop and return to discovery.

### S1.2: Scan dependency changes on every PR to main
`stories/scan-dependency-changes-on-pr.md` | Complexity: 2

**As a** Squad Tech Lead, **I want** each PR to show known CVEs in its dependency changes, **so that** I can catch high-severity risk before merge, moving M2.

**Acceptance criteria**
1. **Given** a PR targeting main, **when** it is opened or updated, **then** a dependency scan runs and its status appears on the PR.
2. **Given** a PR that adds or changes a dependency, including a transitive one, with a known CVE, **when** the scan completes, **then** the PR shows the package, version, CVE ID, CVSS score, and fixed version if one exists.
3. **Given** a PR with no vulnerable new or changed dependencies, **when** the scan completes, **then** the check passes and reports no findings.
4. **Given** a vulnerability already on main in a dependency the PR does not change, **when** the scan completes, **then** it is not reported against that PR.
5. **Given** a scan that has run for 3 minutes, **when** the limit is reached, **then** it stops and the check shows "scan incomplete".

**Out of scope:** Blocking merges (S1.3); PRs targeting other branches; container images.
**Architecture constraints:** C1; workflow uses least-privilege, read-only repository permissions.
**NFRs:** At most 3 minutes added; no secrets exposed to PR-supplied code.
**Dependencies:** `verify-and-select-scanner`

### S1.3: Block merges with CVSS ≥ 7.0 vulnerabilities
`stories/block-high-severity-merges.md` | Complexity: 2

**As a** Platform Engineer, **I want** vulnerable dependency merges blocked automatically, **so that** high-severity merges to main fall to zero (M2) without manual policing.

**Acceptance criteria**
1. **Given** a PR whose new or changed dependency has a CVE scored exactly 7.0 or higher, **when** the check completes, **then** it fails and GitHub prevents the merge.
2. **Given** a PR whose highest finding is 6.9, **when** the check completes, **then** the finding is shown and the check passes.
3. **Given** a blocked PR, **when** the dependency is changed to a version with no CVSS ≥ 7.0 CVE, **then** the re-run passes and the merge is allowed.
4. **Given** a scan that errors or is incomplete, **when** a merge is attempted, **then** it is prevented until a scan completes.
5. **Given** a CVE with no CVSS score, **when** the check completes, **then** it is labelled "unscored" and does not block the merge.

**Out of scope:** Configurable thresholds; suppression rules; blocking on vulnerabilities already on main.
**Architecture constraints:** Required status check on main must be available on the current GitHub plan; C1.
**NFRs:** Fails closed (AC4). A scanner outage therefore stops merges to main.
**Dependencies:** `scan-dependency-changes-on-pr`. Enable alongside S1.4, so urgent merges have an audited route.

### S1.4: Record exceptions and gate outcomes
`stories/record-exceptions-and-gate-outcomes.md` | Complexity: 3

**As a** Security Engineer, **I want** every exception and gate outcome recorded, **so that** I can prove each month that no high-severity CVE merged without a recorded exception (M2).

> ⚠️ **SCOPE NOTE:** Not an MVP item. M2 and the discovery success indicator both depend on it. *Taken: option 1, add to MVP.*

**Acceptance criteria**
1. **Given** a blocked PR, **when** a Security Engineer approves an exception with a reason, **then** the check passes for that PR and the named CVE only.
2. **Given** an approved exception, **when** the audit log is viewed, **then** it shows the PR, CVE ID, CVSS score, reason, approver and timestamp.
3. **Given** a user who is the PR author or not an authorised approver, **when** they attempt an approval, **then** it is rejected and the PR stays blocked.
4. **Given** an excepted PR, **when** a new commit introduces a different CVSS ≥ 7.0 CVE, **then** the PR is blocked again.
5. **Given** any PR merged to main, including by administrator bypass, **when** the monthly audit log is produced, **then** it shows the scan result and whether an exception existed.

**Out of scope:** Reusable or organisation-wide suppression; exception expiry; Jira tickets.
**Architecture constraints:** Approver identity comes from GitHub, not free text; audit entries cannot be edited by PR authors.
**NFRs:** Auditability. Retention must cover at least the monthly review; the exact period needs Security's input.
**Dependencies:** `block-high-severity-merges`

---

## Epic 2: Reduce exposure on main
`artefacts/automated-dependency-security-scanning/epics/reduce-exposure-on-main.md`

**Goal:** Vulnerabilities disclosed after merge are found, visible and patched within a median of 7 days.
**Slicing strategy:** Risk-first
**Metrics:** M1
**Stories:** S2.1, S2.2, S2.3
**Guardrails:** Not available at definition
**Out of scope:** Historical audit, minor or major version updates, auto-merge
**Program Design diagram:** Held in Epic 1

### S2.1: Detect newly disclosed vulnerabilities on main
`stories/detect-new-vulnerabilities-on-main.md` | Complexity: 2

**As a** Security Engineer, **I want** current dependencies on main checked daily, **so that** newly disclosed CVEs are found quickly enough to reach the 7-day median (M1).

> ⚠️ **SCOPE NOTE:** Conflicts with the literal "incoming PRs only" wording. MVP items 3 and 4 have no data source without it. *Taken: option 1, add to MVP, limited to the current state of main.*

**Acceptance criteria**
1. **Given** a dependency on main with a CVE newly present in the scanner's advisory source, **when** the next daily scan completes, **then** the open list shows the package, version, CVE ID, severity, disclosure date and fixed version if known.
2. **Given** an open vulnerability, **when** a fixed version is merged and the next scan completes, **then** it is no longer listed as open.
3. **Given** a daily scan that fails, **when** the failure occurs, **then** the previous list is kept with its last successful scan time and the failed run is visible.
4. **Given** a daily scan, **when** it runs, **then** it checks only the latest commit on main.

**Out of scope:** Scanning past commits or releases; other branches; reconstructing past exposure.
**Architecture constraints:** Runs outside the PR pipeline, so it does not use the C1 allowance; C2 applies.
**NFRs:** Runs at least every 24 hours; open list restricted to authorised staff.
**Dependencies:** `verify-and-select-scanner`

### S2.2: Send the weekly vulnerability digest
`stories/send-weekly-vulnerability-digest.md` | Complexity: 1

**As a** Security Engineer, **I want** a weekly Slack summary of open vulnerabilities, **so that** items without an automatic patch are acted on, moving M1.

**Acceptance criteria**
1. **Given** open vulnerabilities on main, **when** the weekly schedule runs, **then** one digest is posted to security-alerts, grouped by severity with a count for each group.
2. **Given** a listed vulnerability, **when** the digest is read, **then** it shows the package, repository, CVE ID, days since disclosure, and whether a patch PR is open.
3. **Given** no open vulnerabilities, **when** the schedule runs, **then** the digest states that there are none.
4. **Given** the latest successful scan is more than 24 hours old, **when** the digest is posted, **then** it shows a stale-data warning with the last scan time.
5. **Given** Slack rejects the message, **when** delivery fails, **then** the workflow run is marked failed.

Unscored vulnerabilities appear in their own group.

**Out of scope:** Real-time alerts; Jira tickets; per-squad digests.
**Architecture constraints:** Slack credential held in GitHub secrets, never in code or logs.
**NFRs:** Channel membership must suit confidential vulnerability data.
**Dependencies:** `detect-new-vulnerabilities-on-main`

### S2.3: Open PRs for patch-level security fixes
`stories/open-patch-level-fix-prs.md` | Complexity: 2

**As a** Platform Engineer, **I want** patch-level fixes proposed automatically, **so that** vulnerable dependencies are updated without waiting for the quarterly window, moving M1.

**Acceptance criteria**
1. **Given** an open vulnerability fixed by a patch bump (for example 2.4.1 to 2.4.3), **when** the daily scan completes, **then** a PR to main is open within 24 hours, naming the CVE and both versions.
2. **Given** a fix that needs a minor or major version change, **when** the scan completes, **then** no PR is opened and the digest marks it "manual update needed".
3. **Given** an open patch PR for a dependency, **when** the scan runs again, **then** no duplicate is opened.
4. **Given** an auto-generated PR, **when** it is opened, **then** the normal pipeline and dependency gate run on it, and it needs the usual human review.
5. **Given** 20 auto-generated PRs opened in the current week, **when** more fixes are eligible, **then** the rest are held for the next week, highest CVSS first.

**Out of scope:** Auto-merge; minor and major bumps; routine patch updates that fix no known vulnerability.
**Architecture constraints:** Must use an identity whose PRs trigger workflows, because PRs created with the default `GITHUB_TOKEN` do not normally start them. Bot permissions limited to branches and PRs.
**NFRs:** The bot cannot approve or merge its own PRs.
**Dependencies:** `detect-new-vulnerabilities-on-main`. AC4 also needs `block-high-severity-merges`.

---

## Benefit coverage matrix

| Metric | Stories that move it | Coverage |
|---|---|---|
| M1: exposure window | S1.1 (enabler), S2.1, S2.2, S2.3 | ✅ |
| M2: high-severity merge rate | S1.1 (enabler), S1.2, S1.3, S1.4 | ✅ |

There are no orphaned metrics or unlinked stories, but M1 coverage does not guarantee the target:

- **Fix type:** Only patch-level fixes are automated. If most fixes need minor or major bumps, the median may stay above 7 days. S1.1 AC4 measures this early.
- **Review speed:** Patch PRs still wait for a human, and no review turnaround has been agreed.
- **Digest timing:** A weekly digest can surface a CVE up to 7 days late, so it cannot meet the target alone.
- **Metric wording:** Discovery measures to a *production* branch, while M1 measures to *main*. Confirm they are equivalent, or the 47-day baseline is not comparable.

## Scope accumulator

| MVP item | Stories |
|---|---|
| 1. Scan every PR | S1.2 |
| 2. Block CVSS ≥ 7.0 | S1.3 |
| 3. Weekly digest | S2.2 (needs S2.1) |
| 4. Patch PRs | S2.3 (needs S2.1) |

- **Coverage:** 4 of 4 MVP items
- **Scope additions:** 3 (S1.1, S1.4, S2.1)
- **Deferred stories:** 0
- **Scope ratio:** 7 / 4 = **1.75**

> ⚠️ **SCOPE DRIFT DETECTED:** The ratio exceeds 1.5. *Taken: option 1, intentional growth.* Each addition closes a gap in the approved scope, but the discovery artefact needs amending and Chris Walker's approval.

## NFR profile
`artefacts/automated-dependency-security-scanning/nfr-profile.md` | Status: Draft, pending the open items

| Area | Requirement |
|---|---|
| Performance | PR scan adds ≤ 3 minutes; total pipeline ≤ 15 minutes |
| Cost | ≤ £3,000 per year |
| Security | Least-privilege tokens; protected secrets; authorised exception approvers; bot cannot merge |
| Data classification | Confidential (proposed): lists unpatched weaknesses |
| Data residency | Not defined |
| Availability | No SLA defined; the gate fails closed |
| Audit | Gate outcomes and exceptions logged; retention period open |
| Compliance frameworks | None identified |

## Entries for `decisions.md`

| Type | Decision |
|---|---|
| SCOPE | Add S1.1, S1.4 and S2.1; pending discovery amendment |
| SCOPE | Patch PRs cover known vulnerabilities only, not all patch updates |
| SCOPE | GitHub entitlement and Slack access are unconfirmed. S1.1 tests both; if either is unavailable, defer the affected ACs and reinstate them when it is available |
| DESIGN | Incomplete scans block merges, to protect M2's zero target |
| DESIGN | Unscored CVEs do not block but stay visible. This is a known M2 blind spot, since scores can arrive after disclosure |
| DESIGN | Security Engineers approve exceptions; authors cannot approve their own |

## Pipeline state to apply

Merge this into the feature entry in `.github/pipeline-state.json`. Set `updatedAt` when applying it, and seed `guardrails` from the registry if one exists.

```json
{
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "epics": [
    {
      "slug": "pre-merge-vulnerability-gate",
      "name": "Pre-merge vulnerability gate",
      "status": "not-started",
      "stories": [
        { "slug": "verify-and-select-scanner", "name": "Verify and select the scanner", "stage": "definition", "health": "green" },
        { "slug": "scan-dependency-changes-on-pr", "name": "Scan dependency changes on every PR to main", "stage": "definition", "health": "green" },
        { "slug": "block-high-severity-merges", "name": "Block merges with CVSS >= 7.0 vulnerabilities", "stage": "definition", "health": "green" },
        { "slug": "record-exceptions-and-gate-outcomes", "name": "Record exceptions and gate outcomes", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "reduce-exposure-on-main",
      "name": "Reduce exposure on main",
      "status": "not-started",
      "stories": [
        { "slug": "detect-new-vulnerabilities-on-main", "name": "Detect newly disclosed vulnerabilities on main", "stage": "definition", "health": "green" },
        { "slug": "send-weekly-vulnerability-digest", "name": "Send the weekly vulnerability digest", "stage": "definition", "health": "green" },
        { "slug": "open-patch-level-fix-prs", "name": "Open PRs for patch-level security fixes", "stage": "definition", "health": "green" }
      ]
    }
  ],
  "metrics": [
    { "id": "M1", "contributingStories": ["verify-and-select-scanner", "detect-new-vulnerabilities-on-main", "send-weekly-vulnerability-digest", "open-patch-level-fix-prs"] },
    { "id": "M2", "contributingStories": ["verify-and-select-scanner", "scan-dependency-changes-on-pr", "block-high-severity-merges", "record-exceptions-and-gate-outcomes"] }
  ]
}
```

---

## Definition drafted: ⚠️ scope approval needed

**Learning for `workspace/learnings.md`:** Check that every metric's qualifying terms, such as "recorded exception", have an MVP item that produces them before discovery is approved.

**Estimate:** Skipped for this run. The complexity mix for `/estimate` is 1:1, 2:5, 3:1.

**Next steps**
1. Chris Walker confirms the three decisions at the top.
2. Save the artefacts and apply the pipeline state.
3. Run `/review`, starting with **S1.1**. Discovery was approved in April 2026, so S1.1 should also recheck the 12-minute baseline and current licence prices.