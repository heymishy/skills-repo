# Implementation review: gac-s21 (runAndRecord refuses to run when a checked stage is given no rules)

**Reviewer:** an independent agent (separate from the builder), at commit bb89940b7. **Verdict:** PASS. No high or medium findings; three low findings, one of them (a function passed as rules was not pinned) fixed by one added test, T49.

## Spec and quality

The change in `src/web-ui/modules/gate-check-results.js` is one constant (the fixed message) and one check, the second statement of `runAndRecord`: after the unchecked-stage return and before the test-mode skip, the validator call, the mode read and any save. It rejects with a plain `Error` carrying only the fixed text (nothing from the call interpolated), for any value of `rules` that is not a non-null, non-array object; any object, including `{}`, is accepted. The comment above the function is updated. Scope matches the definition of ready contract: `buildRows`, `ruleColumns`, `routes/journey.js`, `routes/products.js` and every other merged file are untouched, and the only edit to an existing test is the one `rules:` property on the direct call in the `H1` test of `tests/check-gac-s4-web-check-results.js` (assertions unchanged). Every acceptance criterion has named tests (AC1 and AC2: T1 to T12 and T49; AC3 and AC4: T13, T14; AC5 and AC6: T15, T16; AC7: T17; AC8: T18 to T21; AC9: T22 to T26; AC10 to AC15: T27 to T42; AC16: T43; AC17 and AC18: T44 to T46; AC19 and AC20: T47, T48).

## Findings and answers

1. LOW: a function passed as `rules` is rejected by the implementation (it requires `typeof` object) but no test pinned it. Fixed: T49 (rules set to a function rejects with the same error); mutation 26 re-run against it and now killed.
2. LOW: the new comment lines in `runAndRecord` are long single lines, consistent with the file's style. No change.
3. LOW: three hygiene tests spawn child Node processes (about 5 seconds together). Bounded and accepted by the test plan.

## Mutation checks (29 by the reviewer, one more re-run by the builder)

28 killed, 1 survived before the fix, 0 after. Killed: no check at all; check after the test-mode skip (T15); after the validator call (T13, T15); only for undefined; falsy test without a type test; arrays accepted; typeof only so null passes (T7); the check before the unchecked-stage return (T18 to T21, T40); message wording changed, stage or tenant interpolated, final period dropped; error type changed to TypeError; check after the save; empty object refused (T48); state required to be a string (T48); check moved into the save catch; `buildRows` made to throw without rules (T43); the null-hash and state fallbacks changed in `ruleColumns`; each of definition of ready, benefit metric and test plan left unchecked in turn; an enumerable property on the error (T17); returning `{ ran: false }` instead of throwing; a save-failure log line before the throw (T16); check only outside test mode; check only when the store is wired.

| Mutation | Before fix | After fix |
|---|---|---|
| Function values accepted as rules (M26) | survived | killed (T49) |

The reviewer restored the tree after every run and left it clean.
