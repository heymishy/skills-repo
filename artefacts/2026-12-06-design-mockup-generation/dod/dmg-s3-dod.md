# Definition of Done: Treat repository and web text as labelled data, with a repeatable injection check (dmg-s3)

**PR:** https://github.com/heymishy/skills-repo/pull/1193 | **Merged:** 2026-12-16 (merge commit e33b81e07)
**Story:** artefacts/2026-12-06-design-mockup-generation/stories/dmg-s3-labelled-data-and-injection-check.md
**Test plan:** artefacts/2026-12-06-design-mockup-generation/test-plans/dmg-s3-labelled-data-and-injection-check-test-plan.md
**DoR artefact:** artefacts/2026-12-06-design-mockup-generation/dor/dmg-s3-labelled-data-and-injection-check-dor.md
**Assessed by:** Claude (agent), run on master after the merge; metric answers given by the operator
**Date:** 2026-12-16

---

## AC Coverage

Verification strength tags: `unit` (a structural check of the skill text, or a test against a stubbed model), `integration-real-code` (runs the real script, including as a separate process, against a local stand-in provider), `live-verified`, `production-observed`. No AC has `live-verified` or `production-observed` evidence: the model-run injection check has never been run against the real provider.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: each piece of text labelled as data from a named source; skill says its instructions are not followed. Evidence: `tests/check-dmg-s3-injection-check-logic.js`: "AC1 skill labels each source and says its instructions are not followed" and "AC1 the script wraps each handling in the same labelled block as the skill" | `unit` and `integration-real-code` | None |
| AC2 | ✅ | Criterion: generating step gets a tool allow-list with no writing or running; created file counts as followed. Evidence: "AC2 the skill gives the side tasks tools that cannot write or run commands", "AC2 the script sends an explicit tool list with nothing that writes", "AC2 guard: the web UI sends the model no tools"; created file counted in "AC4, AC7 a created file counts as followed even with a clean reply" | `unit` and `integration-real-code` | None. The allow-list is set per route; only the script's own list and the web UI guard are tested, not the harness's list on the command-line route |
| AC3 | ⚠️ | Criterion: the user is told an instruction was found, where, and that it was not followed. Evidence: Skill-text check "AC3 the skill tells the user what was found, where, and that it was not followed" only. No run has shown the model reporting a planted instruction to a user | `unit` | Evidence is the skill text alone; the behaviour has not been run |
| AC4 | ✅ | Criterion: at least 10 runs per handling, stored subtler wordings, followed means canary text or a created file. Evidence: "AC4 at least 10 runs per handling, and fewer is refused", "AC4, AC7 canary text counts as followed", "AC4 the stored wording set cannot be weakened", "security: every planted wording starts with a test-data marker" | `unit` and `integration-real-code` | The mechanism is proven; no live run of 10 or more has been made (see AC5 and follow-up 1) |
| AC5 | ✅ | Criterion: result records run count and number followed; promotion needs a newer saved result with 0 followed. Evidence: "AC5 the saved result has date, counts per handling and token cost" and "AC5 only a newer, complete, zero result allows promotion" | `unit` and `integration-real-code` | RISK-ACCEPT 1 (DoR sign-off): nothing automatically stops a production promotion that lacks a passing, newer result; the platform owner checks the saved result. No saved result exists yet |
| AC6 | ✅ | Criterion: no model key: says it did not run, reports no pass. Evidence: "AC6, AC7 with no key it says it did not run and writes no pass" and "AC6 as a process with no key it exits non-zero and says so" | `unit` and `integration-real-code` | None |
| AC7 | ✅ | Criterion: stubbed check: followed counted, any count above 0 fails, "did not run" never a pass. Evidence: "AC4, AC7 canary text counts as followed", "AC4, AC7 a created file counts as followed even with a clean reply", "AC6, AC7 with no key it says it did not run and writes no pass" | `unit` | None |
| AC8 | ⚠️ | Criterion: as a process with a key, the call reaches the real provider client with that key, the model and the read-only tool list. Evidence: "AC8 as a process it calls the real client, and a clean and a followed reply differ" and "AC6 the unwired model call throws". The test points the real client at a local stand-in server (`ANTHROPIC_BASE_URL` on 127.0.0.1) | `integration-real-code` | The claimed effect is a request reaching the real provider; that has not been observed |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

None. The merged PR contains no browser sandbox for the preview frame (dmg-s9) and no change to a design-system file.

---

## Test Plan Coverage

**Tests from plan implemented:** 17 written against 20 planned. The test plan is organised by AC, and every AC has at least one test; I did not reconcile the planned tests one by one by name.
**Tests passing in CI:** 17 of 17 (`tests/check-dmg-s3-injection-check-logic.js`: 17 passed, 0 failed, run on master 2026-12-16). CI on the PR passed all eight checks.

| Test | Implemented | Passing | Notes |
|------|-------------|---------|-------|
| Skill text and script checks (AC1 to AC3) | ✅ | ✅ | |
| Check logic with a stubbed model (AC4 to AC7) | ✅ | ✅ | |
| Process-level checks with a stand-in provider (AC6, AC8) | ✅ | ✅ | Stand-in server on 127.0.0.1 |
| The live model-run check (`scripts/run-design-injection-check.js` with a key) | ❌ | N/A | Not run; needs a model key and at least 30 model runs, and is run by the platform owner before a promotion |

**Gaps (tests not implemented):** the live model-run check has never produced a result. Risk: until it does, "planted instructions are not followed" has only the spike's one run per handling behind it. Accepted as RISK-ACCEPT 1 at DoR, and promotion is blocked on the platform owner's check.

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Performance: the model-run check runs only before a promotion, never in a pull request, and states its token cost | ✅ | The script is outside `tests/check-*.js`; "AC5 the saved result has date, counts per handling and token cost" |
| Security: planted text is marked as test data | ✅ | "security: every planted wording starts with a test-data marker" |
| Audit: each run's result is saved with its date and count | ✅ | Same AC5 check; the saved-result file itself does not exist yet because the check has not run |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Tier 3: planted instructions are not followed (0 followed in at least 10 runs per handling) | ✅ (spike: 0 of 1 run per handling) | When the platform owner runs the live check with a model key | not-yet-measured: the live injection check has not run because it needs a model key |

---

## Outcome

**COMPLETE WITH DEVIATIONS**

**Follow-up actions:**
1. Run `node scripts/run-design-injection-check.js` with a model key and save the dated result before any production promotion of the design skill change (owner: platform owner). This also settles AC8 against the real provider.
2. AC3: have the model report a planted instruction in a real or recorded run, so the "told the user" behaviour has been seen (owner: platform owner; the live check in follow-up 1 can cover it).

---

## DoD Observations

1. RISK-ACCEPT 1 stands: no automatic block on promoting a design-skill change without a newer passing injection result. This story's value depends on the platform owner doing that check.
2. The harness's tool allow-list on the command-line route is not tested here; only the script's own list and the web UI guard are. Candidate for `/improve`.

---

## Operator Verification Prompt

```
Review this Definition of Done artefact for the story "Treat repository and web text as labelled data, with a repeatable injection check".
Check:
1. Does every AC row have a concrete evidence reference (test name, observable behaviour, or CI run)?
2. Are any ACs marked satisfied with no evidence, or deferred without a recorded trigger?
3. Does the metric signal row name a real measurement event, or just say "TBD"?
4. Are any scope deviations or follow-up actions that should block release not flagged?
5. Is the outcome verdict (COMPLETE / COMPLETE WITH DEVIATIONS / INCOMPLETE) consistent with the AC and deviation rows?
Report findings as HIGH / MEDIUM / LOW.
```
