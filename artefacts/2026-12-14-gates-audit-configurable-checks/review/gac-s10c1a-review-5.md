# Review Report: gac-s10c1a (web thresholds) — Run 5 (narrow verification)

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c1a.md`
**Date:** 2026-12-18
**Outcome:** PASS (0 HIGH, 3 MEDIUM)

## Run 4 findings: status

| Run 4 finding | Status | Evidence |
|---|---|---|
| 4-M1 AC9 depends on a later story | RESOLVED | AC9 keeps only `rules.appliedToVerdict`. (The Audit NFR still says the settings applied are "recorded with the results"; that is gac-s10b2a, later in the order: 5-L1.) |
| 4-M2 how settings reach the validators | RESOLVED | `runAndRecord({ ..., rules })` and `validate(path, gate, repoRoot, undefined, rules.settings)` at both sites; matches gac-s10b1c AC1 and gac-s10a2. Real code: site 1 `gate-check-results.js` 187, site 2 `journey.js` 2807. |
| 4-M3 consolidated definition count | RESOLVED (acknowledged) | Stated as a limit, AC6 and AC7, listed as "not yet accepted" in decisions.md. Real code: `checkDefinitionComplete` counts every `**ACn:**` marker in the file (cli-outer-loop.js 226 to 228). Needs owner confirmation at sign-off. |
| 4-M4 sentence trigger and surface | RESOLVED | Failure-text bullet, AC8 (site 1 notice), AC12 (site 2 page and JSON). How the count is obtained is not said (5-L2). |
| 4-M5 test seams, replay cost | PARTLY | Names the validator and the store, not the reader (5-M1). Sampled replay at site 2 is fine. |
| 4-M6 header-less DoR | RESOLVED (acknowledged), choice questioned | Bullet and AC13; see 5-M2 and the options in the reply. |

## HIGH

None.

## MEDIUM

- **[5-M1]** C — The test setup omits the reader. In `NODE_ENV=test` with no reader wired, gac-s10b1a returns `not-read-test-mode` with the platform values, so the raised file is never read and AC1 to AC4 cannot fail as written. The setup bullet names `setValidate` and the store only. Add: `setReadTenantRulesFile` double returning `tests/fixtures/gac-s10c-tenant-rules-raised.json`, and a journey whose `productId` the (fake) database answers with an owner and repository. State also that `setValidate` is called with the real `cli-outer-loop.validate` (the test server wires a no-op; `server.js` 1885).
- **[5-M2]** C / E — AC13 and the event rule. The bullet logs `org_thresholds_not_applied` "whenever settings are passed and H2 does not run", but settings are always passed (platform values when there is no file), so the event fires for every header-less DoR of every organisation, including those with no rule file; it also names the person's reason (`no story reference header`) and never shows it. AC13 holds three outcomes (H2 does not run, the stage passes, the event). Fix: log only when the effective minimum is above the floor; split AC13; and decide the behaviour (see the options in the reply).
- **[5-M3]** C — The failure sentence needs the platform floor (`the platform minimum is <floor>`), but `resolvedRules` carries only effective settings, not the floor. Say the handler reads the floor from `loadPlatformFloors()` (cached), or add `floors` to the object (then gac-s10b1a AC15 changes).

## LOW

- **[5-L1]** D — Audit NFR refers to recording that lands in gac-s10b2a (later in the order); reword to "the settings handed to the validator are `rules.settings`".
- **[5-L2]** C — AC8 and AC12 say "caused by a raised value" but not how the handler learns the count (parse the `found N` text, or read it from `validation.checks`); say which.
- **[5-L3]** C — Fixtures A and B need an Out of Scope section and a complexity rating to get past the other `definition-complete` checks (story A fails first at `ac-count`; the AC6 pass case needs them).

## Sizing, readiness

13 ACs, two call sites, fixtures and a 570-entry replay: one pass. Ready for /test-plan after 5-M1 to 5-M3; the 5-M2 behaviour is an owner choice.

## Summary

0 HIGH, 3 MEDIUM, 3 LOW. **Outcome:** PASS.
