# Definition: Automated Dependency Security Scanning

I've broken this into **2 epics and 7 stories, sliced risk-first**. All 4 MVP items and both metrics are covered. **Two stories go beyond the approved MVP** and need Chris Walker's confirmation before `/definition-of-ready`.

I have no file access in this run, so nothing has been saved and pipeline state has not been updated. The content below is ready to save at the paths shown.

## Needs a human decision

| # | Issue | What I assumed |
|---|---|---|
| 1 | **The discovery contradicts itself.** MVP item 3 reports *all open* vulnerabilities, but Out of Scope says the scanner runs on "incoming PRs only". PR scans can't see CVEs disclosed against dependencies already on main, so M1 is also unreachable. | Added S2.1, a daily scan of main's current dependencies. Auditing past history stays out of scope. |
| 2 | **M2 relies on a "recorded exception", but no MVP item provides one.** | Added S1.4, a per-PR exception. Reusable suppression rules stay in Phase 2. |
| 3 | **M1 may be missed even if every story ships.** Automated PRs cover patch bumps only. Fixes needing minor or major versions remain manual, and automated PRs still need prompt review. | No story added. S1.1 measures the share of fixes that patch bumps can deliver. |
| 4 | **M1's baseline and target may measure different things.** The 47 days runs to a *production branch*; the target runs to *main*. | Used main. The Security Engineer should confirm the baseline is comparable. |
| 5 | **"Patch-eligible updates" is ambiguous.** It could mean all patch bumps or only those fixing vulnerabilities. | Security fixes only, since routine bumps don't move M1 and add review work. |

## Choices made in place of confirmation

- **Scope:** proceeded with all four MVP items.
- **Slicing strategy:** 4, risk-first. Three unverified assumptions (plan and cost, CVSS reliability, PR volume) could invalidate later stories.
- **Epic grouping:** accepted as proposed: pre-merge prevention (M2) and post-merge exposure (M1).
- **Architecture guardrails:** `architecture-guardrails.md` was not supplied, so ⚠️ no guardrail check was performed.
- **Reference materials and domain tags:** no reference materials or standards index were supplied, so no `domain` tags are set.
- **Templates:** not supplied. The fields follow the skill's requirements, so check them against `templates/` when saving.

---

# Epic 1: Stop high-severity vulnerabilities before merge

`artefacts/automated-dependency-security-scanning/epics/prevent-vulnerable-merges.md`

**Goal:** Every PR to main shows its dependency risk, and CVSS ≥ 7.0 vulnerabilities in new or changed dependencies cannot merge without a recorded exception.

**Slicing strategy:** Risk-first
**Metric:** M2
**Guardrails:** Not available at definition
**Stories:** S1.1 to S1.4
**Out of scope:** Container scanning, reusable suppression rules, Jira integration

**Program design:** File names are proposed because the repository was not available to inspect.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    PRWF[workflows/dependency-pr-check.yml]\n    DAILY[workflows/dependency-main-scan.yml]\n    WEEKLY[workflows/dependency-digest.yml]\n    SCAN[scripts/scan-dependencies]\n    POLICY[scripts/evaluate-severity]\n    EXC[scripts/check-exception]\n    AUDIT[scripts/write-audit-record]\n    FIND[Current findings for main]\n    DIGEST[scripts/post-digest]\n    PATCH[scripts/open-patch-pr]\n    SLACK[Slack security-alerts]\n    PRWF --> SCAN\n    PRWF --> POLICY\n    POLICY --> EXC\n    POLICY --> AUDIT\n    DAILY --> SCAN\n    DAILY --> FIND\n    FIND --> PATCH\n    PATCH --> PRWF\n    WEEKLY --> DIGEST\n    FIND --> DIGEST\n    DIGEST --> SLACK"}}---

## S1.1: Prove the scanner fits our plan, budget and pipeline

`stories/prove-scanner-fit.md` | Complexity: 2 | MVP items: enabler for 1–4

**As a** Platform Engineer, **I want** a scanner proven against our GitHub plan and pipeline, **so that** the merge block behind M2 rests on verified tooling.

