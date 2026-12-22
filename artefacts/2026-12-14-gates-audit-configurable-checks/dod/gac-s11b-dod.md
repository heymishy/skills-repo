# Definition of Done: proposed pull requests and approvers on the gates view, read from GitHub, display only (gac-s11b)

**PR:** https://github.com/heymishy/skills-repo/pull/1240 | **Merged:** 2026-12-22 04:54 UTC (merge commit 74d2edca2)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s11b-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s11b-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for. The gates view now shows the open pull requests that change an organisation's rule file, who approved each as GitHub records it, and the newest merged change, all read with the signed-in person's own token. This is display only: the platform enforces nothing and makes no write call to GitHub of any kind (both queries start with `query(`, and the single transport is one POST to GitHub's GraphQL address). The organisation's own required-reviewer settings do the enforcing.

The deviations are listed under Scope Deviations: tests were added after the plan (during the build and by the independent review), one review finding (F1, the missing cache size cap) and two others (F2, F4) were fixed inside the same pull request, an already merged browser spec of gac-s11a was edited, and several things could not be run (see Test Plan Coverage and Follow-ups).

---

## AC Coverage

Layer: ACs (Acceptance Criteria) 1 to 10 are asserted by the plain Node story file `tests/check-gac-s11b-proposed-changes.js` (92 passing on master after the merge); AC11 is asserted by the browser spec `tests/e2e/gac-s11b-proposed-changes.spec.js`. Test numbers are the plan's (T for a numbered Node test, E for a browser test) as the independent review's own coverage line maps them; where the review gives only a range, the range is given. The reviewer's added tests R1 to R12 and the later F1 and F4 tests strengthen several rows and are named in the Deviation column where they apply.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: a block `Proposed changes (not in force)` lists each open pull request that changes the rule file with number, title, author, draft or open state, approvers and people who asked for changes, each marked `proposed, not in force`, by the newest-review rule. Passes (T2 to T14; review reports the rule killed by T4 to T9 and R4). | `integration-real-code` | R4 added by the review: a review tie decided the wrong way survived the original tests |
| AC2 | ✅ | Criterion: the settings a pull request would change are shown beside what is in force with the sentence that it applies only after the merge, and a pull request that deletes the file says `this pull request removes the rule file`. Passes (T15 to T20). | `integration-real-code` | None |
| AC3 | ✅ | Criterion: the newest merged change shows who merged and who approved it; the exact owner wording `merged by the person who proposed it, with no approval recorded` when the author is the merger and nobody approved; `unknown` for a person GitHub no longer names; `changed by a direct commit; no pull request is recorded` when there is no pull request. Passes (T21 to T27; the wording is killed by T22 to T25 and the mutations of it are all killed). | `integration-real-code` | None |
| AC4 | ✅ | Criterion: the view says whether the hash of the file as the newest merged change left it is the hash in force, with both hashes. Passes (T28 to T31). | `integration-real-code` | F4 fixed in this pull request: a malformed commit id on the newest merged change used to read `removed the rule file`; it now reads `The newest change could not be read`, pinned by a test added after the plan |
| AC5 | ✅ | Criterion: when GitHub cannot be reached, the repository is not readable by this person or the token has no access, the block says proposed changes could not be read with a fixed reason in words, the rest of the page is unchanged and no stale list is shown as current. Passes (T32 to T39b; the 1.5 second deadline and the 1.7 second hang guard are killed by T39b and T58). | `integration-real-code` | T39b is not in the plan (added in the build); R5 and R6 added by the review for the error classes and the fixed class list |
| AC6 | ✅ | Criterion: one read per person per product per 5 minutes with the age shown; a different person makes their own read; a failed read is never cached. Passes (T40 to T46, with T43, T50, R10 and R11 for the per-person key). | `integration-real-code` | F1 fixed in this pull request: the review found the cache had no size cap; a hard cap of 200 entries was added (expired entries dropped first, then the oldest), pinned by a test added after the plan. R7, R10 and R11 added by the review. Accepted low finding F3: a person who loses access can still see their cached list for up to 5 minutes, as this criterion specifies |
| AC7 | ✅ | Criterion: no repository means no read and no block; every rule file state still shows the block; another organisation's product is the view's existing 404 with nothing read. Passes (T47 to T52). | `integration-real-code` | None |
| AC8 | ✅ | Criterion: the adapter throws when unwired, the production server wires the real implementation in `tenant-rules-wiring.js`, and a test through the real shaping code shows two pull requests with different approvers returned as two different rows. Passes (T53 to T58; T56 is the differentiating test, T55 reads the real `server.js` source and asserts the call is inside the production-only block). | `integration-real-code` | None |
| AC9 | ✅ | Criterion: titles, logins, file text and rejection values are escaped everywhere, nothing from GitHub is logged, a title is cut to 120 characters and at most 10 rows are listed with a line saying how many more exist. Passes (T59 to T65). | `integration-real-code` | R8 and R9 added by the review: control characters, the login cut and the merged date escaping survived the original tests |
| AC10 | ✅ | Criterion: a pull request with more than 100 changed files, none of the first 100 being the rule file, makes the view say that only the first 100 files were checked. Passes (T66, T67). | `integration-real-code` | None |
| AC11 | ✅ | Criterion: at widths of 320, 767, 768 and 1024 pixels the block with ten long rows overflows nowhere and follows `DESIGN.md` (stacked at 768 pixels and below, a table above). Passes in the browser spec (E1 to E5 geometry cases, 9 cases in the file in all). Classified at definition of ready as an automated visual test. | `e2e-browser` | Run on Windows with Playwright by the reviewer and the builder, and on the pull request by the continuous integration (CI) browser checks (see Test Plan Coverage); no Linux browser run beyond CI |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Tests added after the plan.** The plan listed T1 to T67 plus N1 to N3 (non-functional) and H1 to H7 (hygiene), 77 in all; the builder's file had 78 (T39b was added during the build for the 1.7 second hang guard). The independent review added 12 (R1 to R12) and the fixes added two more (the cache cap for F1 and the malformed commit id for F4), giving 92. The browser spec has 9 cases, not the plan's five (E1 to E5): the plan's five are geometry cases, and four more (R1 to R4 in the spec) call the real route so the browser suite's coverage ratchet sees the new server code.
2. **An already merged spec was edited.** `tests/e2e/gac-s11a-rule-check.spec.js` is part of the already merged story gac-s11a. The independent review found the cause of a parallel-run race in it (F2): the seeded product's id in the fake test database is not a UUID (`fake-product-1`), the check form embeds it as a hidden field, and the route answers 404 for a non-UUID id. The review reported it without editing; the fix was made in this pull request, in that spec's `submit()` helper (it removes the hidden product field before posting; no route change). Verified by running a seeding spec first, with one worker and with default workers (13 and 22 passed). The fault can occur only in the full local browser job (default workers, `continue-on-error`); the required core job runs with one worker.
3. **Review findings fixed inside the pull request:** F1 (medium, cache size cap of 200), F2 (medium, above) and F4 (low, malformed commit id wording). The review record `review/gac-s11b-implementation-review.md` still lists F1 and F4 as open because it was written before the fixes; the pull request body states they were fixed here and the two tests exist in the file.
4. **No source files outside the contract were edited** other than the one spec in item 2. Not edited: `tenant-rules.js`, `artefact-fetcher.js`, `tenant-rules-reader.js`, `tenant-rules-cache.js`, `governance/check-list.json`, `playwright.config.js`.

