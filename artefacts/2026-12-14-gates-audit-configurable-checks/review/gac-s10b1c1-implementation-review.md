# Implementation review: gac-s10b1c1 (refuse the move on, in the gate confirm and the stories route, when an organisation's rule file cannot be read or is malformed)

**Reviewer:** an independent review agent (separate from the builder), 2026-12-19
**Verdict:** PASS WITH FINDINGS (no HIGH or MEDIUM finding; four LOW findings, two closed after the review)

## Scope checked

All 14 acceptance criteria (ACs) and every architecture constraint in the story were checked against `src/web-ui/routes/journey.js` (the helper block before `handlePostGateConfirm`, the single call before `runAndRecord`, and the guard in `handlePostStories`), `governance/check-list.json` and the test file. The read sits outside the `_stageDone` block; only the five checked stages are read; `resolveTenantRules` is called once and `runAndRecord` receives the one object as `rules`; the status table matches the story and nothing returns 403; the ten recovery sentences, the head and the tail sentence in the code are byte-identical to the story (checked by a script that extracted each sentence from the story); the word "refresh" does not appear; each refusal writes one log line without token, path or file text; the stories guard acts only when `definition` is completed; `no-product` and every state that is not unreadable or malformed proceed. The diff touches only the contract files.

## Mutation checks

Twenty single-line breakages of the new code were each run against the story test file; nineteen were killed (read moved inside the `_stageDone` block, stage filter dropped, resolve called twice, rules passed under another name, 502 changed to 403, two status swaps, malformed refusal deleted, stories guard removed, guard reading without definition completed, guard reading the wrong stage, refusal after `runAndRecord`, a changed recovery word, "refresh" added, token logged, tenant-mismatch logged twice, `no-product` refused, unknown class let through, tail sentence shortened). One survived: adding a constant path string to the malformed log event.

## Findings and what was done

- LOW-1: an unknown resolver state (neither unreadable nor malformed) proceeds. The story says only those two refuse, so this is as specified; an unknown class does fail closed to 502 `fetch-failed`. Accepted.
- LOW-2: the resolver call had no try/catch, so a throw would have surfaced as a 500. Fixed: a throw is caught and refused as `lookup-failed` (503), with test T64.
- LOW-3: the surviving mutation (a constant path in the malformed event). Fixed: T21 now pins the event to exactly `event`, `reason` and `stage`.
- LOW-4: the stories guard passes no pool and relies on the resolver's own pool lookup. Accepted; it is the same lookup the gate confirm falls back to.
- The file uses CRLF line endings; the code and tests tolerate that.

## Suites

The story test file 69 passed, 0 failed (68 delivered at review, 1 added after). Unmodified existing suites passed: gac-s4 76, gac-s1 56, gac-s10b1a, gac-s10b1b, gac-s10a1 159, gac-s10a2 96, and the eight tests that drive the confirm with a product id (acdg-s1, acdg-s2, das-s1, jrf-s2, s3.3, dcuf-s1, wsap-s3, wsd-s4), with no edit to any of them. `node scripts/check-gate-list.js`, `scripts/check-journey-fixture-usage.js` and `scripts/check-design-tokens.js --base origin/master` pass.

## Files touched against the contract

Only contract files: `src/web-ui/routes/journey.js`, `governance/check-list.json` (the 14 entries citing the definition of ready validator call moved by the number of lines added above it), `tests/check-gac-s10b1c1-confirm-refusal.js`, and the plan and this record. The five existing tests needed no edit.
