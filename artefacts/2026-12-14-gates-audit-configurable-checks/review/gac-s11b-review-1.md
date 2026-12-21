# Review Report: Show proposed changes to the rule file and who approved them, read from GitHub — Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11b.md`
**Date:** 2026-12-22
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A
**Checked against:** `src/web-ui/adapters/tenant-rules-reader.js` (the adapter pattern and the person's own token, ADR-020), `src/web-ui/adapters/artefact-fetcher.js`, `src/web-ui/modules/tenant-rules-cache.js` (deadline and cache), CLAUDE.md D37 and the mock-shape rule, `decisions.md` (2026-12-21).
**Outcome:** PASS WITH FINDINGS (0 HIGH, 3 MEDIUM, 2 LOW). Not ready for a test plan until the owner answers the questions below; scope stability recorded as Unstable.

## MEDIUM findings

- **[1-M1]** C — GitHub's list of reviews can hold several reviews per person, a later one replacing an earlier one, and a dismissed approval no longer counts. Fixed in the story (AC1: the latest review that is not dismissed decides).
- **[1-M2]** D — The reading is a new adapter on new GitHub calls (pull requests, reviews, the file at a pull request's head). The mock-shape rule applies: test payloads must be copied from the real response shapes, not invented. Named in the architecture constraints; the test plan must show a recorded real response shape for each call.
- **[1-M3]** B — The old story had an enforced approval; the new one only displays it. The consequence (a merge with no review is possible if the repository's own rules allow it) is stated in AC3 and put to the owner (recommended: the platform shows and never enforces; the organisation's own repository rules, such as required reviewers, are the enforcement).

## LOW findings

- **[1-L1]** C — AC4 compares the merged file's hash with the hash in force; it needs the file at the merge commit, a further read bounded to the single last merged change.
- **[1-L2]** A — Matrix row note as for gac-s11a.

## Not settled (owner questions in the report)

Which token and what it can see (recommended: the signed-in person's own token, as the rule file reader; label the view when it cannot see pull requests); what "approver" means when the repository has no required reviewers; whether the platform may write.