**Acceptance criteria**
1. **Given** the current GitHub organisation plan, **when** candidate scanners are assessed, **then** `decisions.md` records the selected scanner, the plan features it needs, and whether each is available for our repositories.
2. **Given** the selected scanner, **when** its annual cost is calculated, **then** the recorded total, including any licence or plan upgrade, is at most £3,000.
3. **Given** a representative repository, **when** the scanner runs on 10 PR builds, **then** each run's added time is recorded and none exceeds 3 minutes.
4. **Given** a test branch containing a dependency with a known CVSS ≥ 7.0 CVE, **when** the scanner runs, **then** its output names the package, version, CVE and score.
5. **Given** main's current dependencies, **when** a one-off sizing scan runs, **then** the record shows the number of open vulnerabilities, the percentage fixable by a patch bump, the percentage without an NVD score, and the projected weekly patch PR volume.
6. **Given** no candidate meets AC1–AC4, **when** the assessment ends, **then** `decisions.md` records a no-go and the failed limits, and S1.2 does not start.

**Out of scope:** Production rollout, enforcement, purchasing a plan upgrade.

**Architecture constraints:** C1 (≤ 3 minutes added, 15-minute ceiling); C2 (≤ £3,000 per year).

**NFRs:** Scanner runs with least-privilege, read-only repository access.

**Dependencies:** None.

**Notes:** Check two GitHub plan limits early: whether private repositories need a paid security add-on for native PR dependency review, and whether the plan supports required status checks on private repositories.

## S1.2: Show dependency vulnerabilities on every PR

`stories/pr-dependency-scan.md` | Complexity: 2 | MVP item: 1

**As a** Squad Tech Lead, **I want** each PR to show known vulnerabilities in its dependency changes, **so that** I can act before merge and keep high-severity CVEs off main (M2).

**Acceptance criteria**
1. **Given** a PR targeting main that adds or changes a dependency, **when** it is opened or updated, **then** a dependency check result appears on the PR.
2. **Given** a changed direct or transitive dependency has a known vulnerability, **when** the scan completes, **then** the result lists the package, version, CVE, CVSS score and fixed version where one exists.
3. **Given** a PR with no dependency changes, **when** the check runs, **then** it reports a pass and does not remain pending.
4. **Given** a vulnerability exists on main in a dependency the PR does not change, **when** the scan completes, **then** it is not attributed to the PR.
5. **Given** the scan is enabled, **when** 20 consecutive PR builds are measured, **then** the scan adds at most 3 minutes to each and no build exceeds 15 minutes because of the scan.

**Out of scope:** Blocking merges (S1.3); PRs targeting other branches; container images.

**Architecture constraints:** C1; C2; use the scanner selected in S1.1.

**NFRs:** Performance as AC5. No secrets exposed to PRs from forks.

**Dependencies:** `prove-scanner-fit`

## S1.3: Block merges that introduce CVSS ≥ 7.0 vulnerabilities

`stories/block-high-severity-merge.md` | Complexity: 2 | MVP item: 2

**As a** Platform Engineer, **I want** vulnerable dependency changes blocked automatically, **so that** no CVSS ≥ 7.0 CVE reaches main without a recorded exception (M2).

**Acceptance criteria**
1. **Given** a new or changed dependency has a CVE scored 7.0 or higher, **when** the check completes, **then** it fails and GitHub prevents the merge.
2. **Given** the highest score in the changed dependencies is 6.9, **when** the check completes, **then** it passes and lists the finding as a warning.
3. **Given** a CVE has no NVD score, **when** the check evaluates it, **then** it uses the score published in the advisory; if neither exists, the check shows an "unscored" warning and does not block.
4. **Given** the scanner or its vulnerability data is unavailable, **when** the check runs, **then** it fails with a "scan could not complete" message distinct from a vulnerability failure.
5. **Given** a PR merges to main, **when** its audit record is read, **then** it shows the PR, commit, timestamp, findings, scores, check outcome and any administrator bypass.

**Out of scope:** Configurable thresholds; suppression rules; an internal scoring layer; CVEs disclosed after the check ran (S2.1 detects these).

