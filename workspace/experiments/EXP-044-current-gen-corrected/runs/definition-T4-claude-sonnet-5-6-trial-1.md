# Definition: Automated Dependency Security Scanning

Entry conditions pass: discovery is approved and both metrics have targets. **The stories are drafted, but resolve these before build:**

| # | Issue | What I did |
|---|---|---|
| 1 | **Cost and plan risk.** From my own knowledge, not checked against your organisation: on private repositories, GitHub's dependency review needs a paid per-committer security add-on, which could exceed £3,000 a year. Enforced merge blocking may also need a paid plan. | S1 verifies this first and considers open-source scanners (e.g. OSV-Scanner). |
| 2 | **M2 counts "recorded exceptions", but the MVP has no way to record one.** A High CVE with no available fix would leave a PR stuck or bypassed without a record. | Added S3 and S4, **pending Chris Walker's approval**. |
| 3 | **The digest conflicts with an exclusion.** It reports *all* open vulnerabilities, but the scanner "operates on incoming PRs only". | S5 scans the current state of `main`. Historical re-scanning stays excluded. Needs confirmation. |
| 4 | **M1 (under 7 days) is at risk.** Auto PRs cover patch bumps only, so fixes needing minor or major upgrades stay manual. No one is named to merge the auto PRs. | S5 flags manual fixes. S6 assigns an owner. |
| 5 | **Branch mismatch.** The problem describes production branches, but the MVP gates only `main`. | Stories follow the MVP. Confirm that `main` feeds all production branches. |

## Choices made (no reply possible)
- **Scope:** all four MVP items.
- **Slicing:** option 4, **risk-first**, because cost, tooling and the pipeline time limit are unproven.
- **Structure:** one epic, since there are fewer than 8 stories.
- **Scope additions:** option 1 (add to MVP), subject to approval.

**Architecture constraints:** I couldn't read `architecture-guardrails.md`, so guardrails were **not checked**. I also couldn't read the standards index or templates, so there are no `domain` tags and the layout follows the skill's rules.

---

## Epic: `dependency-security-scanning`

**Goal:** stop High and Critical dependency vulnerabilities reaching `main` unrecorded, and shorten the time to patch those already there.
**Slicing strategy:** Risk-first.
**Guardrails:** Not available.
**Order:** S1 → S2 → S3 → S4, then S5 and S6 (both can start after S1).

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    PR[PR workflow] --> SCAN[Scanner step]\n    SCAN --> GATE[Severity gate]\n    EXC[Exception check] --> GATE\n    GATE --> CHECK[Required status check]\n    AUDIT[Monthly merge audit] --> CHECK\n    AUDIT --> EXC\n    DIGEST[Weekly digest workflow] --> SCAN\n    DIGEST --> SLACK[security-alerts Slack]\n    PATCH[Patch update config] --> PR"}}---

---

### S1: `s1-scan-every-pr` (complexity 3)
**As a** Security Engineer, **I want** every PR to `main` scanned for dependency vulnerabilities, **so that** I see new CVE risk before merge (M2).

**Acceptance criteria**
1. **Given** the candidate scanners, **when** selection is complete, **then** a decision record states the chosen tool, the required GitHub plan and the total annual cost, which is £3,000 or less.
2. **Given** a PR targeting `main`, **when** it is opened or updated, **then** a check lists each vulnerability in new or changed direct and transitive dependencies, with package, version, CVE or advisory ID, CVSS score and fixed version.
3. **Given** representative PRs, **when** the pipeline runs with the scan, **then** the scan adds no more than 3 minutes and total run time is no more than 15 minutes.
4. **Given** the scanner fails or times out, **when** the check finishes, **then** it reports failure, not success.

**Out of scope:** merge blocking (S2), container images, historical audit.
**Architecture constraints:** runs in GitHub Actions; cost and time limits above.
**NFRs:** 3-minute overhead; read-only repository access for the scan.
**Dependencies:** none.

### S2: `s2-block-high-severity` (complexity 2)
**As a** Squad Tech Lead, **I want** PRs introducing a CVSS ≥ 7.0 vulnerability blocked, **so that** none merge to `main` unnoticed (M2).

