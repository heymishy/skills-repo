# Review Report: Run a check an organisation has added, alongside the platform checks, labelled as the organisation's — Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey.js, skills.js or journeys.js test file named)
**Outcome:** FAIL

---

## HIGH findings — must resolve before /test-plan

- **[1-H1]** C — Not testable and not ready for a test plan, as the story itself says: "version 1 of the rule file ... has no way to describe a check. Before this story can be built, a version 2 of the format must be designed, approved by the owner and recorded in `decisions.md`". Every AC depends on undefined terms: "an organisation rule file that adds a check" (AC1), "a check of a kind the platform does not support" (AC4; no kinds exist), "a malformed one", "the organisation's check identifier". No AC can be written as Given/When/Then with concrete input until the format exists. Nothing owns that decision: no story, spike or task in the epic produces it ("Out of Scope: Defining the version 2 format (a prior decision, not this story)"), so the dependency cannot be tracked or scheduled and the story would wait indefinitely.
  Fix: create the owner of the decision (a decision story or a spike under `spikes/`, with the owner approval step named, like the one used for version 1), list it as an upstream dependency by identifier, and keep this story out of /test-plan until it is recorded. The same decision must cover gac-s13 (declared CI checks also need a version 2 key; see below) and the write path in gac-s11 AC3 and AC6.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C — Which mode applies to an added check is undefined. `governance/check-modes.json` and the organisation's `modes.<stage>` are per stage, not per check. AC5 says "in warns-only mode ... in blocking mode it is refused" but not whose mode, and whether an organisation may add a check that blocks at a stage the platform warns at (consistent with "warn then block": yes, tighten only) or an added check that can never be satisfied at definition of ready.

- **[1-M2]** C — Reader and version handling. gac-s10a AC6 ignores the whole file when `schemaVersion` is not 1. Introducing version 2 therefore changes gac-s10a's function and its tests, and an older platform reading a version 2 file drops the organisation's thresholds as well as its added checks. The story lists gac-s10c as its only upstream and does not name gac-s10a's function as a touchpoint or say how version 1 and version 2 files coexist.

- **[1-M3]** C — AC3 and the architecture constraint overlap. The constraint says results are saved with "a check identifier carrying the organisation's prefix so it cannot shadow a platform check", which makes a collision with a platform name impossible; AC3 then tests a collision by name. Decide which: reject names that look like platform checks (and say how the comparison is made, case and punctuation) or rely on the prefix, and write one AC.

- **[1-M4]** C — Surfaces. AC1 says "When a stage is confirmed" (web) only. The user story says "see it run with the platform checks" and gac-s10c claims every surface (web, command line, and the unresolved CI path). State whether an added check also runs on the command line and in CI, and what the working copy and base-branch questions (gac-s10c 1-H2) mean for it. The gates view labelling (AC2) must merge dynamic organisation checks with the static platform check list derived from `governance/check-list.json`, which the story does not mention.

- **[1-M5]** C — Safe execution is only asserted. "A check described by data is interpreted by a fixed, reviewed set of check types" with a 1 second budget (NFR). Needs ACs for limits that a plain test can assert: maximum number of added checks, maximum size per check, a pattern type (if any) bounded against catastrophic backtracking, and a check that a malicious file cannot read any path outside the artefact under test.

- **[1-M6]** B — Scope stability: Unstable and complexity 3 are honest, but gac-s11 lists this story as upstream (for AC6 only). A story blocked on an unmade decision holds up gac-s11 unless gac-s11 is split, so that its AC1 to AC5 do not wait. Recommend gac-s11 depend on gac-s18 for AC6 only, and say in the epic that the whole of gac-s11 is not blocked.

- **[1-M7]** A — Dependants outside this story rely on the same missing decision: `stories/gac-s13.md` AC1 ("a tenant rule file listing CI checks") and AC4 (name, workflow file, job name, optional stage) need a version 2 key; gac-s13 lists only gac-s10c and gac-s2 upstream. One version 2 decision should cover both.

---

## LOW findings — note for retrospective

- **[1-L1]** D — Abbreviations: `ADR-012` and `ADR-013` are named but only ADR-013 is expanded; `MC-SEC-01` is expanded.
- **[1-L2]** A — The benefit linkage says adding checks is "half of the configurability the discovery promises"; cite the discovery section so the claim traces.
- **[1-L3]** C — AC6 (isolation) should repeat the tenant isolation test shape used by gac-s10b and say how many repetitions (the Tier 3 exposure metric uses at least 20 for the read-only view).
- **[1-L4]** D — Design: `hasDesignSystemTrack: true` is set but the story names no CSS-layout AC; if none exists say so, so the flag does not trigger a classification question at definition of ready.
- **[1-L5]** C — AC2 and AC5 say "labelled" and "shown": name the label text so it can be asserted.

---

## Summary

1 HIGH, 7 MEDIUM, 5 LOW across 1 story.
**Outcome:** FAIL

### SCORE

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS (maps the old gac-s10 AC6 exactly once; Metric 2 and 5 correct) |
| Scope integrity | 4 | PASS (version 2 definition and editing excluded; consistent with "tenant-added checks are a later story") |
| AC quality | 2 | FAIL: ACs reference an undefined format (1-H1) and an undefined mode (1-M1) |
| Completeness | 3 | PASS at the threshold (all fields present; the dependency has no identifier) |

Category E: ADR-012, ADR-013, MC-SEC-01, product constraints 2 and 5 cited; no violation, but no enforceable limits on what a data-described check may do (1-M5).

### VERDICT

FAIL — the story is a placeholder that is honestly marked "not ready for a test plan"; one HIGH finding stands until a version 2 format decision has an owner, an identifier and an owner approval recorded.