**Architecture constraints:** C1; enforce through a required status check on main.

**NFRs:** Audit records are retained for at least 12 months (proposed) and cannot be edited by PR authors.

**Dependencies:** `pr-dependency-scan`

## S1.4: Record an exception for a blocked PR

`stories/record-merge-exception.md` | Complexity: 2 | **Scope addition**

> ⚠️ **SCOPE NOTE:** Not in the discovery MVP. M2 and the second success indicator both depend on a "recorded exception". Without this story, urgent merges would need an untracked administrator bypass. **Selected: 1, add to MVP.**

**As a** Security Engineer, **I want** to approve and record an exception for a specific blocked PR, **so that** every high-severity merge is accounted for in M2.

**Acceptance criteria**
1. **Given** a PR blocked by a CVE, **when** a Security Engineer approves an exception with a reason, **then** the check passes for that CVE and package version on that PR.
2. **Given** a PR with an exception for one CVE, **when** a different CVE scored 7.0 or higher is present, **then** the PR remains blocked.
3. **Given** a user outside the approver group, or the PR's own author, **when** they attempt to approve an exception, **then** it is rejected and the PR remains blocked.
4. **Given** an approved exception, **when** the audit record is read, **then** it shows the CVE, package version, PR, reason, approver and time.

**Out of scope:** Exceptions reused across PRs; ignore lists; automatic expiry.

**Architecture constraints:** Must not become a general suppression mechanism, which is Phase 2.

**NFRs:** Approval restricted to a named security group; same retention as S1.3.

**Dependencies:** `block-high-severity-merge`

---

# Epic 2: Shorten exposure to newly disclosed vulnerabilities

`artefacts/automated-dependency-security-scanning/epics/shorten-cve-exposure.md`

**Goal:** Vulnerabilities affecting main are found daily, reported weekly and, where a patch bump fixes them, turned into PRs automatically.

**Slicing strategy:** Risk-first
**Metric:** M1
**Guardrails:** Not available at definition
**Stories:** S2.1 to S2.3
**Out of scope:** Historical exposure audit, automatic merging, minor or major version updates

## S2.1: Scan main's current dependencies daily

`stories/scan-main-daily.md` | Complexity: 2 | **Scope addition**

> ⚠️ **SCOPE NOTE:** Conflicts with the "incoming PRs only" wording. It is required by MVP item 3 and M1, because a CVE can be disclosed after a dependency has merged. Daily scanning avoids using up the 7-day target on detection. **Selected: 1, add to MVP.**

**As a** Security Engineer, **I want** main's current dependencies checked daily, **so that** newly disclosed CVEs are found early enough to meet the 7-day target (M1).

**Acceptance criteria**
1. **Given** a dependency on main has a CVE in the scanner's vulnerability data, **when** the daily scan completes, **then** the findings list the package, version, CVE, severity, disclosure date, first-detected date and fixed version where one exists.
2. **Given** a vulnerability remains open across two scans, **when** the second completes, **then** it appears once and keeps its original first-detected date.
3. **Given** main no longer contains the vulnerable version, **when** the next scan completes, **then** the finding is no longer listed as open.
4. **Given** a scheduled scan fails, **when** the failure occurs, **then** an alert is sent to the Platform Engineer and the last successful findings keep their original scan date.

**Out of scope:** Scanning past commits or releases; calculating past exposure; branches other than main.

**Architecture constraints:** C2, including scheduled runner minutes; reuse the S1.1 scanner.

**NFRs:** Findings are visible only to people with repository or security access.

**Dependencies:** `prove-scanner-fit`

## S2.2: Send a weekly vulnerability digest to Slack

`stories/weekly-slack-digest.md` | Complexity: 1 | MVP item: 3

**As a** Security Engineer, **I want** a weekly summary of open dependency vulnerabilities, **so that** those without an automated fix are acted on and M1 exposure falls.