**Acceptance criteria**
1. **Given** a new or changed dependency with a CVSS score of 7.0 or higher, **when** the check completes, **then** it fails and merge is blocked.
2. **Given** all findings score below 7.0, **when** the check completes, **then** it passes and lists them.
3. **Given** a High vulnerability only in an unchanged dependency, **when** the check completes, **then** the PR is not blocked.
4. **Given** an advisory has no NVD score, **when** the check runs, **then** it uses the advisory source's score. If there is no score at all, it shows an "unscored" warning without blocking.
5. **Given** the check has failed or not reported, **when** a user tries to merge, **then** branch protection prevents it.

**Out of scope:** custom suppression rules, internal scoring, non-`main` branches.
**Architecture constraints:** required status check on `main`.
**NFRs:** the failure message names the package and fixed version.
**Dependencies:** `s1-scan-every-pr`.

### S3: `s3-record-exception` (complexity 2) ⚠️ Scope addition
**As a** Security Engineer, **I want** to approve and record a one-off exception on a blocked PR, **so that** any High CVE merge is deliberate and recorded (M2).

**Acceptance criteria**
1. **Given** a blocked PR, **when** an authorised security approver grants an exception with a reason, **then** the check passes and the PR shows approver, reason, CVE IDs and time.
2. **Given** someone who is not an authorised approver, **when** they attempt an exception, **then** the PR stays blocked.
3. **Given** an approved exception, **when** a later commit adds a different High CVE, **then** the PR is blocked again.

**Out of scope:** reusable or repository-wide suppression (Phase 2), Jira tickets.
**Architecture constraints:** exceptions apply to one PR and the named CVEs only.
**NFRs:** exception records cannot be silently removed by the PR author.
**Dependencies:** `s2-block-high-severity`.

### S4: `s4-merge-audit-log` (complexity 2) ⚠️ Scope addition
**As a** Security Engineer, **I want** a monthly record of gate results for merged PRs, **so that** I can verify the zero-unrecorded-merges target (M2).

**Acceptance criteria**
1. **Given** PRs merged to `main` in a month, **when** the report is generated, **then** each shows its check result and any exception.
2. **Given** a PR merged with a failed or missing check and no exception, such as by admin bypass, **when** the report is generated, **then** it is flagged as a violation.
3. **Given** a month with no violations, **when** the report is generated, **then** it explicitly states zero.

**Out of scope:** dashboards, auditing merges made before deployment.
**Architecture constraints:** built from GitHub's own records; no new datastore.
**NFRs:** records kept for at least 12 months (proposed).
**Dependencies:** `s3-record-exception`.

### S5: `s5-weekly-digest` (complexity 2)
**As a** Security Engineer, **I want** a weekly Slack digest of open dependency vulnerabilities, **so that** existing exposure is acted on (M1).

**Acceptance criteria**
1. **Given** the weekly schedule (proposed: Monday 09:00 UK time), **when** it runs, **then** `#security-alerts` receives all open vulnerabilities on `main` across in-scope repositories, grouped by severity.
2. **Given** an entry, **when** it is shown, **then** it includes repository, package, CVE ID, NVD disclosure date, days open and whether the fix is patch, minor, major or unavailable.
3. **Given** no open vulnerabilities, **when** it runs, **then** a zero-findings message is posted.
4. **Given** any repository scan fails, **when** the digest is posted, **then** it names that repository as not scanned.

**Out of scope:** real-time alerts, Jira, historical re-scan.
**Architecture constraints:** Slack credential held as a GitHub secret.
**NFRs:** vulnerability details go only to the named channel.
**Dependencies:** `s1-scan-every-pr`.

### S6: `s6-auto-patch-prs` (complexity 2)
**As a** Platform Engineer, **I want** patch-version update PRs raised automatically, **so that** fixes reach `main` without manual dependency review (M1).

