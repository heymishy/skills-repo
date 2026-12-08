# Review Report: Show the chosen option in a sandboxed preview beside the chat, and test it against a hostile mock-up — Run 1

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s9-sandboxed-preview-pane.md`
**Date:** 2026-12-07
**Categories run:** A (Traceability), B (Scope discipline), C (AC quality), D (Completeness), E (Architecture compliance), F, G and H (N/A, no touched test file requires the journey, skills or journeys routes; the story's test plan must check this again if it reuses a route fixture)
**Outcome:** PASS

---

## HIGH findings — must resolve before /test-plan

None.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C (AC quality), E (Architecture compliance) — The story never says where the saved mock-up is read from. AC1 shows "a feature with saved options" and AC6 returns no content unless the person is "signed in as the feature's owner", but in this product artefacts are written back to the user's GitHub repository with the user's own token (ADR-020), the local checkout is canonical for what exists (ADR-029), and access is scoped by account (ADR-025). A feature has an account, not an individual owner. The Architecture Constraints cite ADR-025 and the path-traversal rule for "any file read at a path derived from request data", which only makes sense if the pane reads from server disk.
  Risk if proceeding: the pane is built against one source (a server folder), the saved files are somewhere else (the user's repository), and the owner check in AC6 is written against a notion of ownership the product does not have. The hostile-mock-up test in AC3 would pass against a fixture while the real path stays unbuilt.
  Fix: state the source of the saved files for the web UI route (read through the signed-in user's repository access, or copied to a server folder at approval) and rewrite AC6 in terms of the account and repository the user can already read, in the same words ADR-025 uses. Add the path-traversal test case (the story names the rule but has no AC for it).
  To acknowledge: run /decisions, category RISK-ACCEPT.

- **[1-M2]** C (AC quality) — AC1 ("beside the chat") and AC5 ("full-width, half-width and phone-width views can be selected by keyboard", the main state and three other states reachable) depend on a browser rendering a layout. CLAUDE.md requires every such AC to be classified at Definition of Ready as an automated visual regression test or a RISK-ACCEPT with a manual smoke script and a post-deployment action. The story names neither, and says only that "the pane's own layout is checked by a person at review".
  Risk if proceeding: the layout ACs become a deferred item after merge.
  Fix: classify AC1 and AC5 now (the automated browser test that AC3 already needs can also assert the width controls and states by keyboard, which covers AC5's reachability; the "beside the chat" layout is the part left for a RISK-ACCEPT with a smoke step).

---

## LOW findings — note for retrospective

- **[1-L1]** C (AC quality) — AC4: "a failure blocks the release". Unlike dmg-s3, this test needs no model, so it can run in the normal pull request checks. Say so (a failing test fails the pull request check), instead of "the release checks", which names no gate.
- **[1-L2]** E (Architecture compliance) — The sandbox attributes and policy are built once for the pane and the test (ADR-028). The standalone file from dmg-s1 needs the same policy and is not covered (dmg-s1 1-M1). Say where the single source lives so the pane, the test and the standalone file's template all read it.
- **[1-L3]** D (Completeness) — The story combines a new web UI route, a sandboxed frame, an owner check, state and width controls and an automated browser test, and is rated complexity 2 with unresolved storage (1-M1). A rating of 3 is more honest, and a person should consider splitting the width and state controls (AC5) from the frame and the hostile test (AC2 to AC4) when /test-plan is written.
- **[1-L4]** C (AC quality) — AC1 packs three behaviours (options shown, chosen option shown, plain-words change applied). Split it so a failure points at one of them.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 3 | PASS |
| Completeness | 4 | PASS |
| Architecture compliance (E) | 3 | PASS |
| F, G, H fixture hygiene | 5 | N/A |

## Summary

0 HIGH, 2 MEDIUM, 4 LOW across 1 story. This is a Tier 3 story: the platform owner signs off at Definition of Ready.
**Outcome:** PASS — no HIGH finding. 1-M1 is the finding to settle first, because AC6 and the path-traversal rule both depend on it.