**Acceptance criteria**
1. **Given** open vulnerabilities on main, **when** the weekly schedule runs, **then** one digest appears in the security-alerts channel with counts grouped by severity.
2. **Given** open vulnerabilities rated CVSS ≥ 7.0, **when** the digest is posted, **then** each shows its package, CVE, days since disclosure, and whether a patch, minor or major update fixes it.
3. **Given** no open vulnerabilities, **when** the schedule runs, **then** the digest states that none are open and gives the last successful scan date.
4. **Given** the latest successful scan is more than 48 hours old, **when** the digest is posted, **then** it displays a stale-data warning.
5. **Given** Slack rejects the message, **when** delivery fails, **then** the workflow run is marked failed.

**Out of scope:** Real-time alerts; Jira tickets; other channels; per-squad digests.

**Architecture constraints:** C2; Slack credentials held in the approved secret store.

**NFRs:** Security-alerts channel membership is reviewed before launch, since the digest reveals unpatched weaknesses.

**Dependencies:** `scan-main-daily`; `[External: Slack posting permission for security-alerts, to be confirmed before the story starts]`

## S2.3: Open PRs for patch-level security fixes

`stories/auto-patch-prs.md` | Complexity: 2 | MVP item: 4

**As a** Platform Engineer, **I want** PRs created automatically when a patch version fixes a vulnerability, **so that** fixes reach main within the 7-day target without manual preparation (M1).

**Acceptance criteria**
1. **Given** a patch version fixes an open vulnerability, **when** the daily scan completes, **then** a PR to main is opened with the package, old and new versions, and CVEs fixed.
2. **Given** the only fix needs a minor or major version, **when** the scan completes, **then** no PR is opened.
3. **Given** an open automated PR already covers the fix, **when** the next scan completes, **then** no duplicate is opened.
4. **Given** an automated PR is opened, **when** its checks are viewed, **then** all required checks for main, including the dependency check, have run.
5. **Given** 20 automated PRs have been opened in the past 7 days, **when** more fixes are found, **then** no further PR is opened, the remaining fixes are listed in the workflow output, and the highest-severity fixes are selected first when capacity returns.

**Out of scope:** Automatic merging; minor or major updates; routine patch bumps with no security fix.

**Architecture constraints:** C2; automated PRs pass the same branch protection as human PRs.

**NFRs:** The automation identity can create branches and PRs but cannot approve or merge them.

**Dependencies:** `scan-main-daily`, `block-high-severity-merge`

**Notes:** PRs created with the default GitHub Actions token may not trigger other workflows normally. AC4 covers this risk.

---

# Coverage and checks

## Benefit coverage matrix

| Metric | Stories that move it | Coverage |
|---|---|---|
| M1: CVE exposure window | S2.1, S2.2, S2.3 | ⚠️ Covered, but the target is at risk (decision 3) |
| M2: High-severity merge rate | S1.1, S1.2, S1.3, S1.4 | ✅ Covered |

There are no orphaned metrics or unlinked stories. S1.1 also enables M1.

## Scope accumulator

| MVP item | Stories |
|---|---|
| 1. Scan every PR | S1.1, S1.2 |
| 2. Block CVSS ≥ 7.0 | S1.3 |
| 3. Weekly digest | S2.2, supported by S2.1 |
| 4. Automated patch PRs | S2.3, supported by S2.1 |

- **Stories to MVP items:** 7 to 4, a ratio of **1.75**
- **Scope additions:** 2 (S1.4, S2.1)
- **Deferred stories:** 0

⚠️ **SCOPE DRIFT DETECTED.** The ratio exceeds 1.5, and the additions have only my default approval. **Selected: 1, intentional growth**, because both are needed to meet targets already approved. If S2.1 is rejected, S2.2 and S2.3 can't work as written. If S1.4 is rejected, M2 needs another exception process.

## Other checks

- **Regulated constraints (Step 4a):** skipped, as the discovery names no compliance framework or legal obligation.
- **Dependency chain:** all story references resolve within this set, with one external Slack dependency.
- **Platform availability:** GitHub Actions and Slack are treated as available because the approved discovery relies on them. Scanner and plan fit is unverified, so S1.1 gates all later work.
- **Testability:** no ACs flagged.
- **Migration stories and data model:** none. No database tables are proposed.

## Proposed discovery amendment

