# Implementation review: gac-s10b1c2 (deliver the rule file refusal to the board and the journey page, and wire the real rule file reader for each tenant)

**Reviewer:** an independent review agent (separate from the builder), 2026-12-19
**Verdict:** PASS (no HIGH or MEDIUM finding; one LOW finding, a test gap where one mutation survived)

## Scope checked

Each of the nine acceptance criteria (ACs) was checked against the diff of build commit eef38cb1d on master 2748b3f15: `src/web-ui/routes/products.js` (the Advance relay), `src/web-ui/routes/journey.js` (`_sendRuleFileRefusal` and its two callers), `src/web-ui/modules/tenant-rules-wiring.js`, `src/web-ui/server.js`, `governance/check-list.json` and `tests/check-gac-s10b1c2-relay-wiring.js` (33 tests, all passing). The story test file was run on its own; the full suite was not run.

## Stage 1 spec compliance

- AC1 and AC2 (relay with no pool; local mode): I1, I2, I3 exercise the relay with and without `DATABASE_URL`.
- AC3 (status kept, `reason` equal to the full message): one row per kind in I4 to I8; I9 checks a refusal with no message is not passed through; I10 checks other branches are unchanged. Mutations a and b were caught.
- AC4 (board script via `vm`): U1 with negative control U2. `kanban-view.js` is not in the diff.
- AC5 (page): I11 to I14 and N2 check a titled page, escaped message, back link, the refusal's status, and JSON for a scripted caller. Mutations d, e, f were caught.
- AC6 (two tenants through the real adapter in a child process): I15 to I19 assert differing effective settings, each tenant's own token and URL, the root listing, and that the real network is never reached. This is behavioural, not a reference-assignment check. Mutations g and h were caught.
- AC7 (source scan): U3 with negative control U4. Mutations i and j were caught.
- AC8 (unwired stubs throw): U5, U6.
- AC9 (check list): I20 to I24, with negative control I22. Mutation k was caught.

Relay narrowness: the pass-through runs only for status 400 or above, a body that parses as JSON, an `error` of `rule-file-unreadable` or `rule-file-malformed`, and a non-empty string `message`. It keeps the status and returns before the existing 422 and `artefact-commit-failed` branches, which are unchanged. The page sender uses the refusal's status, an escaped message, a title, a back link and `X-Content-Type-Options`, and uses `_renderShellWithNav` when a pool and session exist. Both callers await the now-async sender (mutation l, removing the await at the gate confirm, was caught). The stories route passes a null pool, so the plain shell renders there; this is acceptable. The wiring lives in its own module and `server.js` calls it once, under the non-test branch.

## Mutation checks

| Mutation | Result | Caught by |
|---|---|---|
| a. drop the pass-through block | caught | I4 to I8 |
| b. reason set to the error code | caught | I4 to I8 |
| c. widen to any body with a message (remove the error-value test) | SURVIVED | none (33 passed) |
| d. remove escHtml around the message | caught | I13 |
| e. page sent with status 200 | caught | I11, I12, I13, I14 |
| f. drop the back link | caught | I11, I12, I14, N2 |
| g. wire only the file reader, not the listing | caught | I17, I18 |
| h. wire the reader to a stub that ignores the product | caught | I15 to I18 |
| i. move the wiring call outside the non-test branch | caught | U3 |
| j. delete the call in server.js | caught | U3 |
| k. shift a line in journey.js above line 2896 without updating the list | caught | I21 |
| l. remove the await at the gate confirm call | caught | I11, I12, I13, N2 |

## Findings

- LOW-1 (`tests/check-gac-s10b1c2-relay-wiring.js`, I9 and I10): nothing pins that an error value other than the two rule-file values, carrying a string `message`, is not passed through. I9 only covers a missing message. Mutation c, which widens the pass-through to every error body with a message (including `artefact-commit-failed`, which the story says to leave alone), passes all 33 tests. The code is correct today; the test would not catch the regression. Suggested fix: add a case where the captured body is `{ error: 'artefact-commit-failed', message: 'x' }` with status 502 and assert the old mapping (no `reason` from the message).
- No other finding. The stories-route path passing a null pool is by design and was not raised.

## Contract and hygiene

- Files touched match the contract: `products.js`, `journey.js`, `tenant-rules-wiring.js`, `server.js`, `governance/check-list.json` (the 14 journey.js entries moved from line 2879 to 2896), the new test and the plan. `kanban-view.js` is unedited.
- The tests that read committed files strip carriage returns or split on `\r?\n`, so they tolerate CRLF.
- No security-weakness detail appears in committed text; comments describe behaviour only.
- Prose in the plan is not hard-wrapped (short lines are headings, lists and code only).

## Tree state

After the mutation run `git diff HEAD --stat` for `src/`, `tests/` and `governance/` is empty, and `git status --short` shows only this review record as untracked (not committed).

## Resolution of LOW-1

LOW-1 (no test pinned that another error value carrying a string message is not passed through) was fixed after the review: test I9 now also sends a 502 body of artefact-commit-failed with a message and asserts the old advance-failed mapping with the raw body as detail. Mutation (c), widening the pass-through to any body with a message, now fails I9 (32 passed, 1 failed), then was reverted. The relay tests now give 33 passed, 0 failed. No further review round was needed (no HIGH finding).
