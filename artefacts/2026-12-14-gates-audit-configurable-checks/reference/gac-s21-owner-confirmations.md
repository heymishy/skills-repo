# What the owner must confirm for gac-s21 (runAndRecord refuses a checked stage with no rules)

**Date:** 2026-12-21
**For:** Hamish King, engineering lead
**Story covered:** gac-s21
**Sources:** `stories/gac-s21.md`, item A2 of `reference/gac-s10-group2-owner-confirmations.md` (approved 2026-12-19: `runAndRecord` throws when called without `rules` for a checked stage), and a search of every caller and test on 2026-12-21.

You already approved the decision itself. This file holds only what the decision leaves open. Nothing here blocks the test plan; each item is answered at definition of ready (DoR) sign-off and the story carries the recommended answer in the meantime. You can answer in one reply, for example "accept all recommendations".

How to read the abbreviations: AC is acceptance criterion; HTTP is hypertext transfer protocol.

What the search found, in one paragraph: the only production caller is the journey gate confirm handler, and it always passes an object (the resolver returns an object in every state, and the handler turns a resolver that throws into a refusal before `runAndRecord`). Running the six merged test files that touch `runAndRecord` with a recording wrapper showed about 1,400 calls for checked stages, all with an object, except one direct call in the `H1` test of `tests/check-gac-s4-web-check-results.js`, which the story edits (one argument added). So no real state can start failing.

---

**E1. How a throw surfaces if it ever happens.** The handler has no catch around `runAndRecord`; a throw would reach the server's router catch, which answers HTTP 500 plain text with no message shown and reports the error. The stage is already recorded complete by then and nothing is saved. Because no real path reaches it, recommendation: leave the handler alone (AC15 pins this: the handler promise rejects, nothing saved, no status written). Alternative: the handler treats a resolver answer that is not an object as the existing `lookup-failed` refusal (503, the platform could not look up this product), a small edit to `routes/journey.js` that also moves cited lines in `governance/check-list.json` and replaces AC15. Consequence of the alternative: one more touchpoint and a few more tests, for a state that cannot occur today.

**E2. What counts as "no rules".** Recommendation: anything that is not a non-null, non-array object (`undefined`, `null`, a string, a number, a boolean, an array). Any object is accepted, even `{}`, because checking the fields of the resolved rules is the resolver's job. Consequence of no: you ask for a `state` string to be required too, which would also refuse `{}`; one more AC and a check that no existing test passes a stub without `state` (the recorded runs found none for checked stages, but the direct `buildRows` tests would be unaffected either way).

**E3. Where the check sits.** Recommendation: right after the unchecked-stage return and before the test-mode skip for an unwired store, so the test environment cannot hide a missing argument (AC5). Consequence of no: a test-mode caller with no store and no rules would still return `{ ran: false }` quietly; no such caller exists today.

**E4. The error.** Recommendation: a plain `Error` with the fixed message `runAndRecord needs rules for a checked stage: pass the resolved rules object from resolveTenantRules.`, no code property and nothing interpolated, so it can never carry file text, a token or a name (AC7). Consequence of no: you name another type or wording and AC1, AC2 and AC7 change.

**E5. Where the new tests live.** Recommendation: a new file `tests/check-gac-s21-run-and-record-requires-rules.js`, realising the test T54 that gac-s10b2a reserved, instead of editing the merged gac-s10b2a test file; the only merged test edited is the one `H1` call in `tests/check-gac-s4-web-check-results.js`. Consequence of no: T54 is added to the gac-s10b2a file (a bigger edit to a merged file that already takes about 27 seconds to run).
