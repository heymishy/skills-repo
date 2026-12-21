# Review Report: Make runAndRecord refuse to run when a checked stage is given no rules — Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s21.md`
**Date:** 2026-12-21
**Categories run:** A (Traceability), B (Scope), C (Acceptance criterion quality), D (Completeness), E (Architecture and constraint fit), F (Test hygiene). G and H are not applicable.
**Outcome:** PASS (no HIGH findings; five MEDIUM findings to fix or acknowledge)

Terms used below: AC means acceptance criterion; GWT means Given/When/Then; ADR means architecture decision record. The check was made against the real code in the `gates-disc` worktree (`src/web-ui/modules/gate-check-results.js`, `routes/journey.js`, `modules/tenant-rules.js`, `routes/products.js`, `server.js`, and the merged tests), not the story's own claims.

## What was verified and holds

- The story's central claim holds: `resolveTenantRules` (`tenant-rules.js` `run`) returns an object from `build()` in every non-refusal branch and an object from `refuse()` in every refusal branch; the only non-object path is a stubbed resolver. `_readRulesForJourney` turns a throwing resolver into `{ state: 'unreadable', class: 'lookup-failed' }` and refuses before `runAndRecord`. So for a stage that is an own key of `STAGE_GATES`, the handler (`handlePostGateConfirm`, journey.js line 2885) always passes an object.
- The only production call of `runAndRecord` is journey.js line 2885. The board relay (`products.js` line 3936) and the server route (`server.js` line 4187) both go through that one handler, so there is no other path. The relay passes no pool, which only changes which resolver branch runs, still an object.
- The only direct test call without `rules` is the H1 test of `tests/check-gac-s4-web-check-results.js` (line 515). The other direct calls in tests (`check-gac-s10b2a` line 636, `check-gac-s10c1a` lines 415 and 430) pass `rules`.
- `governance/check-list.json` has zero entries citing `gate-check-results.js` (it cites `routes/journey.js` only, and that file is not edited), so no cited line moves.
- The router catch in `server.js` (line 5409) does answer 500 `Internal Server Error` plain text, as the story says. Nothing is written to `res` before `runAndRecord` on the success path: `holdRedirectForNotice` (which wraps `writeHead`) runs after it, so AC15's "no status line written" is true.
- The stage-completing steps run before `runAndRecord` (artefact commit and `completeStage`), so a throw would indeed leave the stage complete with nothing saved, as the story says.

## HIGH findings — must resolve before /test-plan

None. Every AC is GWT, there are 19 (more than 3), and every file and test reference resolves.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C (AC quality) — AC10, AC11, AC12, AC13 and AC14 assert results "the same as before" / "same 303 redirect as before" / "the refusal has the same status as before". A new test file cannot compare with a past run; "as before" is not assertable and a builder will invent the expected values. The real values are knowable: the confirm handler answers 303 with a `Location` header (and no `X-Gate-Check-Notice` header when nothing failed or the request is not a browser); an unreadable file answers the status in the wording table's row for the class (`_RULE_FILE_UNREADABLE`, for example 503 for `lookup-failed`), a malformed file answers 422 with `error: 'rule-file-malformed'`, a tenant mismatch answers its own table status; the relay answers its JSON body.
  Risk if proceeding: the guard ACs become weak (any status accepted) or each test is written to whatever the code does today, which is a circular guard.
  Fix: in AC10 to AC14 replace "the same as before" with the concrete expected value, for example: AC10 "the response status is 303 and the `Location` header is the next stage's address"; AC12 "the response status is 503 for the unreadable file, 422 for the malformed file and the status the tenant-mismatch row of the wording table gives for the other organisation's product, and the body's `error` is `rule-file-unreadable` or `rule-file-malformed`"; AC13 "the relay answers `advanced: true` with the body it answers today for this stage (name the field values)"; AC14 "the response status is 303 with the `Location` header the review stage redirects to". State the numbers in the test plan if not here.
  To acknowledge: run /decisions, category RISK-ACCEPT

- **[1-M2]** E (Architecture constraint fit) — the Architecture Constraints say "Every other stage name is unchecked. `runAndRecord` already returns `{ ran: false }` for an unchecked stage". That is false for inherited object property names: the first statement is `STAGE_GATES[args.stage]` (a plain lookup, no own-property test), and `STAGE_GATES['constructor']`, `['__proto__']` and `['toString']` are all truthy (confirmed by running the module). So a call with stage `constructor` is today treated as a checked stage, and after this story, with no `rules`, it would reject instead of returning `{ ran: false }`. `_readRulesForJourney` uses `hasOwnProperty`, so the two disagree on exactly those names. It is unreachable in production (skill names are allow-listed by `_checkSkillName` in `routes/skills.js`), but AC8 ("a name that is in no list") cannot be built honestly if the builder picks such a name, and the constraint text is untrue.
  Risk if proceeding: a builder picking `constructor` as the "name in no list" gets a failing AC8, or the constraint is silently wrong in the record.
  Fix: either (a) add to Architecture Constraints "The unchecked-stage test is changed from `STAGE_GATES[args.stage]` to an own-property test (`Object.prototype.hasOwnProperty.call(STAGE_GATES, args.stage)`), matching `_readRulesForJourney`; this is the first statement and stays first", and extend AC8's rows with `constructor`, `toString` and `__proto__` (each resolves `{ ran: false }`, no validator call, nothing saved); or (b) add "Inherited property names such as `constructor` are treated as checked stages today and are out of scope; AC8 uses ordinary unknown names only".
  To acknowledge: run /decisions, category RISK-ACCEPT