## Test Plan Coverage

**Tests from plan implemented:** the plan lists 77 Node tests (T1 to T67, N1 to N3, H1 to H7) and 5 browser cases (E1 to E5). Built: 78 Node tests by the builder, 92 after the review and the two fixes; 9 browser cases. The count of 77 is derived from the plan's own lists by this assessment, not stated in the plan.
**Tests passing:** 92 of 92 in `tests/check-gac-s11b-proposed-changes.js`, run alone on master after the merge (about 7 seconds on this Windows machine); the browser spec's 9 cases passed for the reviewer (13.8 seconds). `testPlan.totalTests` in the pipeline state should be set to the built count, 92 (Node) plus 9 (browser) as the owner prefers to count; the Node file alone is 92.

**Red-first:** 0 passed, 78 failed before the build, with the browser spec failing at load. The three review fixes were each made red first (per the pull request body).
**Independent review:** PASS WITH FINDINGS, no high finding. 61 mutations tried: 45 killed by the builder's tests, 15 survived and are now killed by the 12 added tests R1 to R12 (16 counting the one only killed after an added test, per the review's summary), and one equivalent mutant (M61, a route token replaced by an unset environment variable, which cannot be killed). Findings: F1 and F2 (medium, fixed in this pull request), F3 and F5 (low, accepted), F4 (low, fixed), F6 (low, fixed by R1 to R12), F7 (low, accepted, a `workspace/journeys` folder left by an unrelated spec).
**Linux check:** WSL, node 20, branch merged with current master: gac-s11b 92, gac-s11a 72, gates view 50, gates states 37, capability matrix 8, check list 56, gate list OK.
**Full suite in a disposable clone merged with master:** 975 files, 3 failed: `check-pcr-s1-test-runner`, `check-rb-s3-harness-agnostic-instructions` and `check-p3.5-validate-trace`, all known load-related timing tests, none in this story's files.
**Continuous integration on the pull request (`gh pr checks 1240`):** nine checks listed, all passing: Core browser tests, Cross-tenant isolation spec (20 repeats), Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A end to end (staging), Scenario B end to end (staging), Validate traceability chain, and the Watermark gate.
**Re-run on master by this assessment:** `tests/check-gac-s11b-proposed-changes.js` 92 passed, 0 failed.

