# Review: ham.12 — Slack notification dispatch

I can't read or write files in this environment, so I haven't saved the artefact, updated `pipeline-state.json`, written the timing record, or logged captures. The content below is ready to save. This is treated as Run 1 because no prior review was supplied.

## FINDINGS

**1-H1 — HIGH — Traceability (broken reference)**
AC2 ("per the schema defined in ham.15") and the Architecture Constraints bullet ("see ham.15 for audit trail schema") both reference ham.15. The authoritative discovery story list states there is no ham.14 or ham.15 in this feature.
*Action:* Remove the ham.15 dependency. Define the notification metadata fields inside ham.12 itself, or reference the discovery MVP item 3 (delivery status in the operations log).

**1-H2 — HIGH — Scope integrity (discovery out-of-scope)**
AC2 requires writing notification metadata to a "payment audit trail." Discovery explicitly places the payment audit trail out of scope (Operations Audit Platform, tracked separately).
*Action:* Reframe AC2 as delivery status tracking in the operations log (discovery MVP item 3), or drop it and raise a scope note.

**1-H3 — HIGH — Traceability (missing metric linkage)**
The story has no Benefit linkage field. The "So that" clause names visibility and avoiding dashboard polling, not a metric from the benefit-metric artefact.
*Action:* Add a Benefit linkage field with a mechanism sentence and name the metric it moves.

**1-H4 — HIGH — AC quality (untestable criterion)**
AC4 ("the notification should be delivered promptly") uses "should" and has no measurable threshold, so it cannot pass or fail. It also duplicates AC1, which sets the 5-second bound.
*Action:* Delete AC4, or rewrite it with a measurable threshold that differs from AC1.

**1-M1 — MEDIUM — Completeness / Scope (missing out-of-scope section)**
The story has no Out of scope section, so there is no in-story exclusion list.
*Action:* Add at least one named exclusion, for example retry (ham.13), routing (ham.16), and the audit trail.

**1-M2 — MEDIUM — Traceability (references not in story body)**
The story body does not reference its parent epic (ham-notif-epic-2) or the discovery artefact. These appear only in the surrounding package header.
*Action:* Add explicit parent epic and discovery references to the story.

**1-L1 — LOW — AC quality (mechanism in criterion)**
AC3 specifies "logged to stderr", which prescribes a mechanism.
*Action:* Optional. Consider "the error is recorded with the paymentRef". Stderr can stay in the Architecture Constraints if it is required.

**1-L2 — LOW — Completeness (unrated fields)**
Complexity and scope stability are not rated.
*Action:* Add both.

**Categories not applied:**
- Category E: `architecture-guardrails.md` was not included. Per the instruction for required documents not supplied, I treated it as existing and passing and raised no E findings. This is unverified.
- Categories F, G, H: N/A. No test files are in scope.

## SCORE

| Criterion | Score | Pass/Fail | Justification |
|---|---|---|---|
| Traceability | 2 | FAIL | Broken ham.15 reference (1-H1), no metric linkage (1-H3), references absent from story body (1-M2) |
| Scope integrity | 2 | FAIL | Audit trail work is out of discovery scope (1-H2), no out-of-scope section (1-M1) |
| AC quality | 2 | FAIL | AC4 is unmeasurable and duplicates AC1 (1-H4); AC3 mechanism (1-L1) |
| Completeness | 3 | PASS | Persona named and user story well-formed. Gaps are MEDIUM/LOW, addressable without rework of the core story |

**Overall:** 3 criteria below threshold.

## VERDICT

**FAIL.** Three criteria score below 3, and four HIGH findings block progression to /test-plan.

---

> **Review FAILED ❌ — Run 1**
>
> 4 HIGH finding(s) must be resolved before /test-plan.
>
> Oldest open finding: **1-H1**: AC2 and the Architecture Constraints reference ham.15, which is not in the discovery story list.
>
> Recommended next step: resolve 1-H1 through 1-H4, then re-run /review. I did not ask for confirmation because this run is non-interactive.

---

## Pipeline state to apply (not written)

Apply to ham.12 in `.github/pipeline-state.json` and `workspace/state.json`:
- `stage: "review"`, `updatedAt: <now>`
- `reviewStatus: "has-findings"`
- `highFindings: 4`
- `health: "red"`

Category E guardrail updates were not applied because the guardrails file was not supplied.