- **[1-M3]** D (Completeness) and E (constraint contradiction) — the story accepts any object, "even `{}`" (owner item E2), and the Out of Scope says so, but no AC pins that behaviour, and it sits uneasily with the story's own headline and AC19. For `{}`, `ruleColumns` gives `rule_file_state: null` (state is not a string) and `rule_file_hash: 'none'`, `applied_settings` a JSON string. That row carries a null `rule_file_state`, which the Benefit Linkage says should never look like "before rule files existed", and AC19 asserts "no stored row has a null `rule_file_state`". AC19 only holds because its "with rules" calls pass well-formed objects; nothing says so. The NFR text ("state, hash and settings are all null") is literally true for `{}` but the headline is not.
  Risk if proceeding: an object without a `state` string is silently recorded as a pre-rule-file row, the exact thing the story exists to stop, with no test either way.
  Fix: add AC20 "Given a checked stage and `rules` set to `{}`, When `runAndRecord` is called, Then it resolves with `recorded: true` and the stored rows have `rule_file_state` null, `rule_file_hash` `none` and a non-null `applied_settings` (owner item E2: any object is accepted; the shape is the resolver's responsibility)". Reword AC19 to "called both with no `rules` and with a resolver-shaped `rules` object (a `state` string present)". Or, if the owner prefers the stricter rule, require a string `state` (the alternative E2 already names).
  To acknowledge: run /decisions, category RISK-ACCEPT

- **[1-M4]** C (AC quality) — AC5 and AC6 cannot be built from the text alone, and AC6's observable is undefined. (a) An unwired store cannot be recreated on the loaded module: `_unwired` is not exported and `setStore` cannot restore it; the merged tests drop the module from the require cache and load a fresh copy (`dropResults()` in `check-gac-s4-web-check-results.js`). The story is silent. (b) AC6 asserts "the save-failure log line is not written" without naming it. The line is `console.error('[gac-s4] saving check results failed (' ... ')', message)` at gate-check-results.js line 295. (c) `NODE_ENV` must be set and restored in a `finally`, as the merged tests do.
  Risk if proceeding: AC6 is satisfied by a test that watches the wrong channel (for example `console.log`), so it cannot fail when it should.
  Fix: reword AC6 ending to "...the same error (its message does not contain `Adapter not wired`) and `console.error` is never called with text containing `saving check results failed`", and add to the test-file constraint: "AC5 and AC6 load a fresh copy of the module (delete it from the require cache, as `check-gac-s4-web-check-results.js` does) so the store is unwired, set and restore `NODE_ENV` in a `finally`, and capture `console.error`".
  To acknowledge: run /decisions, category RISK-ACCEPT

- **[1-M5]** D (Completeness: missing proof) — the evidence that "no real path is hurt" rests on recording runs of six test files (about 1,400 calls), and AC18 re-runs only five files plus `scripts/check-gate-list.js`. But 67 test files drive the confirm handler or the gate-confirm route (for example `check-cdg4-gate-confirm-validation.js`, `check-ougl5-gate-confirm-feature-stages.js`, `check-lsbm-s1-live-substep-injection.js`, `check-lpw-s3-advance-status.js`), and each reaches `runAndRecord` with the real resolver's object. By reading the code those pass, but the story claims proof, and any of them stubbing something unusual would only be found in continuous integration.
  Risk if proceeding: a regression in one of the other 60 files is first seen after the change is pushed.
  Fix: add to AC18 "...and the full test suite (`npm test`) passes, or, if that is too slow locally, every test file whose name or source contains `gate-confirm` or `handlePostGateConfirm` (67 files at the time of review, found by `grep -rl`) passes", and drop "no real state can start failing" from the proof by recording wrapper alone.
  To acknowledge: run /decisions, category RISK-ACCEPT

---

## LOW findings — note for retrospective

