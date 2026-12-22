# Definition of Done: Check a proposed change to the organisation's rule file before opening a pull request (gac-s11a)

**PR:** https://github.com/heymishy/skills-repo/pull/1235 | **Merged:** 2026-12-22 (merge commit 4091218e1)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s11a-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s11a-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for. The story adds a read-only page at `GET` and `POST /gates/rules/check`: a person pastes the rule file they intend to propose and sees, in three columns (platform, proposed, in force), what would be accepted, what would be rejected and why. **The platform writes nothing, stores nothing and logs nothing, and it does not write to any organisation repository.** The pasted text is held only for the length of the request.

The deviations are these. (1) The test plan listed 65 tests (51 numbered, 2 non-functional, 5 browser, 7 hygiene); more were built and added afterwards (see Test Plan Coverage), including 8 Node tests added by the independent review and 7 browser cases added to fix the first CI run. (2) Three things are not proved by any run: real sockets, the real GitHub reader and the owner's manual 768 pixel review. (3) Three low review findings were accepted and remain open as known behaviour. (4) The pull request's checks failed on first run and needed fixes (see Scope Deviations).

---

## AC Coverage

Layer: AC1 to AC8 and AC10 are asserted by the plain Node story file `tests/check-gac-s11a-rule-check.js` (72 tests when counted by `test(` calls in the file; 72 passed in the review's run). AC9 is asserted by the browser spec `tests/e2e/gac-s11a-rule-check.spec.js` (12 cases: E1 to E5 planned, R1 to R7 added after the first CI run). Test numbers are those named in the independent review record (`review/gac-s11a-implementation-review.md`) and the test plan; where the review gives only a group, the group is given. In the Node file the labels R1 to R8 are the review's added tests; in the browser spec the labels R1 to R7 are the real-route cases added in the CI fix: they are different tests.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion (Acceptance Criterion 1: a pasted proposal shows every changed setting in three columns, with the sentence that nothing has changed until a pull request is merged and the rule file is refreshed). Passes (T1 to T4 per the review; the plan also lists T5 to T7: in force read failing, no file in force, and the same rows as the settings block). | `integration-real-code` | None |
| AC2 | ✅ | Criterion: a value below a platform floor or a weaker mode is shown as rejected with the floor and the reader's own reason, and the page says the platform value would apply. Passes (T8 to T12). The review's mutation M40 (sentence removed) survived the builder's tests and is killed by added R7. | `integration-real-code` | Review added test R7 after the build |
| AC3 | ✅ | Criterion: warn to block is shown as a raise for this organisation only; block back to warn is rejected as weaker than the platform. Passes (T13 to T16). | `integration-real-code` | None |
| AC4 | ✅ | Criterion: valid added checks and declared checks are listed as the reader would read them, rejected entries are shown with setting, value and reason, the version 2 sentence appears, and a version 1 file carrying those keys shows them as not recognised. Passes (T17 to T23; the review also names N2 and U1 for the row display). Review added R6 (not recognised keys escaped, cut and capped) and R8 (direct escaping of declared names and rejection reasons). | `integration-real-code` | Review added tests R6 and R8 after the build |
| AC5 | ✅ | Criterion: a malformed proposal is said to be refused with the reader's reason and that the stage would be refused if merged; a body over 65536 bytes is answered 413 with a fixed message. Passes (T24 to T31; wiring test W1 also posts an oversize body to the real router and sees 413). Review added R1 (bytes counted, not characters, with two, three and four byte characters over seven byte chunks), R2 (`Connection: close` on the 413, and a body already on the request measured), R5 (a malformed file in force is shown as unreadable, not as no file) and R7 (invalid UTF-8 body and a 60000 character single line answer 200). | `integration-real-code` | Review added tests R1, R2, R5 and R7 after the build. The 413 over a real socket is not proved (see Scope Deviations) |
| AC6 | ✅ | Criterion: a valid proposal shows its SHA-256 (Secure Hash Algorithm, 256 bit) hash, the same the results record. Passes (T32, T33: equal to `hashRuleText` and to the resolver's hash; a byte order mark and CRLF line endings hash like the plain text). W1 also checks the page shows the SHA-256 of the posted text. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: another organisation's product and a non-UUID product are the same 404 and nothing is read; a missing or wrong CSRF (cross-site request forgery) token is 403; a person not signed in is sent to sign in. Passes (T34 to T40; T36 uses the real resolver and cache for two organisations). Review added R3 (the sign-in redirect on the form GET; mutation M23 had survived) and R4 (per person scoping: a colleague's cached in force values are not shown to a person whose token cannot read the repository). The 403 comes from the shared `csrfGuard`. | `integration-real-code` | Review added tests R3 and R4 after the build; the 403 carries no `no-store` header (accepted finding L3) |
| AC8 | ✅ | Criterion: markup or a script in the pasted text appears only escaped; nothing is stored or logged; the response says it is not to be cached. Passes (T41 to T46 and T51; the review's mutations M17 and M18, logging and writing the text, were killed). Review added R8 (the display modules escape every value when called directly). | `integration-real-code` | Review added test R8 after the build |
| AC9 | ✅ | Criterion (layout dependent, classified at definition of ready as an automated visual test: geometry assertions at 320, 767, 768 and 1024 pixels, not screenshot comparison). Passes in the browser spec: E1 to E5 (layout: stacked at 768 and below, a table above, no overflow, a long unbroken value wraps) and, after the first CI run, R1 to R7 against the real routes (12 cases in all). Review mutations B1, B3, B5 and B6 on the CSS were killed; B2 and B4 are equivalent. | `automated-visual-geometry` | The spec first only checked layout through `page.route`; the first CI run failed on coverage (see Scope Deviations). The owner's manual 768 pixel review has not been done |
| AC10 | ✅ | Criterion: the settings block holds a link to the check form for the chosen product, and the form shows a labelled text area, the CSRF token and the sentence that nothing is saved or sent to the repository. Passes (T47, T48, T49 and T50 per the review, with T51 for the headers). The step "follow the link from the gates view" is covered by Node test T47, not by the browser spec: the browser suite's server has no database, so no product is chosen there. The browser R1 case opens the real gates view and the real form. | `integration-real-code` | The link-following step is covered by Node T47 only, not in a browser |

---

## Source Issue Closure

No source issue. The story superseded part of `gac-s11` (now gac-s11a and gac-s11b); the pull request body has no `Fixes #N` line.

---

## Scope Deviations

1. **Review-added tests.** The independent review ran 67 mutations (61 on the Node test, 6 CSS on the browser spec): 50 were killed by the builder's tests and 14 survived; the 14 survivors were killed by 8 tests added in the review (R1 to R8 in the Node file, taking it from 64 to 72 tests). Three mutants are equivalent (M33, B2, B4). No source file was changed by the review.
2. **First CI run failed the browser suite's coverage ratchet.** Function coverage was 44.36% against a floor of 44.46%, because the spec only checked layout through `page.route` and exercised none of the new handlers. It was fixed by seven real-route browser cases (R1 to R7 in the spec; 12 cases in all). This is a test added after the plan.
3. **A stale scope test also had to be fixed, in its own pull request.** `check-gac-s8b-model-runner` T13 asserted that `src/web-ui/server.js` is unchanged against master, which the two new routes necessarily break. It was fixed in PR 1234 (https://github.com/heymishy/skills-repo/pull/1234, merged; its title also removes the stale scope check gac-s18c T55). The pull request body noted the failure would show until that merged.
4. **Not proved by any run.** Real sockets (T29 and T30 use fake streams; the review's raw loopback probes used the router in test mode with a fake in-memory database); the real GitHub reader (the repository read is a test double; the real resolver, cache and per person check ran); and the owner's manual 768 pixel review.
5. **Low findings accepted, still open as known behaviour.** L1: a body over 65536 bytes sent at full speed over a raw loopback socket can get a connection reset instead of the 413, because the server closes with unread bytes still arriving; a paced client sees the 413 with `Connection: close` and `no-store`, and nothing is read as a proposal. A short drain before closing would remove it; the criteria do not require it. L2: a body that never ends keeps the request open until Node's request timeout, as with every form using the shared CSRF reader; the held bytes are capped at 65536. L3: the shared `csrfGuard`'s 403 has no `no-store` header (it echoes nothing; that file is out of scope). L4 (fixed): test gaps closed by R1 to R8.
6. **Shared modules.** `src/web-ui/modules/gates-proposal.js` and `src/web-ui/modules/gates-check-rows.js` are reused by gac-s11b and gac-s18d, so a change to them affects those stories.

## Test Plan Coverage

**Tests from plan implemented:** the plan listed 65 tests (T1 to T51, N1, N2, E1 to E5, H1 to H7). Built: the Node file holds 72 tests (the plan's tests plus extra unit and wiring tests U1 to U3 and W1, and the review's R1 to R8), and the browser spec holds 12 cases (E1 to E5 and R1 to R7). The Node count is the number of `test(` calls in `tests/check-gac-s11a-rule-check.js` on master and agrees with the review's "72 passed"; the browser count is the number of cases in the spec on master. `testPlan.totalTests` in state should be set to the built count: 72 Node plus 12 browser = 84.
**Tests passing:** 72 of 72 Node (2.5 s alone in the review, Windows); the 5 original browser cases passed on Windows in the review (9.4 s); the 12 browser cases ran in CI's "Core browser tests" check, which passed (see below). I did not run the tests myself for this record.
**Red-first:** before the build, 3 passed (hygiene controls) and 61 failed; the browser spec could not load before the shared module existed.
**Independent review:** PASS WITH FINDINGS (a separate agent): no high or medium finding, four low findings (L1 to L4 above). 67 mutations: 50 killed by the builder's tests, 14 survivors killed by the 8 added tests, 3 equivalent.
**Linux check:** WSL, node 20, on the branch merged with current master: gac-s11a 72, gates view 50, gates settings 53, capability matrix 8, check list 56, gate list OK. (From the pull request body.)
**Full suite in a disposable clone** (branch and gac-s18e merged with master): 973 files, 4 failed: `check-pcr-s1-test-runner`, `check-p3.5-validate-trace` and `check-rb-s3-harness-agnostic-instructions` (known load related timing tests), and `check-gac-s8b-model-runner` T13 (stale scope check, fixed by PR 1234). None in this story's files.
**CI on the pull request (`gh pr checks 1235`, read after the merge):** all nine listed checks pass: Core browser tests, Cross-tenant isolation spec (20x repeat), Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A E2E (staging), Scenario B E2E (staging), Validate traceability chain, Watermark gate. The first run failed as described under Scope Deviations; the list above is the final state.
**Not run:** a real GitHub read of an organisation's rule file (the owner or a person with a staging repository must run it); the manual 768 pixel review (the owner); a real socket test of the 413 path.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Performance: no network call for the proposal; in force column reuses the gates view's 1700 ms resolver call | ✅ | N1 (a 10240 byte proposal with ten added entries read and rendered in under 200 ms); H4 (no new module makes a network call). |
| Security: read only, CSRF guard, tenant isolation, escaped, size bounded, `no-store` | ✅ with accepted findings | AC5, AC7, AC8; body bounded at 65536 bytes counted by the handler itself, answered 413 before the CSRF check; text bounded by the reader at 10240 bytes. Open: L1, L2, L3. |
| Accessibility: labelled text area, heading hierarchy, states in words | ✅ at the string level | N2 (heading levels, header cells with `scope`, words not colour); no assistive technology run was done. |
| Audit: none by the platform | ✅ | T44, T45: nothing logged or written; the pull request is the record. |

## Metric Signals

No metric signal is recorded for this story. It is meant to move Metric 5 (organisations use the configurability) and the Tier 3 metric (no edit takes effect below a platform floor), but no usage has been measured and none is claimed.

## Follow-ups

- The owner's manual 768 pixel review of the form and the result page is still to do.
- Optional: a short drain before closing the connection on an oversize body (L1); not required by the criteria.
- A real GitHub read of a proposal compared with a real rule file in force, by a person with a staging repository.
