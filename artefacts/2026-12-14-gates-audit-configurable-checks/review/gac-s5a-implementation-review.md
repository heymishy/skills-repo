# Independent implementation review: gac-s5a (status page of one piece of work)

Verdict: PASS WITH FINDINGS. No HIGH or MEDIUM findings. Reviewed at commit e27fc9910 on feature/gac-s5a, plus the review's own added tests R1 to R8 in tests/check-gac-s5a-work-status.js (now 50 of 50, from 42 of 42).

## Spec and quality

Scope matches the Definition of Ready contract: a new pure module `src/web-ui/modules/work-status.js`, `handleGetWorkStatus` in `routes/gates.js`, one route line plus import in `server.js` behind `authGuard`, one capability matrix entry. gac-s5b, gac-s17a and gac-s17b are not started. `handleGetGates` is untouched.

All 11 acceptance criteria have a real assertion: AC1 T1 to T5, AC2 T6 to T12, AC3 T13 and T14, AC4 T15 to T17, AC5 T18 and T19, AC6 T20 to T23, AC7 T24 to T30, AC8 T31 and T32, AC9 T33 and T34, AC10 T35 and T36, AC11 the browser spec E1 to E6. T12 is a differentiating wiring test (two tenants read back their own rows).

- Tenant isolation holds. The page is served only when the session has a tenant, the journey has a tenant and they are equal. Another organisation's journey, an ownerless journey, an unknown id, a malformed id and a session with no tenant all get the same plain 404. No result is read before the check (T27). The read uses the journey's own tenant, never one from the address (T29).
- ADR-002 holds. A stage is passed only from recorded rows. No rows reads "Passed, checks not recorded". Failed checks never read Passed. The nine fixed phrases match the story table.
- Everything shown goes through `escHtml`. Limits of 200, 200, 100 and 80 hold.
- The id is validated (`/^[A-Za-z0-9_-]+$/`, at most 100 characters) before the lookup. The store is a Map, so this is defence in depth.
- Log line on a failed read carries only fixed text plus a strictly patterned error code. One `gates_work_status_opened` event for a 200 only.
- `scripts/check-design-tokens.js` passes for `work-status.js` and `routes/gates.js`.

## Findings

| Id | Severity | Finding | Disposition |
|----|----------|---------|-------------|
| L1 | LOW | Test plan line T28 expects an owner whose session names another tenant to be admitted. The build returns 404. The build is right: AC1, AC7, the security NFR and C8 all limit the page to the journey's own organisation. | Accepted. Correct the test plan at its next edit. |
| L2 | LOW | A complete Review stage reads "Results could not be read" when the read fails, which reads oddly for a stage with no code check. Supported by the story vocabulary row and AC8. | Accepted, owner choice. Pinned by R2. |
| L3 | LOW | Nine mutations survived the builder's tests (see table). | Fixed by added tests R1 to R8. |
| L4 | LOW (note) | `/gates/work/` with an empty id gets the same plain 404. | Covered by R1. |
| L5 | LOW | Moving the responsive breakpoint from 769 to 900 pixels survives the browser spec, because E4 at 769 only checks that the page does not scroll sideways, not which layout applies. The 768 and 769 behaviour (details under the name versus on the line) is therefore not pinned. | Open. Suggest an assertion in E3 and E4 on the computed `display` of `.ws-meta`. Layout is covered by the manual 768 pixel review (C7). |

## Mutation table

53 one-at-a-time mutations on `work-status.js`, `handleGetWorkStatus` and the `server.js` route, each restored with `git checkout --` afterwards. Two further browser-spec mutations were run once the disk was freed.

Killed by the builder's tests (42 of 53):

| Mutation | Killer |
|----------|--------|
| M1 tenant check dropped | T24 |
| M2 tenant check inverted | T5 |
| M5 tenant from the query string | T29 |
| M6 403 instead of 404 | T24 |
| M9 no authGuard | T30 |
| M12 to M14 event | T35 |
| M15, M20 no-row stage inferred or relabelled | T18 |
| M16 to M19 failed or blocked shown as passed | T13 to T17 |
| M21, M22 Review stage | T20, T21 |
| M23 read failure | T31 |
| M25, M26 Current logic | T4, T2 |
| M27 picture reduced | T1 |
| M30, M32 rule file wording | T8, T9 |
| M35 to M38 unescaped output | T33 |
| M39 to M42 limits | T34 |
| M43 older run wins | T11 |
| M45, M46, M47, M48 | T10, T7, T6, T10 |
| M49 | T40 |
| M50, M51 | T31, T32 |

Survived the builder's tests, now killed by the added tests:

| Mutation | Killer |
|----------|--------|
| M7, M8 id validation removed | R1 |
| M24 Review order against read failure | R2 |
| M31 hash cut at 13 | R3, R4 |
| M33 rule file state not shown | R3, R4 |
| M34 hash "none" shown | R4 |
| M44 a tie keeps the earlier row | R5 |
| M52 completeness wording | R7 |
| M53 checks not sorted by time | R6 |

R8 pins the event's tenant_id and company properties and the distinct id fallback.

Equivalent mutants: M3 (session tenant no longer required) and M4 (journey tenant no longer required). A missing tenant on either side can never equal a present one.

Browser-spec mutations (run with NODE_ENV=test, real Chromium):

| Mutation | Result |
|----------|--------|
| BA `overflow-wrap:anywhere` removed | Killed: E1 to E5 fail (E6 passes) |
| BB breakpoint moved from 769 to 900 pixels | SURVIVED: 6 of 6 pass (finding L5) |

After each, only `work-status.js` was restored with `git checkout --`, and `tests/check-gac-s5a-work-status.js` was re-run: 50 of 50.

## Timings (alone, including Node start-up)

- `tests/check-gac-s5a-work-status.js`: 42 of 42 as built, 1.1 s; 50 of 50 with R1 to R8.
- Browser spec in Chromium: 6 of 6, 24.7 s in the runner on a cold start, about 12 s warm.
- `check-gac-s2-gates-view.js` 50 of 50, 3 s. `check-gac-s3-gate-panel.js` 36 of 36, 1 s. `check-gac-s4-web-check-results.js` 76 of 76, 4 s.
- `check-lpw-s2-capability-matrix.js` 8 of 8, `check-gac-s1-check-list.js` 56 of 56, `scripts/check-gate-list.js` (124 entries): all pass.

## What could not be run

- Linux and CI runs, and any run against staging.
- The 2 second time for 500 rows is asserted only in process (T37).
- Manual 768 pixel visual review (C7) is the owner's step.

## Notes on the review

The disk filled during the first pass, so the record was written after space was freed. A scratchpad collision let the gac-s8a reviewer run a few of these mutation scripts against this worktree; each was restored, and `git status` before commit showed only the test file changed. No state commands were run against `pipeline-state.json`.
