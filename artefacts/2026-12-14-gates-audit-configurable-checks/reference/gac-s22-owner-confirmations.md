# What the owner must confirm for gac-s22 (the integrity script rejects a bad gateChecks record)

**Date:** 2026-12-22
**For:** Hamish King, engineering lead
**Story covered:** gac-s22
**Sources:** `stories/gac-s22.md`, finding M1 of `review/gac-s17a-implementation-review.md` and `dod/gac-s17a-dod.md`, the owner's decision of 2026-12-22 (write this small story, build it before gac-s17b, the actor stays the first name `Hamish`; a configurable actor is a separate optional story), and a search of the script, the schema and the tests on 2026-12-22.

Nothing here blocks the build; each item is answered at definition of ready (DoR) sign-off and the story carries the recommended answer in the meantime. You can answer in one reply, for example "accept all recommendations".

What the search found, in one paragraph: the script has rules C1 to C29 and none reads `gateChecks`; the schema states only an actor length bound; 4 of 1,029 story entries hold the record today and all satisfy the proposed rule; no test enumerates the script's rule ids; the script is run by the full test suite and so by the pull request checks.

**Q1. Hard failure or warning?** Recommendation: a hard failure (`FAIL`, exit 1), like every other structural rule (C15 to C29). A warning would let a bad record reach gac-s17b and gac-s5b, which is what the rule is for. Alternative: warning only (never fails a pull request).

**Q2. The bounds.** The story fixes: at most 8 gate entries, gate name 1 to 64 characters, `ruleVersion` 1 to 64 characters, `actor` at most 100 (the schema's own), `hash` 1 to 128, at most 50 checks, check name 1 to 100. Real use today is at most 2 entries, 4 checks and names of 20 characters. Recommendation: accept these; they are named constants so a later change is one line. Alternative: tighter (for example 12 hexadecimal characters for `ruleVersion`, which breaks if the digest length ever changes).

**Q3. Which gate names are allowed?** Recommendation: any name of 1 to 64 characters except `__proto__`, `constructor` and `prototype` (the schema allows any name, and the command stores the name as given). Alternative: only the seven gated stage values of `gate-map.js`, which is stricter but would refuse a record for a gate added later until the script is edited.

**Q4. Put the same bounds in the schema?** Recommendation: not in this story (the schema stays untouched so the rule is the only change); write a later small story that adds `maxProperties`, `maxItems` and `maxLength` to both definitions of `gateChecks` and a test that the script and the schema agree. Alternative: do it now, which widens this story to the schema and to its parity test.

**Q5. Control characters in `actor`.** The writer removes them; the schema does not forbid them. Recommendation: do not check them now (strict to the subschema); revisit with the configurable actor story. Alternative: refuse any control character in `actor`.

**Q6. Build order.** Recommendation: build gac-s22 before gac-s17b, as you decided, and do not make gac-s17b's definition of ready depend on it in state (it is a build order only); gac-s5b may be built in either order.
