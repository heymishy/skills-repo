# Definition of Done: aml.2, Route threshold breach alerts to compliance channels

**Verdict: COMPLETE WITH DEVIATIONS**

I could not write files or update `.github/pipeline-state.json` in this run, so the artefact and state changes below are not saved. I have written the DoD output in full here.

**Choices made without operator input:**
- Metric measurement gate: answered **"not yet"**. The metric context says M1 needs aml.1 integration to be live, and no M1 measurement exists.
- Live-delivery gap on AC1 and AC2: marked ⚠️ rather than ✅. I could not run a live check against Slack or the email transport from here.

**Entry conditions:** PR #187 is recorded as merged on 2026-06-13. The story, test plan and DoR artefacts are all supplied. Conditions met.

**Source issue:** Not checked. The script `scripts/check-source-issue-closure.js` could not be run from this environment.

## AC coverage

| AC | Requirement | Evidence | Verification strength | Status |
|----|-------------|----------|-----------------------|--------|
| AC1 | Slack message to `#aml-alerts` with alert details; returns `{ slack: 'sent', email: 'sent' }` | T1, T2 (mocked `slackClient`) | `unit` | ⚠️ |
| AC2 | Email to `compliance@enterprise.com`, subject `AML Threshold Breach — [alertId]` | T3, T4 (mocked `emailTransport`) | `unit` | ⚠️ |
| AC3 | Partial failure returns partial success; does not throw | T5, T6. PR reports Slack 5xx returns `{ slack: 'failed', email: 'sent' }` | `unit` | ✅ |

**Why AC1 and AC2 are ⚠️:** Both claim a real-world effect in a third-party system (a Slack message arriving in `#aml-alerts`, an email arriving at `compliance@enterprise.com`). Mocked unit tests prove the code calls the client correctly, not that the message was delivered. To close these:
- Run a live dispatch against staging, then confirm the message in `#aml-alerts` and the email in the compliance inbox.
- Or record a RISK-ACCEPT in `decisions.md` naming this gap.

AC3 is an internal behaviour (no throw, correct return shape), so unit evidence is adequate.

## Out-of-scope check

The PR changes only `src/compliance/alert-router.js` and `tests/compliance/alert-router.test.js`. Nothing in the file list touches SAR filing, MLRO escalation, alert deduplication, or threshold detection (aml.1). No scope deviation observed.

## Test plan coverage

- T1–T8 cover AC1, AC2, AC3 and NFR-1 as planned. No gaps in the test plan.
- The PR reports 8/8 passing. CI run status was not supplied, so I have taken the PR's statement as the evidence.
- No `CSS-layout-dependent` gaps. Layout gap audit: not applicable.

## NFR check

**NFR-1** (every dispatch logged to `src/audit/audit-logger.js` with alertId, timestamp and channel statuses): ✅ `unit`. T7 confirms `auditLogger.log` is called on each invocation, and T8 confirms the entry contains alertId and per-channel statuses. The PR notes the router uses the audit logger rather than `console.log`, as the architecture constraint requires. No `nfr-profile.md` was supplied, so this uses the story-level NFR.

## UI-evidence gate

N/A. No ACs describe browser-observable behaviour.

## Metric signal

**M1: threshold breach detection latency (target < 15 minutes)**
- Signal: `not-yet-measured`
- Evidence note: aml.2 is the final step of detection. M1 cannot be measured until aml.1 and aml.2 are both live. aml.1 integration has not been confirmed.
- Date measured: null

## Deviations and follow-up actions

1. **AC1 and AC2 live delivery not verified.** Run a staging dispatch and confirm the Slack message and email, or record RISK-ACCEPT in `decisions.md`.
2. **Deferred item registration (required).** M1 was recorded `not-yet-measured`, so a deferred-item record must be written:
   ```
   node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "M1 threshold breach detection latency" --evidence "aml.2 is the final detection step; M1 measurable only after aml.1 and aml.2 are both live" --feature 2026-06-13-aml-threshold-monitoring --story aml.2
   ```
3. **Pipeline state update (required, not yet done).** Run this from the project root:
   ```
   node bin/skills gate-advance 2026-06-13-aml-threshold-monitoring aml.2 definition-of-done artefacts/2026-06-13-aml-threshold-monitoring/dod/aml-2-dod.md dodStatus=complete prStatus=merged health=amber releaseReady=false layoutGapsAtMerge=false layoutGapsRiskAccepted=false
   ```
   `releaseReady=false` and `health=amber` follow the rule that any deviation holds the story out of release until resolved.
4. **Timing record.** Not written. Append one record to `.github/pipeline-timings.jsonl` via `appendTimingRecord` with `skill` and `stage` set to `definition-of-done` and `storySlug` set to `aml.2`.
5. **Feature-completion check.** Skipped. I could not read the state file to see whether all stories in the feature are DoD-complete, so the `/trace` prompt and the automatic playback capture were not assessed.

**Pipeline state updated: NOT done in this run.** Items 2, 3 and 4 must be completed before this story can be marked done in state.