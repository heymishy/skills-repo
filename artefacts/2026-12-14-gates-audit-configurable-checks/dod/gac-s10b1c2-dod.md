# Definition of Done: Deliver the refusal to the board and the journey page without a database pool, and wire the real reader for two tenants (gac-s10b1c2)

**PR:** https://github.com/heymishy/skills-repo/pull/1210 | **Merged:** 2026-12-19 (merge commit 254dfcc8590bf4fc38b4b5d7dd5b13b8416064c0)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1c2.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1c2-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10b1c2-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md` (every section of that template is present below)
**Date:** 2026-12-19

**Outcome:** COMPLETE WITH DEVIATIONS

**RELEASE RULE (read first): `releaseReady` is recorded as `false` for this story as well, deliberately.** This story completes the release pair with gac-s10b1c1: the real rule file reader is now wired, so the refusals are live and the refusal reaches the board and the journey page. That removes the reason gac-s10b1c1 was held. Two things still argue for holding the pair together rather than marking this story true on its own. First, the real GitHub cases (an empty repository, an organisation approval or single sign-on restriction on the person's token, rate limits) have not been exercised; the browser check below used a fake GitHub server, not real GitHub, and the manual smoke step in the story's verification script is still open. Second, gac-s10b1c1's `releaseReady` is the owner's decision and is still pending (currently `false`); setting this story true while that one is false would describe a release that cannot be made. The owner should set both to true together once the smoke step has been done (or the risk accepted). The story's release order also says gac-s10c1a follows promptly or ships with it.

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. I re-ran `tests/check-gac-s10b1c2-relay-wiring.js` on merged master: 33 passed, 0 failed. I also re-ran `tests/check-gac-s10b1c1-confirm-refusal.js` on merged master: 69 passed, 0 failed, and `node scripts/check-gate-list.js`: OK, 124 entries match the sources. The tests drive the real relay in `src/web-ui/routes/products.js`, the real handler in `src/web-ui/routes/journey.js` and the real adapters through a local fake GitHub server in a child process. A driven Chrome check was also made against the real application with a fake GitHub server (described under Test Plan Coverage): it is real browser evidence, but not real GitHub, so no criterion is tagged `production-observed`. The test names are those printed by the test file.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: a board Advance with a connected repository and a valid file, relay run with no pool argument and `getDbPool()` wired, succeeds. Tests I1 and I2 (the second with `DATABASE_URL` set) pass on merged master. | `integration-real-code` | None |
| AC2 | ✅ | Criterion: local mode (no pool, `DATABASE_URL` unset) gives `no-repository` and the advance proceeds with no exception. Test I3 passes on merged master. | `integration-real-code` | None |
| AC3 | ✅ | Criterion: each refusal (malformed 422, `repository-not-visible` 502, `timeout` 504, `not-a-file` 422, `lookup-failed` 503) keeps its status and the body has `reason` equal to the full message. Tests I4 to I8 (one row each) pass; I9 shows a refusal with no message is not passed through; I10 shows the other relay branches are unchanged. The independent review ran 12 mutations and all were caught. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: the board script `_kbAdvanceErrorMessage`, run with `vm`, shows the `reason` text and not "Advance failed." Test U1 (all five messages) and the negative control U2 (a body with no `reason` does show "Advance failed.") pass. `kanban-view.js` is unchanged, as the story says. In the driven Chrome check the full sentence appeared in the board alert for a malformed file. | `integration-real-code` and driven browser check against a fake GitHub server | None |
| AC5 | ✅ | Criterion: a refusal answered to `Accept: text/html` from the journey form is a titled page with the escaped message and a back link, sent with the refusal's status. Tests I11 (malformed, 422), I12 (unreadable repository, 502), I13 (message escaped), I14 (a scripted caller still gets JSON; a page request with no pool works) and N2 (titled, back link, reading order) pass. In the driven Chrome check the journey confirm showed a titled "Rule file refused" page. | `integration-real-code` and driven browser check against a fake GitHub server | None |
| AC6 | ✅ | Criterion: with `wireTenantRulesReader()` and a fake GitHub server serving different files for two owner and repository pairs, two tenants each get their own different effective settings through the real adapter, in a child process. Tests I15 (different settings), I16 (each request carries only its own organisation's token), I17 (a second person of the same tenant is checked through the real root listing, once, with their own token), I18 (an invisible repository is refused 502 `repository-not-visible`) and I19 (the real network is never reached; the fake saw only the expected paths) pass. This asserts behaviour of the wired implementation, not only that a function was assigned (injectable adapter rule D37 part 4). A valid file also advanced a card from discovery to benefit-metric in the driven Chrome check. | `integration-real-code` and driven browser check against a fake GitHub server | None |
| AC7 | ✅ | Criterion: a source scan of `server.js` finds `wireTenantRulesReader()` called under the `NODE_ENV !== 'test'` branch. Test U3 passes, and U4 is a negative control (the scan fails for a call outside any branch and for a call inside the test branch). The real call at start-up in a non-test process is proven only by the source scan; the driven browser check ran the application outside test mode and the refusals reached the page, which confirms the wiring ran. | `unit` (source scan) and driven browser check | None |
| AC8 | ✅ | Criterion: the unwired `readTenantRulesFile` and `checkRepositoryReadable` each throw their stated message. Tests U5 and U6 pass. | `unit` | None |
| AC9 | ✅ | Criterion (a guard): `node scripts/check-gate-list.js` and the tests that run it pass with `governance/check-list.json` updated. Tests I20 to I24 pass, with negative control I22 (one blank line at the top of `journey.js` makes at least one entry fail). I re-ran `node scripts/check-gate-list.js` on merged master: OK, 124 entries match the sources. 14 entries were re-pointed from `journey.js` line 2879 to 2896 (the merge also touched `products.js` citations). | `integration-real-code` | None |

**A deviation is any difference between implemented behaviour and the AC.** None found. The outcome is "with deviations" only because of the release reservation above and the open real-GitHub smoke step, which is a verification gap the story itself keeps out of its acceptance criteria, not a difference from an AC.

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

None. The merge touched the contract files: `src/web-ui/routes/products.js` (the relay passes the refusal body through), `src/web-ui/routes/journey.js` (the HTML refusal page), `src/web-ui/modules/tenant-rules-wiring.js` (new, `wireTenantRulesReader`), `src/web-ui/server.js` (the call under the non-test branch), `governance/check-list.json`, the story test file, the implementation plan and the implementation review record. `kanban-view.js` was not edited, as stated. Not done, as the story's out of scope says: the handler and messages (gac-s10b1c1), resolving and caching (gac-s10b1a, gac-s10b1b), recording and the view (gac-s10b2a, gac-s10b2b), and the manual smoke step against real GitHub.

---

## Test Plan Coverage

**Tests from plan implemented:** 33 / 33
**Tests passing in CI:** the merged pull request's checks passed, with one known flake on the first Scenario A end-to-end run: `dsh-s4-resume-conversation-survives-restart` (a chat-panel timing flake, already known) failed once and passed on re-run with no code change. The independent review's run of the full suite in a disposable clone: 950 files, 1 failed: `check-pcr-s1-test-runner`, a known timing flake that passes alone. I did not re-run the full suite after the merge; I re-ran the two story test files and the gate-list script (above), all passing.

| Test group | Implemented | Passing | Notes |
|------------|-------------|---------|-------|
| U1 to U6 (AC4, AC7, AC8) | ✅ | ✅ | Includes two negative controls (U2, U4) |
| I1 to I24 (AC1 to AC3, AC5, AC6, AC9) | ✅ | ✅ | Includes negative control I22; I25 is a hygiene check |
| N1, N2 (non-functional) | ✅ | ✅ | Token never exposed and output escaped; titled page with a back link |

**Driven browser check (real application, fake GitHub server):** a malformed rule file gave a titled "Rule file refused" page on the journey confirm and the full sentence in the board alert; a valid file advanced a card from discovery to benefit-metric. This was seeded with a local fake GitHub server standing in for the organisation's repository. It confirms the relay, page, script and wiring in a real browser; it does not confirm behaviour against real GitHub.

**Gaps (tests not implemented):** None against the plan. Unconfirmed by nature: any real GitHub read (an empty repository, an organisation approval or single sign-on restriction, rate limits), which remain a manual smoke step.

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Performance: no addition beyond gac-s10b1c1 | ✅ | No timing change; no new reads on the happy path beyond the wired reader |
| Security: the relay and page escape and never expose a token; tenant isolation through the real adapter | ✅ | N1, I13, I16, I17 |
| Accessibility: titled page with a back link | ✅ | N2, and the driven check showed the titled page |
| Audit: not applicable here | ✅ | Logging is gac-s10b1c1 |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 2 (the diagram matches what actually runs) | ✅ | Once the story is released and a real confirmation reads a real file | The path now runs end to end against a fake server; no real read has happened |
| Metric 5 (tenants use the configurability) | ✅ | After gac-s10c1a makes the file change a verdict | Nothing changes a verdict yet |
| Tier 3 metric (no edit takes effect below a platform floor) | ✅ | After gac-s10c1a | Refusal on a malformed file is the fail closed half; the floor itself is later |

---

## Outcome

**COMPLETE WITH DEVIATIONS** (all 9 ACs satisfied, no AC deviation; "with deviations" because release is held until the real GitHub smoke step is done and the owner decides gac-s10b1c1's `releaseReady`).

**Follow-up actions:**
- Do the manual smoke step against real GitHub (root listing and file read for a real product repository, including an empty repository and an organisation with approval or single sign-on restrictions) before release (owner: the delivery lead).
- The owner decides `releaseReady` for gac-s10b1c1 (currently `false`) and this story (recorded `false`); set both true together.
- One LOW finding at review (a surviving mutation, a test gap) was closed before merge; no open findings.
- The known flakes (`dsh-s4-resume-conversation-survives-restart`, `check-pcr-s1-test-runner`) are not regressions.

---

## DoD Observations

1. The chat-panel end-to-end flake `dsh-s4-resume-conversation-survives-restart` failed on this pull request's first run and passed on re-run with no code change, a repeat of an already known flake.
2. `hasDesignSystemTrack` was held as the string "true" on this story's pipeline-state entry (DoR item E5); it is now the boolean true, so the design token check applies.
3. The 14 re-pointed entries in `governance/check-list.json` will move again when lines are added above the cited calls; the gate-list check catches this, as designed.

---

## Operator Verification Prompt

```
Review this Definition of Done artefact for gac-s10b1c2.
Check:
1. Does every AC row have a concrete evidence reference (test name, observable behaviour, or CI run)?
2. Are any ACs marked satisfied with no evidence, or deferred without a recorded trigger?
3. Does the metric signal row name a real measurement event, or just say "TBD"?
4. Are any scope deviations or follow-up actions that should block release not flagged?
5. Is the outcome verdict (COMPLETE / COMPLETE WITH DEVIATIONS / INCOMPLETE) consistent with the AC and deviation rows?
Report findings as HIGH / MEDIUM / LOW.
```
