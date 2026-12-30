# Definition of Done: ttp.4 (RBNZ FX transaction reporting)

**Verdict: COMPLETE WITH DEVIATIONS.** All three ACs are covered. NFR-1 (RBNZ format compliance) has no evidence, and the scheduled compliance review date (2026-06-20) has passed with no record of completion. The story is not release-ready.

**Limits of this run:** I have no tools in this session, so I could not read the code, run the test suite, call `gh`, save the DoD artefact, update `.github/pipeline-state.json`, or run the registration scripts. The AC evidence below comes from the test plan summary and PR #318 description, not from my own inspection. The "5/5 pass" result is as reported in the PR. Where the skill requires a command or file write, the exact step is listed under "Steps still to run."

## Step 1: Story and PR confirmed

- **Story:** ttp.4, RBNZ FX transaction reporting
- **PR:** #318, merged 2026-06-12
- **ACs:** 3
- **Tests from plan:** 5 (T1–T5)
- **Source issue:** not checked. `check-source-issue-closure.js` needs to be run (see below).

## Step 2: AC coverage

| AC | Evidence | Verification strength | Result |
|---|---|---|---|
| AC1: report created with all required fields | T1 (all fields present), T2 (date, amount, rate, counterparty LEI) | Tagged `unit`. Whether the tests hit real settlement code or mocks is not confirmed from the materials. | ✅ |
| AC2: passes RBNZ schema validation | T3, run against the portal SDK v2.3 schema validator | `integration-real-code` (the validator is real, but it is not run against the live portal) | ✅ |
| AC3: queued as PENDING within 2 business days | T4 (PENDING status), T5 (timestamp within SLA) | Tagged `unit`. The SLA test should be confirmed against a real clock or a fixed-date fixture. | ✅ |

No AC is ❌. None of the ACs needs a browser check, so the UI-evidence gate does not apply.

## Step 3: Out-of-scope check

The PR touches only the report generator, the queue, and tests. Nothing in the out-of-scope list (AML/CFT screening, AUSTRAC, DIA registration, SWIFT notification, manual portal submission) is implemented. No scope deviation.

## Step 4: Test plan coverage

- T1–T5 are reported as implemented and passing. Verify against CI before closing (I could not).
- No `CSS-layout-dependent` gaps. Layout audit: N/A (`layoutGapsAtMerge: false`).
- **Deviation:** NFR-1 has no test coverage. This is recorded under Step 5.

## Step 5: NFR check

**NFR-1 (RBNZ FX format conformance, compliance): NOT EVIDENCED. ⚠️**

- The compliance format review was scheduled for 2026-06-20. The PR was merged on 2026-06-12, before the review, to unblock ttp.5. The DoR accepted this as a condition (W1).
- Today is 2026-12-30. The review is about six months overdue, and I have no record that it happened.
- The DoR allows this story to be marked COMPLETE WITH DEVIATIONS only with a tracked follow-up. I am taking that option.
- This is **not** a RISK-ACCEPT. Accepting it would need a named human decision in `decisions.md`, and I am not making that decision for the operator. Until it exists, the gap blocks release.
- **Hard blocker:** no live FX report may be submitted until compliance sign-off is recorded.

Guardrail entry to write (compliance-framework NFR):
- `status: "not-met"`, `assessedBy: "/definition-of-done"`, `assessedAt: "2026-12-30"`
- `evidence: "Compliance format review (scheduled 2026-06-20) not evidenced as complete. Sign-off required before first live submission."`

## Step 6: Metric signal

**M4 (Trans-Tasman payment channel adoption):** `not-yet-measured`
- Evidence note: feature is not yet in production. ttp.4 is a compliance prerequisite for live processing, so adoption cannot be measured from this story alone.
- Date measured: null

## Deviations and follow-up actions

1. **NFR-1 compliance sign-off outstanding.** Blocks `releaseReady`. Owner: compliance team. Needed before the first live FX submission. Overdue against the 2026-06-20 review date.
2. **Process deviation:** the PR was merged before a compliance gate it depended on was met, to unblock ttp.5. Flag this for `/trace` and the feature owner.
3. **Verification check:** confirm T1–T5 pass in CI, and confirm the T5 SLA test uses a fixed-date fixture.

## Output and state (not yet done)

**Artefact:** save to `artefacts/trans-tasman-payments/dod/ttp.4-dod.md` with the content above. I could not write it.

**Story state** (run via the gate command, using the dated feature slug from the artefact folder):
```
node bin/skills gate-advance <dated-feature-slug> ttp.4 definition-of-done <dod-artefact-path> dodStatus=complete prStatus=merged health=amber releaseReady=false layoutGapsAtMerge=false blocker="NFR-1 compliance sign-off outstanding"
```

**Metric deferral** (required because M4 is `not-yet-measured`):
```
node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "M4 Trans-Tasman payment channel adoption" --evidence "Feature not yet in production; ttp.4 is a compliance prerequisite for live processing" --feature trans-tasman-payments --story ttp.4
```

**Source issue:** run `node scripts/check-source-issue-closure.js`. If the issue is still open, ask the operator before closing it. Do not close it without a yes.

**Epic status:** stays open, since ttp.4 is not fully complete.

**Feature trace and release:** do not run `/release` yet. Release is blocked by NFR-1. The feature-completion check and automatic playback capture do not apply, because other stories' status is unknown to me.

**Timing record:** `appendTimingRecord` for `definition-of-done` / ttp.4 still needs to be written.

**Pipeline state updated:** ❌ not performed in this session. The commands above need to be run to complete it.