# Review Report: gac-s10c4a (settings beside the platform's, rejections and hash, on the gates view) — Run 8

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c4a.md`
**Date:** 2026-12-19
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey, skills or journeys route test file in scope)
**Numbering:** run 8, the review of the story as edited after run 7 (`review/gac-s10c4a-review-7.md`: 1 HIGH, 6 MEDIUM, 5 LOW). Checked against merged code (`src/web-ui/modules/tenant-rules.js` the resolver, `src/enforcement/tenant-rules.js` the interpreter, `src/web-ui/routes/gates.js`, `src/enforcement/platform-floors.js`, `.github/pipeline-state.json`), the edited siblings gac-s10b2b1 and gac-s10b2b2, the sibling gac-s10c4b, `reference/gac-s10-group2-owner-confirmations.md` and CLAUDE.md (B2: the rule that every layout-dependent criterion is classified at definition of ready).
**Outcome:** PASS (0 HIGH, 4 MEDIUM, 5 LOW)

## Review diff against run 7

| Run 7 finding | Status in run 8 |
|---|---|
| 7-H1 false changed notice in non-usable states | Resolved. The bullet now reads: "The hash is compared with `resolvedRules.hash` only when the resolver's state is `file`, `no-file` or `malformed` ... in `unreadable`, `no-repository` and `not-read-test-mode` the line shows `Last recorded hash` (or `No result recorded for this product yet`) and never the changed notice or `Hash now in force`." AC8c asserts it for `unreadable` and `no-repository`. One residual hole in the `malformed` state (8-M2). |
| 7-M1 exact strings | Resolved. The "Exact text" bullet fixes the seven row labels, the `Rejected` heading, the one line form `<setting>: <given> <reason>` (both examples verified against the interpreter's reasons) and the `Note from your organisation` heading. AC2 is still weaker than the line (8-L1). |
| 7-M2 no existing date format | Resolved. "The recorded time is shown as the ISO 8601 string `latestRuleFileHash` returns, unchanged and escaped, labelled `recorded`." |
| 7-M3 hash query failure, zero product, seam | Resolved. Quoted: "If the query throws, the settings still render and the hash line reads `The last recorded hash could not be read.`", `deps.latestRuleFileHash`, "shown in every state that has a product", AC8d. The shape of what the builder receives when the query throws is not defined (8-M1). |
| 7-M4 one resolver call | Resolved. Quoted: "one `resolveTenantRules` call per page, never a second"; AC11 asserts "called once per page". |
| 7-M5 state entry `acTotal` and `hasDesignSystemTrack` | NOT resolved. The story says "corrected through the advance harness at bookkeeping", but `.github/pipeline-state.json` still holds `acTotal: 13` for gac-s10c4a (the story has 19 criteria) and no `hasDesignSystemTrack` (8-M4). |
| 7-M6 wording not owner approved verbatim | NOT resolved. The story says the strings are "listed for the owner in `reference/gac-s10-group2b-owner-confirmations.md`". That file does not exist (the only file is `reference/gac-s10-group2-owner-confirmations.md`), and `decisions.md` has no entry recording the display words as proposed (8-M3). |
| 7-L1 to 7-L5 | 7-L1 (AC13 wording) resolved in substance. 7-L2, 7-L3, 7-L4, 7-L5 still open (8-L2 to 8-L5). |

## Verified claims (read against merged code)

- The resolver's `build` always carries `hash`, defaulting to `'none'`: `unreadable` (`refuse`), `no-file`, `no-repository`, `not-read-test-mode`, and the over 1 MB `malformed` case (`build(platform, 'malformed', { reason: TOO_LARGE_REASON, readAt })` passes no hash). A `malformed` result from `interpretTenantRules` carries the real file hash. This drives 8-M2.
- `interpretTenantRules` returns `state`, `settings`, `rejections`, `notRecognised`, `notices`, `hash`, `schemaVersion` and `note`, so gac-s10c4b's `resolved` built "by the real `interpretTenantRules`" is shape compatible with the resolver's fields the builder reads.
- The note limit is 500 code points and control characters reject it, so the fixture `gac-s10c4a-rules-note.json` (500 code points with markup) is valid and the rejection and the note in AC4 behave as the story says.
- `gac-s10a1-gwt-above-criteria.json` and `gac-s10c-tenant-rules-raised.json` exist; the four `gac-s10c4a-rules-*.json` fixtures do not yet and are named as new work.
- `.gv{overflow-wrap:anywhere}` already exists in `routes/gates.js`, which mitigates the long unbroken hash and key concern for text outside tables (8-L4).
- `latestRuleFileHash` is not built yet (gac-s10b2a, upstream); the story lists it as upstream. Nothing in `src/` mentions the CI note sentence, so "once" in AC14 is safe.

## HIGH findings — must resolve before /test-plan

None.

## MEDIUM findings — resolve or acknowledge in /decisions

- **[8-M1]** C, E — The shared builder `buildSettingsView({ resolved, platform, hashRow })` is named but its contract is not, and two of this story's own criteria cannot pass with the builder as this story defines it. (a) `hashRow` has three real values the story needs to tell apart (a row, `null` for no row, and a thrown query for AC8d) but the parameter cannot carry "the query threw". (b) `resolved` is `null` for the tenant with no connected repository (no resolver call), and the story says the hash line and note are not shown or are shown differently there; the builder's behaviour is unstated. (c) AC8c and AC14 open the page in the states `unreadable`, `no-repository`, `malformed` and `no product`, but this story says the states with no organisation column belong to gac-s10c4b, "which extends" the builder; built alone, c4a's tests for AC8c and AC14 have nothing to render in those states, so they cannot be written green in this story's own pull request.
  Fix: add to the markup hooks bullet: "**The builder's contract.** `buildSettingsView({ resolved, platform, hashRow, hashError })` returns the `view.settings` field and is the only place the hash line, the changed notice and the CI note are decided. `resolved` is `null` when no resolver call was made (the tenant has no product with a connected repository); `hashRow` is `{ hash, recordedAt }`, `null` for no row, or not given when there is no product; `hashError` is true when the query threw. It returns for every resolver state a value that renders the hash line and the CI note; for the states `unreadable`, `malformed`, `no-file`, `no-repository`, `not-read-test-mode`, an unknown state and `resolved` of `null` it returns a platform-only value (the platform table and no organisation column), which gac-s10c4b specifies line by line and tests; this story ships the minimal platform-only rendering so that AC8c and AC14 pass without gac-s10c4b." Add to gac-s10c4b the same sentence (see its 8-M1).
- **[8-M2]** C, E — The hash comparison is still wrong in one `malformed` case. The rule compares `resolvedRules.hash` in `file`, `no-file` and `malformed`. The resolver gives a real hash for a malformed file the interpreter read, but for a file over 1 MB it builds `malformed` with no hash, so `resolvedRules.hash` is `'none'`. A person whose last confirmation recorded a real hash, and whose file has since grown over 1 MB, would see `The rule file changed since the last confirmation.` with `Hash now in force: none`, which is not the hash of the file in force. This is the same class of false statement as 7-H1.
  Fix: in the "Hash line rules" bullet, replace "or `malformed` (the states in which the file was actually read or confirmed absent)" with "or `malformed` with a resolved hash other than `none` (a malformed file the interpreter read has its real hash; an over 1 MB file has none, because it is never hashed)", and add: "In `malformed` with the hash `none` the line shows `Last recorded hash` and never the changed notice or `Hash now in force`." Add to AC8c: "and, separately, the state `malformed` with the reason `the file is over 1 MB and cannot be read`".
- **[8-M3]** D — The owner wording record is missing, so 7-M6 stays open and the story has a dangling reference. The story says the proposed display words are "listed for the owner in `reference/gac-s10-group2b-owner-confirmations.md`" and in the architecture bullet "recorded in decisions.md as proposed in review run 6". Neither exists: the file is absent, and `decisions.md` has no entry for `Rejected`, `Note from your organisation`, `Last recorded hash`, `Hash now in force`, `The rule file changed since the last confirmation.`, `recorded before rule files existed` or the Given/When/Then notice. The sibling stories gac-s10b2b1 and gac-s10c4b cite the same missing file. Category A treats a broken reference as a defect; this one does not block /test-plan only because the strings themselves are now fixed in the story text, but the owner confirmation the text promises cannot happen.
  Fix: create `reference/gac-s10-group2b-owner-confirmations.md` listing, for gac-s10c4a: the exact strings above, the rule that the effective value in `file` state is compared (D1), the ISO 8601 time, the layout markup choice (visually hidden `<span>` labels at 768 pixels and below); and for gac-s10c4b (see its report) the 320 pixel scope, the geometry spec in place of a screenshot comparison, and the test mode second line; and add a `decisions.md` entry (title, date, context, decision, rationale) "Display words proposed in review runs 6 to 8, awaiting owner confirmation at definition of ready". Alternatively replace both file references with `reference/gac-s10-group2-owner-confirmations.md` and add a Part E to it.
- **[8-M4]** A, E — 7-M5 is unresolved and the story text now says it is resolved. The state entry for `gac-s10c4a` still has `acTotal: 13` (the story has AC1, AC1b, AC2, AC3, AC3b, AC4, AC5, AC6, AC7, AC8, AC8b, AC8c, AC8d, AC9 to AC14: 19) and no `hasDesignSystemTrack`, so the `H-DESIGN` hard block (which runs only for stories with `hasDesignSystemTrack: true` on the state entry) would silently not run at definition of ready. The "Review findings answered" sentence "corrected through the advance harness at bookkeeping" describes a step not yet done.
  Fix (bookkeeping, not story text): run `node bin/skills advance <feature-slug> gac-s10c4a hasDesignSystemTrack=true acTotal=19`, then `node scripts/check-pipeline-state-integrity.js`; do the same for gac-s10c4b (`acTotal=15`) and gac-s10b2b1. Until then reword the answered line to "7-M5: to be corrected through the advance harness before definition of ready".

## LOW findings — note for retrospective

- **[8-L1]** C — AC2 is weaker than the Exact text bullet: "a rejection is listed with the setting `modes.definition-of-ready`, the value `warn` and the platform mode `block`". Replace with "Then the `Rejected` list holds exactly the line `modes.definition-of-ready: warn is weaker than the platform mode block`", and AC9 with the line `thresholds.givenWhenThenMinimum: 5 is above the acceptance criteria minimum of 4, so no story could meet it`.
- **[8-L2]** C — AC9 still does not state the row text (7-L2): add "the `thresholds.givenWhenThenMinimum` row reads 3 and `In force: platform`, and the `thresholds.acceptanceCriteriaMinimum` row reads 4 and `In force: your organisation`".
- **[8-L3]** C — AC11 can still be met by a double called with different arguments (7-L3): add "a stored row for another tenant with the same product id is never shown, and `latestRuleFileHash` is called with the viewer's tenant".
- **[8-L4]** C — The hooks give no containment for the hash line, the rejection list, the not recognised list, the note and the high minimum notices: the markup bullet does not say whether they sit inside `data-gv="settings"`, so gac-s10c4b's block level overflow check (scoped to the settings block and the notice blocks) may not reach the longest unbroken text on the page (a 64 character hash, a 100 code point key). Add "the rejection list, the not recognised list, the note, the high minimum notices and the hash line are inside the element carrying `data-gv="settings"`". The existing `.gv{overflow-wrap:anywhere}` mitigates the risk.
- **[8-L5]** D — Abbreviations are still bare at first use (7-L5): `B1, C2, D1 to D4` in the first Architecture Constraint, `AC15` in the display limits bullet, and the run finding codes in "Review findings answered". Expand on first use. The prose is single line paragraphs; no personal name or private repository is named.
- **[8-L6]** C — AC8c covers `unreadable` and `no-repository` but not `not-read-test-mode`, which the hash rule also names. Add "and, separately, `not-read-test-mode`".

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 3 | PASS (8-M3 dangling reference to the owner file; 8-M4 state entry) |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS (8-M2 false statement for an over 1 MB file; 8-M1 builder contract; 8-L1 AC2) |
| Completeness | 3 | PASS (8-M1, 8-M3, 8-M4) |

Category E: ADR-013 respected (the view computes no rule; the "In force" rule is a comparison of two supplied values). MC-SEC-01 present (escaped plain text through `escapeText`, including the hash and the time). Tenant isolation present (AC11, 8-L3). One resolver call per page is now stated and tested. Design system: `hasDesignSystemTrack: true` in the story, tokens only, manual 768 pixel structural review at definition of ready, but the state entry flag is missing (8-M4). B2: AC13 is a markup assertion; AC9 to AC12 of gac-s10c4b carry the layout criteria with a named Playwright spec, so B2 is satisfied for this feature. Categories F, G, H: N/A.

## Sizing

Nineteen criteria, rating 2, one new module and five fixtures. Upper edge for a rating 2 story but a single display surface; no split recommended.

## Readiness for /test-plan

Ready once the four MEDIUM findings are applied or acknowledged in `decisions.md`. 8-M1 and 8-M2 are one paragraph each and should be applied to gac-s10c4a and gac-s10c4b together; 8-M3 creates one reference file and one decisions entry; 8-M4 is bookkeeping through the harness and does not touch the story text beyond one sentence.

## Summary

0 HIGH, 4 MEDIUM, 6 LOW. **Outcome:** PASS.
