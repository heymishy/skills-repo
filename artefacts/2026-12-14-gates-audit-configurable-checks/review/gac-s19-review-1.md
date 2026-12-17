# Review Report: Show an organisation's own rule file text inside the gates view — Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s19.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey.js, skills.js or journeys.js test file named)
**Outcome:** FAIL

---

## HIGH findings — must resolve before /test-plan

- **[1-H1]** C / E — The "existing access grant mechanism" does not do what the story says, and the real decision is still open. Quoted: "only people of the organisation that owns the product, and people it has granted access, can see the text; the existing access grant mechanism is reused", and AC4 "Given a person the organisation has granted access". The only existing mechanism is `src/web-ui/modules/agency-client-grants.js` with `requireGrantAccess` in `middleware/journey-access.js`. It is organisation to organisation: grants hang off an `agency_client_relationships` row and are checked by `checkGrantAccess(pool, clientOrgId, resourceType, resourceId)` for a client organisation; there is no person-level grant and no end date; an ordinary organisation with no agency relationship has no way to create one; the resource type for a rule file does not exist. Separately, `gac-s15` ("Decide and build how read-only access is granted and withdrawn", with end dates, withdrawal and tamper handling) exists precisely because `decisions.md` says "How access to the read-only view is granted is not decided". gac-s19 does not depend on gac-s15 and does not say which one it uses. Failure scenario: AC4 gets a test plan against a grant that cannot be created, or a second mechanism is invented inside this story.
  Fix: either depend on gac-s15 (and say AC4 waits for it) or define the agency grant as the mechanism and say exactly what it grants (a client organisation, a new `resource_type`, the resource id) and drop "people"; change Scope stability from Stable to Unstable until then. Not ready to enter /test-plan.

- **[1-H2]** C — The text source is not defined and AC1 and AC4 may be unreachable. "the story only displays text the gac-s10b reader already holds" and "Shown from the cache in under 50 milliseconds". gac-s10b does not say its cache holds the raw text, the `schemaVersion` and the hash (it may hold only effective settings), and under gac-s10b's token rule the read is made with the viewer's own token. A person the organisation has granted access (another organisation) cannot read the organisation's repository with their token, so on a cold or expired cache AC4 fails or shows "could not be read"; and a person without repository access would see cached text that their own token could not fetch (acceptable by design, but state it). The text shown can also be up to 5 minutes old.
  Fix: require gac-s10b's cache to hold raw text, hash and `schemaVersion` and name the viewer-independent read the granted person triggers (see the options in the gac-s10b review), and show "read at" time with a refresh.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C — AC5 withholds the text exactly when it is most useful. "Given no file, a malformed file or no connected repository, When the link is opened, Then the notice from gac-s10b is shown instead of text." For a malformed or wrongly versioned file the organisation's person needs to see the text beside the reason; the file is at most 10 KB and already tenant-authorised. Decide: show the raw text (still escaped, still capped at 10 KB, with the reason) for malformed and wrong-version cases, and notice only for no file and no repository. An over-size file cannot be shown, and the real adapter returns empty text for files over 1 MB, which must not be shown as an empty file.

- **[1-M2]** C — AC3 says "refused and no text is returned". The grant module's own rule (`requireGrantAccess`, jatg-s1) is that a person without a grant must see the same outcome as a non-existent resource (404, never 403), so the view does not confirm that a rule file exists. State the status code and body, that an unauthenticated request is 401, and that the response is identical for "other organisation" and "no such file". AC3 does not test that the existence of the file is not revealed.

- **[1-M3]** A — Tier 3 exposure metric not attached. The benefit-metric Tier 3 metric "tenant rules or results exposed to the wrong person through the read-only view" requires a cross-tenant test repeated at least 20 times and sign-off at DoR; the coverage matrix lists only gac-s15 and gac-s16. This story shows a tenant's rules and has an access rule, so it moves that metric; add it to the story's linkage and the matrix, and make AC3's test repeat 20 times.

- **[1-M4]** A — Metric 3 claim is not in the matrix. Linkage says "Metric 3 (a person who did not build it can understand the view)"; the benefit-metric coverage matrix row for Metric 3 lists gac-s2, gac-s3, gac-s5, gac-s9 and gac-s16 and the epic table does not list this story under Metric 3. Either add it to both or drop the claim. (Skill rule: LOW if only the matrix is behind; MEDIUM here because the stated mechanism sentence does not describe how the metric would move.)

- **[1-M5]** C — Overlap and ambiguity with gac-s10c. The note (a field of the file) is already shown by gac-s10c AC5, and this story shows the whole file; the "version" on AC1 is not defined (`schemaVersion`, the commit, or the hash). Say "the `schemaVersion` field and the SHA-256 hash", and state that the note is shown once in the view, not twice, or accept both and use one escaping function.

- **[1-M6]** C — AC1, AC4 and AC5 are tested on a screen with no stated route. "open its rule file from a gate" does not say which gate, which link, which URL, or whether the text is a section of the page or a separate page. Only the AC6 layout case is flagged for classification; the keyboard focus NFR ("the text block is keyboard focusable") has no AC.

---

## LOW findings — note for retrospective

- **[1-L1]** C — AC6 ("scrolls inside its own block and the page does not scroll sideways") is CSS-layout dependent; the story says it will be classified at definition of ready, which satisfies the rule, but give the breakpoint check and the smoke step now.
- **[1-L2]** D — Abbreviations: `SHA-256`, `ADR-012`, `ADR-013` by number only.
- **[1-L3]** B — Out of scope says "Sharing the text outside the organisation (epic 5)"; a granted outsider (AC4) is arguably sharing outside the organisation. Reword.
- **[1-L4]** C — Escaping test (AC2) should list the inputs (script tag, attribute break, entity, very long line, control characters) so the test plan does not guess.
- **[1-L5]** A — Upstream lists gac-s10c "(the gates view it appears in)"; the gates view is built by gac-s2 and gac-s3 (done): name them.

---

## Summary

2 HIGH, 6 MEDIUM, 5 LOW across 1 story.
**Outcome:** FAIL

### SCORE

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 3 | PASS at the threshold (Metric 3 and Tier 3 mappings missing from the matrix, 1-M3 and 1-M4) |
| Scope integrity | 4 | PASS (editing and interpretation excluded; matches the old gac-s10 AC8 exactly once) |
| AC quality | 2 | FAIL: AC4 rests on a grant mechanism that cannot be created (1-H1); AC1 and AC4 have no defined data source (1-H2) |
| Completeness | 3 | PASS at the threshold (stability "Stable" is not credible given 1-H1) |

Category E: ADR-012 and ADR-013 respected; MC-SEC-01 cited; tenant isolation tested but not to the 20-repetition standard; the access control claim is the finding.

### VERDICT

FAIL — two HIGH findings (the access grant mechanism does not do what the story says and gac-s15 is undecided; the text source and a grantee's read are undefined); not ready to enter /test-plan, and not Stable.