> **Add to MVP scope:**
> 5. Daily scan of current dependencies on main
> 6. Per-PR recorded exception, approved by a Security Engineer
>
> **Replace the historical audit exclusion with:** "Historical dependency audit: past commits, releases and past exposure are not scanned. Current dependencies on main are in scope."

## Entries for `decisions.md`

| Type | Decision | Status |
|---|---|---|
| SCOPE | Add daily scan of main (S2.1) | Needs Chris Walker's confirmation |
| SCOPE | Add per-PR exceptions (S1.4) | Needs Chris Walker's confirmation |
| SCOPE | Limit automated PRs to security fixes | Needs Chris Walker's confirmation |
| DESIGN | Risk-first slicing, with S1.1 as a go/no-go gate | Default taken |
| DESIGN | Unscored CVEs warn but do not block | Security Engineer to confirm |
| DESIGN | Incomplete scans block the merge | Platform and Security Engineers to confirm |

## NFR profile

`artefacts/automated-dependency-security-scanning/nfr-profile.md` | Status: Active, default confirmation

| Area | Requirement |
|---|---|
| Performance | Scan adds ≤ 3 minutes; pipeline ceiling 15 minutes |
| Cost | ≤ £3,000 per year |
| Security | Least-privilege automation; restricted exception approval; protected secrets |
| Data classification | Internal (proposed); findings on unpatched vulnerabilities may warrant Confidential |
| Data residency | Not defined |
| Availability SLA | Not defined; scan outages block merges, so agree a support route |
| Audit retention | 12 months (proposed) |
| Compliance frameworks | None identified |

## Pipeline state to apply

Merge this into the feature's entry in `.github/pipeline-state.json`. Merge the metric fields into the existing metric entries, matching their identifiers.

```json
{
  "slug": "automated-dependency-security-scanning",
  "stage": "definition",
  "health": "green",
  "updatedAt": "2026-12-31",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "metrics": [
    { "id": "M1", "contributingStories": ["scan-main-daily", "weekly-slack-digest", "auto-patch-prs"] },
    { "id": "M2", "contributingStories": ["prove-scanner-fit", "pr-dependency-scan", "block-high-severity-merge", "record-merge-exception"] }
  ],
  "epics": [
    {
      "slug": "prevent-vulnerable-merges",
      "name": "Stop high-severity vulnerabilities before merge",
      "status": "not-started",
      "stories": [
        { "slug": "prove-scanner-fit", "name": "Prove the scanner fits our plan, budget and pipeline", "stage": "definition", "health": "green" },
        { "slug": "pr-dependency-scan", "name": "Show dependency vulnerabilities on every PR", "stage": "definition", "health": "green" },
        { "slug": "block-high-severity-merge", "name": "Block merges that introduce CVSS >= 7.0 vulnerabilities", "stage": "definition", "health": "green" },
        { "slug": "record-merge-exception", "name": "Record an exception for a blocked PR", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "shorten-cve-exposure",
      "name": "Shorten exposure to newly disclosed vulnerabilities",
      "status": "not-started",
      "stories": [
        { "slug": "scan-main-daily", "name": "Scan main's current dependencies daily", "stage": "definition", "health": "green" },
        { "slug": "weekly-slack-digest", "name": "Send a weekly vulnerability digest to Slack", "stage": "definition", "health": "green" },
        { "slug": "auto-patch-prs", "name": "Open PRs for patch-level security fixes", "stage": "definition", "health": "green" }
      ]
    }
  ]
}
```

The pipeline timing record was not written either, and I have no captured start time to supply.

---

# Definition drafted: not yet saved

- **Epics:** 2
- **Stories:** 7 (complexity 1: 1 story; complexity 2: 6 stories; complexity 3: none)
- **Scope check:** ⚠️ 2 additions awaiting confirmation
- **NFR profile:** drafted
- **Learning for `workspace/learnings.md`:** check that metric wording such as "recorded exception" has a matching MVP item before discovery is approved.
- **Estimate:** skipped for this run. `/estimate` can now use the story count and complexity mix.

**Next:** get Chris Walker's decision on the scope changes, save the artefacts, then run `/review`, starting with S1.1.