**Acceptance criteria**
1. **Given** a newer patch version of a dependency, **when** the daily update job runs, **then** a PR is opened against `main`.
2. **Given** only a minor or major update is available, **when** the job runs, **then** no PR is opened.
3. **Given** a generated PR, **when** it is opened, **then** the CI pipeline and vulnerability check run on it, and it is assigned to a named owning team.
4. **Given** the first two weeks of operation, **when** they end, **then** the weekly PR count is recorded and compared with the assumed limit of fewer than 20.

**Out of scope:** auto-merge, minor or major upgrades.
**Architecture constraints:** patch-only filtering. Check this for security-triggered updates too, as some tools apply separate rules to them.
**NFRs:** no write access beyond branches and PRs.
**Dependencies:** `s1-scan-every-pr`.

---

## Checks

**Testability:** no ACs flagged for wording. S1 AC1, S4 AC1–3 and S6 AC4 need review of a document or report, not an automated test.

**Platform availability:** S2 AC1 and AC5 depend on branch protection being available on your plan, which is **unverified**. S5 depends on a Slack integration, also unverified. S1 must confirm both. If either is unavailable, defer the affected ACs and log a SCOPE decision.

**Regulated constraints (Step 4a):** skipped, as discovery names none.

**Metric coverage**

| Metric | Stories |
|---|---|
| M1: exposure window | S5, S6 |
| M2: High CVE merge rate | S1, S2, S3, S4 |

No metric or story gaps. Coverage does not mean M1's target will be met (issue 4).

**Scope accumulator:** 4 MVP items, all covered; 6 stories (ratio 1.5); 2 additions awaiting approval; 0 deferred; 0 without a metric. The ratio does not exceed 1.5, but S3 and S4 are still real growth.

## NFR profile (`nfr-profile.md`)
- **Status:** Draft, pending confirmation
- **Performance:** scan adds ≤ 3 minutes; pipeline ≤ 15 minutes
- **Cost:** ≤ £3,000 a year
- **Security:** least-privilege access, secrets held securely, controlled exception approval, fail on scan error
- **Data classification:** Confidential (proposed)
- **Data residency:** none stated
- **Availability SLA:** not defined
- **Compliance frameworks:** none stated

## Decisions to log (`decisions.md`)
- SCOPE: add S3 and S4 (pending Chris Walker).
- SCOPE: current-state scan of `main` for the digest (pending).
- DESIGN: scan includes transitive dependencies.
- DESIGN: scan errors fail the check; unscored advisories warn only.

## Pipeline state
**Not updated:** I can't read or write files here, so no artefacts, timing record or state were saved. Merge this into the feature's entry in `.github/pipeline-state.json`, setting `updatedAt` when you apply it:

```json
{
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "risk-first",
  "epics": [{
    "slug": "dependency-security-scanning",
    "name": "Dependency security scanning",
    "status": "not-started",
    "stories": [
      {"slug": "s1-scan-every-pr", "name": "Scan every PR", "stage": "definition", "health": "green"},
      {"slug": "s2-block-high-severity", "name": "Block High severity", "stage": "definition", "health": "green"},
      {"slug": "s3-record-exception", "name": "Record exception", "stage": "definition", "health": "green"},
      {"slug": "s4-merge-audit-log", "name": "Merge audit log", "stage": "definition", "health": "green"},
      {"slug": "s5-weekly-digest", "name": "Weekly digest", "stage": "definition", "health": "green"},
      {"slug": "s6-auto-patch-prs", "name": "Automatic patch PRs", "stage": "definition", "health": "green"}
    ]
  }],
  "metrics": [
    {"id": "M1", "contributingStories": ["s5-weekly-digest", "s6-auto-patch-prs"]},
    {"id": "M2", "contributingStories": ["s1-scan-every-pr", "s2-block-high-severity", "s3-record-exception", "s4-merge-audit-log"]}
  ],
  "guardrails": []
}
```

`guardrails` is empty only because the registry couldn't be read. Don't overwrite any existing entries with it.

**Definition drafted:** 1 epic, 6 stories (complexity 2: five, 3: one). I skipped the learnings and `/estimate` prompts. The next step is `/review`, after Chris Walker decides on issues 2 and 3.