- **[1-L1]** A (Traceability) — the Architecture Constraints paragraph "What a throw would do" ends "AC14 pins the chosen behaviour". It is AC15 that pins it; AC14 is the unchecked-stage guard. Fix: change "AC14" to "AC15".
- **[1-L2]** C (AC quality) — AC2 lists `undefined`, `null`, a string, a number and an empty array, but the constraint also names a boolean and the test is stronger with a non-empty array and a function. Add `true` and `[1]` rows (a function is also "not a non-null, non-array object" if it is typeof object only; decide whether a function counts, since `typeof fn === 'function'` is not `'object'`, so it is refused by the stated rule).
- **[1-L3]** C (AC quality) — AC1 says "an `Error`" but the constraint requires a plain `Error` with no extra properties. AC7 covers "no enumerable properties" but nothing asserts the type. Fix: AC1 "...rejects with a plain `Error` (its prototype is `Error.prototype`) whose message is exactly...".
- **[1-L4]** C (AC quality) — regression guards are labelled for AC9 to AC14 and AC16 but not for AC17 and AC18, which also pass today (an extra argument is ignored; unchanged files pass) and only fail if the edit is left out or the check is wrong. Label them "(Regression guard: passes today; AC17 fails after the change if the argument is not added.)". AC1 to AC7, AC15 and AC19 correctly fail today (AC19 because the no-rules call saves null columns today).
- **[1-L5]** C (AC quality) — AC15: it is achievable (a stubbed resolver answering `undefined` gives `{ rules: undefined, refusal: null }`, `runAndRecord` rejects, the handler promise rejects, and no `writeHead` has happened), but the test must replace `tenantRules.resolveTenantRules` on the module object (as `check-gac-s10b1c1` does at line 296) and restore it in a `finally`, call the handler directly (not through `createApp`), and assert the response double's status is unset and the results table is empty. Add one clause naming the technique.
- **[1-L6]** D (Completeness) — the Touchpoints "read and run unchanged" list omits `tests/fixtures/gac-s10a-generate-old-verdicts.js` and `src/web-ui/routes/gates.js`, which also load the module (neither calls `runAndRecord`, so nothing changes). Note them as "load the module, no call".
- **[1-L7]** C (AC quality) — AC9 to AC11 are single ACs with several rows (five, five, four); fine as table-driven tests, but name in the test plan that each row is its own test so a failure names its row.

## Category F — test hygiene (what the script requires)

The new test file requires `src/web-ui/routes/journey.js`, so `scripts/check-journey-fixture-usage.js` applies to it. That script (a thin wrapper over `scripts/lib/make-fixture-usage-check.js`) flags a file that matches `require('...routes/journey')` and does not also match `require('...helpers/journey-fixture')`, or that defines its own local `mockReq`. The story already says the file builds requests with `journeyFixture` from `tests/helpers/journey-fixture.js`, which satisfies it; the file must not define a local `mockReq`. As the merged s10b2a test does (line 694), the new file may carry its own test that runs `node scripts/check-journey-fixture-usage.js tests/check-gac-s21-run-and-record-requires-rules.js` and expects a clean result. The companion script `check-journeys-fixture-usage.js` applies only to files requiring the journeys route and does not apply here. No finding.

## Summary

0 HIGH, 5 MEDIUM, 7 LOW across 1 story.
**Outcome:** PASS (no HIGH findings remain; resolve or acknowledge the MEDIUM findings before test plan)

## SCORE

- A Traceability: 4 of 5 (one wrong AC cross-reference, 1-L1)
- B Scope: 5 of 5 (tight; exclusions are explicit and match the real code)
- C AC quality: 3 of 5 ("as before" is unassertable, 1-M1; AC6 observable, 1-M4)
- D Completeness: 3 of 5 (no AC for `{}`, 1-M3; proof limited to six files, 1-M5)
- E Architecture and constraint fit: 3 of 5 (inherited stage names, 1-M2; `{}` against the headline, 1-M3)
- F Test hygiene: 5 of 5

## VERDICT

PASS with five MEDIUM findings. The decision and its safety argument are sound against the real code (every real path passes an object; the router catch behaves as described; no cited governance line moves). The weaknesses are in assertability and one false constraint statement, not in the design. Fix 1-M1 to 1-M4 in the story text (all are wording or one added AC), and either add the wider run in 1-M5 or acknowledge it.

---

## Resolution of run 1 (added by the orchestrator, 2026-12-21)

All five MEDIUM findings and the seven LOW findings were applied to `stories/gac-s21.md` (see its "Review findings answered" section): 1-M1 by naming the status, header and body values in AC10 to AC14; 1-M2 by declaring inherited property names out of scope in the checked stages bullet (no code change); 1-M3 by adding AC20 and rewording AC19; 1-M4 by rewriting AC5 and AC6; 1-M5 by widening AC18; 1-L1 to 1-L7 as listed there. No HIGH finding was open, so no second full run was needed; the test plan re-checks every changed criterion against the code. Review status after resolution: passed, 0 HIGH.
