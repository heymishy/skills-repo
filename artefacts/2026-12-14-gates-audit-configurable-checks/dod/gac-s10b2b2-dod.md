# Definition of Done: Point a refused move on at the refresh control, and bound the cost of the live read on the gates view (gac-s10b2b2)

**PR:** https://github.com/heymishy/skills-repo/pull/1217 | **Merged:** 2026-12-21 (merge commit 6939c0512)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b2b2.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b2b2-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10b2b2-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-21

**Outcome:** COMPLETE WITH DEVIATIONS

**RELEASE RULE (read first): `releaseReady` is recorded as `false` for this story.** It is released as a pair with gac-s10b2b1 (the gates view, its notices and the refresh control) and with gac-s10c4a and gac-s10c4b, as the stories say, and the check on staging is still pending. **Nothing in this story has been seen in a browser.** The evidence is unit and integration evidence only: a real UUID product is needed to see the refusal link and the bounded gates view, and the orchestrator will check it on staging after the merge deploys (staging sign-in is pending).

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. None of the rows below is `live-verified` or `production-observed`. I re-ran on merged master (with `NODE_PATH` pointing at the main checkout's `node_modules`): `tests/check-gac-s10b2b2-refresh-link-and-memo.js` 67 passed, 0 failed (5.7 seconds alone); `tests/check-gac-s10b1c1-confirm-refusal.js` 69 passed, 0 failed; `tests/check-gac-s10b1c2-relay-wiring.js` 33 passed, 0 failed; `tests/check-gac-s10c2-web-modes.js` 53 passed, 0 failed; `tests/check-gac-s10b2b1-gates-view-notices.js` 51 passed, 0 failed; `node scripts/check-gate-list.js` OK, 124 entries match.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: for each of the eight refusal classes with a UUID product, the JSON message ends with ` Or press refresh on the gates view for this product.` and the body carries `refreshUrl` equal to `/gates?product=<productId>`. T10 to T17 (one row per class, including malformed), T18 (body key set), T20 (upper-case UUID used lower-cased) and T25 (the stories route gives the same refusal) pass. | `integration-real-code` | None |
| AC1a | ✅ | Criterion: a product id that is not a UUID gets no refresh sentence and no `refreshUrl`. T19 passes; T26 shows a journey with no product has no refusal and no link. | `integration-real-code` | None |
| AC2 | ✅ | Criterion: shown to a browser, the first paragraph holds the whole escaped message unchanged and a second paragraph holds one link with the text `Open the gates view for this product`; the two other classes have no link. T21 (whole message first, then one link), T22 (the two classes have no link) and T23 (link written from the validated address only, escaped) pass; N3 checks the link is a plain anchor with visible text. Rendering in a real browser was not seen. | `integration-real-code` | Not seen in a browser |
| AC3 | ✅ | Criterion: `tenant-mismatch` and `product-not-found` do not mention refresh and have no `refreshUrl`. T24 passes; T22 covers the page. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: the merged confirm-refusal test asserts the reversed behaviour for the eight classes and the kept behaviour for the two, with the listed key set. The 69 assertions of that file pass on merged master; T54 checks that the file carries the listed changes. | `integration-real-code` | Listed contract change, see Scope Deviations |
| AC4a | ✅ | Criterion: every other expectation built from `expectedMessage` in the two merged test files matches the new message, and the web-modes test passes unchanged. The relay file (33 passed) and the web-modes file (53 passed) pass on merged master; T55 and T58 check the relay changes and that the web-modes file holds no refresh sentence. | `integration-real-code` | Listed contract change, see Scope Deviations |
| AC4b | ✅ | Criterion: `node scripts/check-gate-list.js` passes with every moved line updated. It reports OK, 124 entries match; T59 and T60 (every `journey.js` citation quotes its line, at least 14 remain) pass, and T61 shows a moved line makes the check fail. | `integration-real-code` | None |
| AC5 | ✅ | Criterion: the board relay carries `refreshUrl` for the eight classes and not for the two, and the sentence reaches the board as text. T27, T28, T29 (only an address starting `/gates?product=` is carried) and T30 (text, no link on the board) pass. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: with a reader that never answers and `resolveTimeoutMs` 50, the page is complete with the `Could not read` notice and the timeout sentence, every started timer is cleared, the default is 1700, and the real default completes within 2000 milliseconds. T31, T32, T33 (a late result is ignored and never throws), T36 (the real default timing test) and N1 pass. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: a second open within 10 seconds for the same person and product calls the resolver once in total. T34, T37 and T39 (memory read after the product is validated and before the resolver) pass. | `integration-real-code` | None |
| AC7a | ✅ | Criterion: after 10 seconds on the memo's injected clock the resolver is called again. T38 and T2 (an entry is valid while its age is under 10000 milliseconds) pass. | `integration-real-code` | None |
| AC8 | ✅ | Criterion: after a refresh that reads the file the view shows no `Could not read` notice, and an upper-case form value clears the entry written for the lower-case id. T43 (through the wired reader adapter) and T44 pass. | `integration-real-code` | None |
| AC8a | ✅ | Criterion: `too-soon`, `failed` (including a thrown error) and `no-repository` clear the memory before the view reads; no session, a refused CSRF token and both 404 cases clear nothing. T45 to T52 pass, and T53 checks the clear comes before the redirect and only for this person and product. | `integration-real-code` | None |
| AC9 | ✅ | Criterion: one person's or product's `unreadable` memory leaves the other unaffected. T3 (the module), T40 (through the view, two people, two products, two tenants) pass. | `integration-real-code` | None |
| AC9a | ✅ | Criterion: with 501 distinct keys `size()` is 500, the first key is gone, and stored keys and values hold neither the token canary nor file text. T7 and T8 pass; N2 checks no token or file text in any output. | `integration-real-code` | None |
| AC10 | ✅ | Criterion: for each state other than `unreadable` (file, no file, no repository, malformed, not-read-test-mode, no-product) two opens within 10 seconds memoise nothing. T42 passes. | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Listed contract changes to merged tests (owner decision B3, listed in the story).** `tests/check-gac-s10b1c1-confirm-refusal.js`: the sentence and key set expectations of T9 to T18 changed, and T46 was reversed for the eight classes and kept for the two. `tests/check-gac-s10b1c2-relay-wiring.js`: `expectedMessage` and the `refreshUrl` assertion in I4 to I8. `tests/check-gac-s10c2-web-modes.js` is unchanged. The 14 check-list entries were re-pointed from `journey.js` line 2887 to 2904.
2. **One line outside the list (mechanical, owner's standing delegation).** `memo.reset()` at the top of `get()` in `tests/check-gac-s10b2b1-gates-view-notices.js`, for test isolation; no assertion changed.
3. **Nested runs off by default.** The nested runs of other check files inside the story test file (plan T56 to T58) run only when `GAC_S10B2B2_NESTED=1` is set; T58 always checks that the web-modes file holds no refresh sentence. The suite already runs those files.
4. **Test count.** 67 assertions (the plan's count was lower; additions came from the independent review).

## Test Plan Coverage

**Tests from plan implemented:** 67 / 67
**Tests passing in CI:** 67 / 67 implemented, and all PR checks passed on GitHub, including Scenario A and Scenario B.

**Red-first:** before any source edit the story test file ran 12 passed, 55 failed.
**Independent review:** PASS WITH FINDINGS, no source defect. 48 mutations were tried one at a time with the tree clean at the end. The findings were fixed in the tests (two vacuous tests T20 and T44, one weak test T52, a runner that could exit 0 when a test never settled, the relay prefix cases, and the stored entry key set), and the four survivors (M3, M28, M35, M46) were re-run and killed.
**Full suite in a clone:** 956 files, 3 failed, all known timing tests (`check-pcr-s1-test-runner`, `check-rb-s3-harness-agnostic-instructions`, `check-p3.5-validate-trace`).

**Gaps (tests not implemented):** None. Gaps in evidence: (1) nothing has been seen in a browser, so the visible refusal page, the link, the reload behaviour and the bounded page load are untested with a real UUID product; (2) the memory is per server process, so a deployment with more than one server can show a stale notice for up to 10 seconds after a refresh on another server (a known, stated limit); (3) the staging check is pending.

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Performance: at most two requests per 10 seconds per person and product; page complete within 2000 milliseconds | ✅ (unit and integration only) | N1 and T36 pass; not measured on staging |
| Security: link built from a validated UUID; no token in the memory, message or page; memory key carries the tenant | ✅ | T4, T8, T23, T40, N2 pass |
| Accessibility: link has visible text and is keyboard reachable | Partly | N3 checks a plain anchor with visible text; keyboard use not seen in a browser |
| Audit | Not applicable: no new recorded event | |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 2 (the diagram matches what actually runs) | ✅ | After release with gac-s10b2b1 | The refusal now names where to recover |
| Metric 5 (tenants use the configurability) | ✅ | After release | Recovery without asking anyone |
| Tier 3 metric (no edit takes effect below a platform floor) | ✅ | After release | Unreadable file is named, recoverable and bounded |

---

## Outcome

**COMPLETE WITH DEVIATIONS**

All 16 acceptance criteria are satisfied against the merged code and the 67 assertions. The deviations are the listed changes to merged tests, one mechanical isolation line, and evidence limited to unit and integration runs: nothing has been seen in a browser and the staging check is pending.

**Follow-up actions:**
1. Check on staging, with a real UUID product, the refusal link, the refresh sentence and the gates view with an unreadable file (a reload within 10 seconds, and after a refresh), then decide `releaseReady` together with gac-s10b2b1, gac-s10c4a and gac-s10c4b.

---

## DoD Observations

1. The harness did not move the story's `stage` on the `gate-advance` to `definition-of-done` (the sixth time, as with every earlier story); a separate `node bin/skills advance ... stage=definition-of-done` is needed. /improve candidate.
