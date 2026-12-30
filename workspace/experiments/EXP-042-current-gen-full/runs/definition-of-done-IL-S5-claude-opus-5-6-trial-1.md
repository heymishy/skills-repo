# Definition of Done: crm.4 — Enforce transcript PII retention policy

**PR:** #221, merged (merge date not supplied)
**ACs:** 3 | **NFRs:** 1 | **Planned tests:** 8
**Assessed:** 2026-12-30, from the inline bundle only. I did not inspect the code, CI or a running environment.

## Verdict: COMPLETE WITH DEVIATIONS ⚠️ (not release-ready)

The retention logic is built and all 8 planned tests pass. However, **nothing in this PR runs the job, and its audit log is held only in memory**. On this evidence, the retention policy is not yet being enforced on real transcripts.

## AC coverage

| AC | Status | Evidence | Strength | Deviation or gap |
|---|---|---|---|---|
| AC1: Redact PII, preserve other fields | ⚠️ | T1, T2, T3, S1 | `unit` | D1; not confirmed against a real store |
| AC2: Purge old records | ⚠️ | T4, T5, S2 | `unit` | D1; not confirmed against a real store |
| AC3: Audit entry per acted-upon record | ⚠️ | T6, T7, T8, S3 | `unit` | D2; entries are not durable |

**Why no AC is ✅:** each one claims a real effect on stored data, but the evidence is unit tests using date fixtures. S1–S4 are marked PASS without saying how or where they were run, so I can't count them as live verification.

**UI-evidence gate:** N/A, as no AC describes browser-observable behaviour.

## Deviations

**D1: The boundary behaviour differs from the AC wording.**

| | AC wording | Shipped behaviour | NFR-1 |
|---|---|---|---|
| Redaction | More than 90 days | At 90 days (T1) | Exactly 90 days |
| Purge | More than 365 days | At 365 days (T4) | Exactly 365 days |

The code follows NFR-1 and its specified boundary tests, so the AC wording is probably what needs correcting. The privacy owner should confirm this because purging is irreversible.

**D2: The audit log is in-memory.** `retention-audit-store.js` loses its entries when the process restarts. For purged records, that could remove the only retention evidence this module creates. AC3 doesn't explicitly require durability, but an audit trail for a privacy control needs it.

**D3: The job is not scheduled.** Scheduling is deferred to crm.5, but the story's out-of-scope list doesn't mention this. Until `runRetentionJob()` is triggered, no records are redacted or purged.

## Out-of-scope check ✅

No scope violations found. The PR excludes the consent workflow, attachment redaction, Cosmos DB migration and configurable thresholds.

## Test plan coverage ✅

- **Planned tests:** 8/8 implemented and passing in the supplied `npm test` output. No CI run link was supplied.
- **CSS-layout-dependent gaps:** none listed.
- **Not covered by the plan:**
  - **Repeat runs:** does an already-redacted record get another `REDACTED` audit entry each time the job runs?
  - **Bad dates:** what happens when `createdAt` is missing or invalid?
  - **Partial failure:** what happens if the purge succeeds but the audit write fails?

These are unanswered questions, not confirmed defects.

## NFR check

| NFR | Status | Evidence |
|---|---|---|
| NFR-1: 90/365-day thresholds | ✅ Threshold logic met (`unit`) | T1/T3 cover 90/89 days; T4/T5 cover 365/364 days; S4 confirms fixed constants |
| NFR-1: Operational enforcement | ⚠️ Not evidenced | D2 and D3 |

This check does not establish overall Privacy Act 2020 compliance. The NFR profile should not be marked `Verified` yet.

## Metric signal

No metric context was supplied, so I can't name a metric or its target.

- **Signal:** `not-yet-measured`
- **Evidence note:** The retention job is not scheduled, so there are no production results to measure.
- **Date measured:** null

## Source issue closure

Not checked. No source issue was included in the bundle.

## Follow-up actions

| # | Action | Suggested owner | Before release? |
|---|---|---|---|
| 1 | Deliver crm.5 so the job runs on a schedule | Engineering | Yes |
| 2 | Create a story for durable audit storage | Product / Engineering | Yes |
| 3 | Run the job against a real non-production store; check redaction, purge and audit entries | Engineering / QA | Yes |
| 4 | Confirm the day-90 and day-365 boundaries, then correct AC1 and AC2 | Product / Privacy owner | Yes, before the first real purge |
| 5 | Resolve the repeat-run, bad-date and partial-failure questions; add tests | Engineering | Yes |
| 6 | Link the contributing metric and record a baseline | Product | No |

**Choices made for this non-interactive run:** I chose follow-up work over RISK-ACCEPT for the gaps, since accepting privacy risk needs a named human decision. I did not recommend reopening the PR because the tested logic matches NFR-1.

## Completion summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> **ACs satisfied:** 0/3 fully verified; 3/3 implemented and passing unit tests
> **Deviations:** 3 recorded
> **Test gaps:** None against the plan; 3 additional scenarios flagged
> **Verification strength:** 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> **UI-evidence gate:** N/A
> **Release ready:** No

**State:** Because this was an inline evaluation, no artefact was saved and pipeline state was not updated. If recorded, use `releaseReady: false` and `health: "amber"`, with D1–D3 as the blocker.

**Next step:** Do not run `/release` yet. Complete the pre-release actions above, then run `/trace` once every story in the feature is DoD-complete.