**Not run, and who must run it:**
- Manual scenario 9 of the verification script: the signed-in person's real token against GitHub's GraphQL endpoint. Not run by any agent (no real token was used by rule); the owner runs it after the merge. The tests use only the recorded read-only shapes in `reference/gac-s11b-github-response-shapes.md`, so a difference in the real answer is not covered.
- A private repository with an organisation approval restriction on third-party applications: covered only by the recorded shapes. The owner must try it on a real restricted repository.
- GitHub's real rate limit, and the real size and time of an answer with 100 reviews and 100 files per pull request: not run. The owner observes it in use.
- A Linux browser run beyond what CI ran: the reviewer and builder ran Playwright on Windows only; the WSL run covered the Node files, not the browser spec.
- The 768 pixel manual layout review: not applicable as AC11 is automated; no manual review was done and none is required by the contract.
- The full `npm test` in the working checkout: forbidden to agents; the disposable clone run above stands in for it.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Performance: no page waits more than the 1500 ms read deadline; one read per person per product per 5 minutes | ✅ | A 1.5 second absolute deadline across both requests plus a 1.7 second hang guard (T39b, T58); the read starts before the rule file read so a cold page waits for the slower, not the sum (N1); a cold read of ten pull requests of 100 files and 100 reviews each is shaped well under 500 ms (N2); the cache is covered by T40 to T46. |
| Security: read only, the person's own token only, never logged or placed in a key, tenant isolation, escaped text | ✅ | Both queries start with `query(` and the one transport is a POST to the GraphQL address (T57, H1); only `req.session.accessToken` is read (H5); the token is in no cache key, cache value, error, result or page (R1, T46, T52); the cache key is organisation, product and login (JSON of the three); two organisations tested (T49, T50); all GitHub text escaped and control characters stripped (T59, R8). |
| Accessibility: WCAG 2.1 AA (Web Content Accessibility Guidelines version 2.1 level AA), states as words | ✅ | N3: tables have header cells with `scope`, heading levels do not skip, states are words. No assistive technology review was done. |
| Audit: the record is GitHub's; the view shows the hash in force and the hash of the merged file | ✅ | AC4 (T28 to T31). |
| Memory: the cache is bounded | ✅ | Hard cap of 200 entries added after the review's finding F1 (the cache had no size cap). |

## Metric Signals

Metric 5 (tenants use the configurability) and Metric 2 (the diagram matches what actually runs) are the linked metrics. No measured value moves at merge: the view only shows proposed changes and approvers once the organisation uses pull requests for its rule file, and no tenant usage figure has been recorded yet. No metric signal is recorded by this assessment.

## Follow-ups

- Owner: run manual scenario 9 of `verification-scripts/gac-s11b-verification.md` with a real signed-in token against a real repository, and record the result.
- Owner: try a private repository with an organisation approval restriction, and note what GitHub answers.
- Accepted low findings: F3 (a person who loses access can still see their cached list for up to 5 minutes, as AC6 specifies; the cache is not re-validated) and F5 (failed reads are never cached, so a rate-limited GitHub is asked again, two requests, on every page view; no de-duplication of two simultaneous page views by one person). F7 (a `workspace/journeys` folder left by an unrelated browser spec) is not caused by this story.
- Open for downstream: gac-s12 shares the display; the review record's F1 and F4 lines should be read as fixed (see Scope Deviations, item 3).
