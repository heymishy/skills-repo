# Definition of Done: Refuse the move on, in the gate confirm and the stories route, when an organisation's rule file cannot be read or is malformed (gac-s10b1c1)

**PR:** https://github.com/heymishy/skills-repo/pull/1209 | **Merged:** 2026-12-19 (merge commit 2748b3f151b22acf150dfc24c795302bc7a29b43)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1c1.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1c1-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10b1c1-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md` (every section of that template is present below)
**Date:** 2026-12-19

**Outcome:** COMPLETE WITH DEVIATIONS

**RELEASE RULE (read first): this story must not reach production without gac-s10b1c2.** Until gac-s10b1c2 wires the real rule file reader, the refusals are unreachable in the test-mode app and in production: the reader is not wired, so nothing here is live. Once the reader is wired, this story alone makes every checked confirmation for every product with a connected repository depend on a GitHub read and refuse on an unreadable or malformed file, while the refusal page, the relay message and the two-tenant test do not yet exist. For that reason `releaseReady` is recorded as `false` in the pipeline state although all acceptance criteria (ACs) are covered: the flag is the gate for release, and marking it true would contradict this rule. It is to be set true only together with gac-s10b1c2 (and, per the story's release order, gac-s10c1a follows promptly or ships with it).

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. Every criterion is exercised by tests of the real handler code in `src/web-ui/routes/journey.js`, with test doubles for the resolver, the database pool and the log. Nothing in a running application can reach a refusal, because the real reader is wired in gac-s10b1c2, so no criterion is `live-verified` or `production-observed`. I re-ran `tests/check-gac-s10b1c1-confirm-refusal.js` on merged master: 69 passed, 0 failed. I also re-ran the eight existing tests that drive the confirm with a product id, none edited: acdg-s1 (6 passed), acdg-s2 (8), das-s1 (11), jrf-s2 (6), s3.3 (5), dcuf-s1 (13), wsap-s3 (7), wsd-s4 (8), all 0 failed. Criteria are shortened to what each asserts; the full wording is in the story. T numbers are those printed by the test file.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: `resolveTenantRules` is called exactly once per confirmation of a checked stage and `runAndRecord` receives the one `resolvedRules` object as `rules`. Evidence: tests T1 to T5 in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Run on merged master (69 passed, 0 failed) against the real handler with spies and doubles for the resolver, the pool and the log; the resolver is not wired to a real GitHub reader. | `integration-real-code` | None |
| AC2 | ✅ | Criterion: a stage with no rule checks (for example review) with an unreadable or malformed file is not read and not refused. Evidence: tests T6 to T8 in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Run on merged master (69 passed, 0 failed) against the real handler with spies and doubles for the resolver, the pool and the log; the resolver is not wired to a real GitHub reader. | `integration-real-code` | None |
| AC3 | ✅ | Criterion: the status table: malformed 422 `rule-file-malformed`; `repository-not-visible` and `fetch-failed` 502, `timeout` 504, `not-a-file` 422, `tenant-mismatch` 404, the four platform faults 503, all `rule-file-unreadable`; no row is 403. Evidence: tests T9 to T18, and T64 (a resolver that throws is refused as `lookup-failed`, 503) in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Run on merged master (69 passed, 0 failed) against the real handler with spies and doubles for the resolver, the pool and the log; the resolver is not wired to a real GitHub reader. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: on either refusal `runAndRecord` is not called and no check results are recorded. Evidence: tests T19, T20 in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Run on merged master (69 passed, 0 failed) against the real handler with spies and doubles for the resolver, the pool and the log; the resolver is not wired to a real GitHub reader. | `integration-real-code` | None |
| AC5 | ✅ | Criterion: the event `rule_file_unreadable` or `rule_file_malformed` is one JSON line carrying `reason: 'tenant-mismatch'` for that class, with no token, raw path or file text. Evidence: tests T21 (pins the event to exactly `event`, `reason` and `stage`, added after the review), T22, T23 in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Run on merged master (69 passed, 0 failed) against the real handler with spies and doubles for the resolver, the pool and the log; the resolver is not wired to a real GitHub reader. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: the message states that the stage is already recorded as complete and its artefact committed and that the refusal stops the move on. Evidence: tests T24 to T26 in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Run on merged master (69 passed, 0 failed) against the real handler with spies and doubles for the resolver, the pool and the log; the resolver is not wired to a real GitHub reader. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: the message begins with `Rule file governance/tenant-rules.json` and a malformed file gives the reason. Evidence: tests T27 to T35 in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Run on merged master (69 passed, 0 failed) against the real handler with spies and doubles for the resolver, the pool and the log; the resolver is not wired to a real GitHub reader. | `integration-real-code` | None |
| AC8 | ✅ | Criterion: each of the ten recovery rows (nine classes and malformed) appears word for word in the message. Evidence: tests T36 to T45 (one table row per test) in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Run on merged master (69 passed, 0 failed) against the real handler with spies and doubles for the resolver, the pool and the log; the resolver is not wired to a real GitHub reader. | `integration-real-code` | None |
| AC9 | ✅ | Criterion: neither message contains the word refresh. Evidence: tests T46 in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Run on merged master (69 passed, 0 failed) against the real handler with spies and doubles for the resolver, the pool and the log; the resolver is not wired to a real GitHub reader. | `integration-real-code` | None |
| AC10 | ✅ | Criterion: with `_stageDone` already true (the production sequence) an unreadable file refuses the move on. Evidence: tests T47 in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Run on merged master (69 passed, 0 failed) against the real handler with spies and doubles for the resolver, the pool and the log; the resolver is not wired to a real GitHub reader. | `integration-real-code` | None |
| AC11 | ✅ | Criterion: with `_stageDone` not set an unreadable file refuses the move on. Evidence: tests T48 in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Run on merged master (69 passed, 0 failed) against the real handler with spies and doubles for the resolver, the pool and the log; the resolver is not wired to a real GitHub reader. | `integration-real-code` | None |
| AC12 | ✅ | Criterion: after a refusal at definition, the stories route returns the same refusal and the review stage is not started; it does nothing when definition is not completed. Evidence: tests T49 to T55 in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Run on merged master (69 passed, 0 failed) against the real handler with spies and doubles for the resolver, the pool and the log; the resolver is not wired to a real GitHub reader. | `integration-real-code` | None |
| AC13 | ✅ | Criterion: a journey with no `productId` is `no-product`, not refused, platform values apply, and the stories route proceeds. Evidence: tests T56, T57 in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Run on merged master (69 passed, 0 failed) against the real handler with spies and doubles for the resolver, the pool and the log; the resolver is not wired to a real GitHub reader. | `integration-real-code` | None |
| AC14 | ✅ | Criterion: `node scripts/check-gate-list.js` and the tests that run it pass with `governance/check-list.json` updated (14 entries re-pointed from line 2807 to 2879). Evidence: tests T58 to T62; I re-ran `node scripts/check-gate-list.js` on merged master: OK, 124 entries match the sources in `tests/check-gac-s10b1c1-confirm-refusal.js` pass on merged master. Real script run, no doubles. | `integration-real-code` | None |

**A deviation is any difference between implemented behaviour and the AC.** None found; the one reservation, that no refusal is reachable yet, is a property of the release order the story itself states, not a difference from an AC, and is recorded under Follow-ups and the release rule.

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

None. The merge touched only the contract files: `src/web-ui/routes/journey.js`, `governance/check-list.json` (14 entries citing the definition of ready validator call moved from line 2807 to 2879), the story test file, the implementation plan and the implementation review record. The eight existing tests needed no edit. Not done, as the story's out of scope says: the relay, the board, the journey page for the refusal, the real wiring (gac-s10b1c2), moving the read into `skills.js`, and the `gac-s10-require-product` follow-on.

---

## Test Plan Coverage

**Tests from plan implemented:** 69 / 69 (the plan listed 68; T64 was added after the independent review, which also hardened T21)
**Tests passing in CI:** the independent review's run of the full suite in a disposable clone: 949 files, 1 failed: `check-pcr-s1-test-runner`, a known timing flake that passes alone. Not re-run in full by me after the merge; I re-ran the story's file, the eight confirm-driving tests and `check-gate-list.js` (above), all passing.

| Test group | Implemented | Passing | Notes |
|------------|-------------|---------|-------|
| T1 to T62 (AC1 to AC14) | ✅ | ✅ | Mapped row by row above |
| T63 (hygiene) | ✅ | ✅ | |
| T64 (resolver throws, fail closed to `lookup-failed` 503) | ✅ | ✅ | Added after the review (LOW-2) |

**Gaps (tests not implemented):** None against the plan. Untested by nature: any real GitHub read, any real refusal in a running application, the board relay and the journey page, and the real two-tenant behaviour (all gac-s10b1c2).

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Performance: a cached read adds under 50 milliseconds; an uncached read is bound by the 1500 millisecond deadline | ⚠️ | The cache and deadline are gac-s10b1b and gac-s10a2 (tested there). This story adds one resolver call per confirmation; no timing test of the handler itself, and no real read has happened |
| Security: refusal logs carry no token, path or file text; tenant isolation holds | ✅ | T21 to T23 (log content pinned), the `tenant-mismatch` class refused as 404 (its row in the status table); a throwing resolver fails closed (T64). Tested with doubles only |
| Accessibility: the refusal message is plain text read in order | ✅ | The message is a plain string; the independent review checked the ten sentences byte for byte against the story. No screen is drawn here |
| Audit: each refusal is logged with its class or reason | ✅ | T21 to T23 |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 2 (the diagram matches what actually runs) | ✅ | After gac-s10b1c2 wires the reader and the story reaches production | The refusal point exists in the path production runs, but it cannot fire yet, so the metric has not moved |
| Metric 5 (tenants use the configurability) | ✅ | After gac-s10c1a makes the file change a verdict | Nothing changes a verdict yet |
| Tier 3 metric (no edit takes effect below a platform floor) | ✅ | After gac-s10c1a | Refusing on a malformed file is the fail closed half; the floor itself is later |

---

## Outcome

**COMPLETE WITH DEVIATIONS** (all 14 ACs satisfied, no AC deviation; "with deviations" because the story is not releasable on its own: see the release rule above and Follow-ups).

**Follow-up actions:**
- Do not release this story to production without gac-s10b1c2 (owner: the delivery lead); `releaseReady` stays `false` until then.
- gac-s10b1c2 must wire the real reader and prove, with a test that asserts behaviour rather than that a function was assigned, that two tenants get their own results (injectable adapter rule D37).
- No real GitHub read or real refusal has happened; a smoke check after gac-s10b1c2 ships is needed.
- Two LOW findings accepted: an unknown resolver state proceeds (the story says only unreadable and malformed refuse; an unknown class fails closed to 502), and the stories guard passes no pool and relies on the resolver's own pool lookup.
- The named follow-on `gac-s10-require-product` (a product required for a new journey) is not written; until then a journey with no product gets platform values and is not refused.

---

## DoD Observations

1. The independent review (a separate AI agent, not independent of the model) passed with findings, no HIGH or MEDIUM. Of 20 single-line mutations 19 were caught at review and the survivor (a constant path added to the malformed log event) is now caught by the event-key pin in T21. Candidate for `/improve`: pinning exact log event keys by default would catch this class of survivor earlier.
2. The `releaseReady` flag is defined as "set true when all ACs are covered", which does not distinguish "covered" from "safe to release alone". For a story whose release depends on a sibling, the rule had to be carried in this document and the decisions log. Candidate for `/improve`: a field or note for release dependencies.
3. The 14 re-pointed entries in `governance/check-list.json` will move again whenever lines are added above the definition of ready call in `journey.js`; the gate-list check catches this, as designed.

---

## Operator Verification Prompt

```
Review this Definition of Done artefact for gac-s10b1c1.
Check:
1. Does every AC row have a concrete evidence reference (test name, observable behaviour, or CI run)?
2. Are any ACs marked satisfied with no evidence, or deferred without a recorded trigger?
3. Does the metric signal row name a real measurement event, or just say "TBD"?
4. Are any scope deviations or follow-up actions that should block release not flagged?
5. Is the outcome verdict (COMPLETE / COMPLETE WITH DEVIATIONS / INCOMPLETE) consistent with the AC and deviation rows?
Report findings as HIGH / MEDIUM / LOW.
```
