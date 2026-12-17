# Review Report: Apply the organisation's effective settings on the web, the command line and continuous integration, and show them beside the platform's — Run 2

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F — applies at test plan (the story edits `routes/journey.js`; run `node scripts/check-journey-fixture-usage.js` on any journey.js test then) / G, H — N/A
**Outcome:** FAIL

## Review diff against run 1

| Run 1 finding | Status in run 2 |
|---|---|
| 1-H1 four call sites | Resolved for the four named; a fifth exists (2-M1). Per-site tests are specified (AC1 to AC6). |
| 1-H2 surfaces disagree, CI | Version per surface stated (web default branch, command line working copy, CI base branch). Resolved, but the CI rule introduces a deadlock (2-H1). Partly resolved. |
| 1-H3 view source | Resolved in principle (current settings from the cache plus last recorded hash); the hash lookup has no query to run on (2-M3). Partly resolved. |
| 1-M1 modes overclaim | Resolved (title, "What a mode does where", AC10). |
| 1-M2 refused wording | Resolved, but it now cites a refusal in gac-s10b that does not match production (2-M7). |
| 1-M3 same reason | Resolved (AC3). |
| 1-M4 unreadable in view | Resolved (AC13). |
| 1-M5 NFR | Resolved. |
| 1-M6 lock-out | Resolved (AC20). |
| 1-M7 design | Resolved; the visual test has no seam in test mode (2-M4). Partly resolved. |
| 1-M8 dependants | Resolved. |
| 1-L1 to 1-L6 | Resolved. |

## HIGH findings

- **[2-H1]** C / E — AC6 creates a deadlock for the organisation and the platform: "Given a base branch exists but its file cannot be read, then the gate fails closed ... Given the base branch file is malformed, then the gate fails closed". The CI gate judges a pull request by the base branch file. Scenario: a malformed `governance/tenant-rules.json` is merged to the default branch (the CI gate that would have caught it judged the pull request by the older, valid base; a typo merged after review). Every later pull request now fails the assurance gate, including the pull request that fixes the file, because that pull request is judged by the malformed base. The only way out is an administrator bypassing a required check, which is exactly the weakening the story exists to prevent, and no escape is stated. The same holds when the base read fails for a transient reason (a missing `origin/<base>` ref): every pull request in the repository fails with no way to retry except re-running. Fix: define the repair rule in the story and test it: when the base file is malformed, judge the pull request by the head file if and only if the head file is valid (a malformed base holds no valid rules, so a valid head cannot weaken anything), and fail otherwise; distinguish "base ref unavailable" (retry, fail the job with a message saying to re-run) from "base file malformed". Add an AC for the repair pull request.

## MEDIUM findings

- **[2-M1]** C / E — A fifth `validate()` call site and an unnamed entry point. `bin/skills` has `skills validate <artefact-path> <gate-name>` (about line 36) calling `validate(artefactPath, gateName, repoRoot)` with no settings, which silently applies the platform values to any gate, and `skills validate --story <slug> --ci` (about line 24) calls `checkHGates(storySlug, repoRoot)` with a fixed signature that cannot receive the base branch reader. Neither `bin/skills` nor the `checkHGates` signature change is named as a touchpoint. Fix: add `bin/skills` to the contract, give `checkHGates` the reader parameter, and either route `skills validate <path> <gate>` through the same loader (fail closed on a malformed file) or state it is out of scope and prints that it judged by platform values.
- **[2-M2]** E — Neither gac-s10b nor this story names `governance/check-list.json` and the check-gate-list test as touchpoints. The list cites `src/web-ui/routes/journey.js` (14 entries, including line 2807 for the second validate call) and `src/enforcement/cli-gate-advance.js` line 217; this story edits both files. `src/enforcement/check-list.js` fails when a cited line has moved or no longer quotes the text, and `tests/check-gac-s4-web-check-results.js` (line 935) and `tests/check-gac-s1-check-list.js` run `scripts/check-gate-list.js`. The entries' notes (line 176 and siblings) also describe web enforcement as warn-only with no organisation values and CI as `enforced: false` for the definition of ready checks; after this story CI applies the file. Name them and require the list to be updated.
- **[2-M3]** C — AC18 and "The view's source": "the hash of the most recent recorded result for that product". `gate_check_results` has no product column and its store offers only `select(tenantId, featureSlug)`; a product has many features. The query is not named and gac-s10b adds no column. Either record `product_id` in gac-s10b's migration or name the feature-to-product lookup and a new store method, and add it to the contract.
- **[2-M4]** C — AC22 (the Playwright spec) cannot reach an organisation column in test mode: in `NODE_ENV=test` no reader is wired and gac-s10b defines `not-read-test-mode` only for the confirm path, so the view's behaviour with no reader is undefined and the spec has no way to serve an organisation file. State the view's test-mode behaviour and how the e2e harness supplies a test reader (the same fixture as AC3).
- **[2-M5]** C — The command line surface is under-specified in three ways. (a) AC12 says the command line "fails closed" on a malformed or unreadable file but not for which gates: `cli-gate-advance.js` runs seven gates, only `definition-complete` and `definition-of-ready` use thresholds, and refusing `branch-complete` or `definition-of-done` for a rule file they never read is an unexplained block. Say which gates read the file. (b) The command line is advisory for the organisation's own rules: deleting or reverting the file in the working copy gives platform values (AC11), `definition-complete` is judged nowhere in CI (CI runs only the definition of ready checks through `checkHGates`), so a stricter organisation minimum at definition can be bypassed locally. The story should say so plainly rather than claim "our rules are real ... wherever the validators run". (c) AC2 and AC5 assert on the command line but the CLI path `gate-advance` runs `checkGateSequencing` first; the fixture must satisfy it or the test fails for the wrong reason.
- **[2-M6]** C — `context` is already a truthiness flag for `branch-complete` (see gac-s10a 2-M1). Passing `{ settings }` from `cli-gate-advance.js` for all gates breaks that gate's artefact checks. Add an AC that `branch-complete` is unchanged when settings are supplied.
- **[2-M7]** C — Contradiction with production. "What refused means on the web" and AC13 depend on gac-s10b refusing "before it is marked complete (HTTP 502)". In production the stage is already completed in `skills.js` before gate-confirm (see gac-s10b 2-H1), so the text "gac-s10b refuses it before it is marked complete" and AC13's "stage confirmations ... are refused" must say "the move on to the next stage is refused". Align both stories to one wording after the gac-s10b decision.
- **[2-M8]** C — The `floors-unreadable` and `modes-unreadable` notices from gac-s10a are never shown or recorded: no AC in this story or gac-s10b. A corrupt `governance/platform-floors.json` makes every surface silently judge by the last resort numbers (3 and 3) and the view says nothing. Add an AC: the view shows a platform fault notice, and `applied_settings` records the notice kind. Also "the web takes the stage's mode from the effective settings instead of reading only `check-modes.json`, ... the fail closed rule is kept" leaves two readers (`readCheckModes` in `gate-check-results.js` and `loadPlatformFloors`) with their own fail-closed results; state that `readCheckModes` is the only reader and `loadPlatformFloors` calls it, or the reverse.
- **[2-M9]** C — AC1 at the web definition stage. The web saves the definition artefact as one consolidated file (`computeArtefactSavePath` in `skills.js` returns `artefacts/<slug>/definition.md`; only test-plan and definition-of-ready are story-scoped) and `checkDefinitionComplete` counts every `**ACn:**` marker in the file given. For a feature with several stories a raised minimum of 4 is met by the total, so on the web the organisation's definition threshold almost never fails, while AC1's one-story fixture passes. Verify against a real consolidated definition artefact, and either state the limit, or add an AC using a multi-story consolidated fixture with the expected outcome.
- **[2-M10]** C — Compound ACs and size. AC6 has four scenarios; AC9, AC10, AC11, AC12, AC13, AC18, AC20 and AC23 each have two or three; AC20 has three independent notices. With 23 ACs, four call sites, three surfaces, web modes, a view and a visual test, this is not buildable and reviewable in one pass. See the sizing answer in the summary.

## LOW findings

- **[2-L1]** C — AC3's "both name the number 4" is a third assertion on top of equality; keep, but list it as part of the same equality.
- **[2-L2]** C — AC21 says "frozen verdict fixture ... still matches on both surfaces", but gac-s10a's fixture (see 2-M3 there) is keyed on stories; reuse only after that is fixed.
- **[2-L3]** C — AC6's CI scenarios require `GITHUB_BASE_REF`; it is unset on `push`, as the story says; also `assurance-gate.yml` checks out `github.head_ref` with `fetch-depth: 0`, so `origin/<base>` exists. State that the workflow sets nothing new.
- **[2-L4]** C — The "no way to see which of two versions was judged" case: a pull request check prints the base file hash? AC11 prints path and hash for the command line; add the same line for CI.
- **[2-L5]** D — gac-s18 and gac-s19 (placeholders) do not contradict gac-s10a to gac-s10c: gac-s18 reuses the reader and result store, gac-s19 needs text, hash and schema version, which gac-s10b's cache keeps. gac-s18's added-check mode and gac-s19's grantee cold-cache remain open and are marked so.

## SCORE

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 3 | PASS at the threshold (claims in the user story exceed what the command line and CI do, 2-M5) |
| AC quality | 2 | FAIL (compound ACs, the CI repair gap, AC1 not effective on a consolidated artefact, undefined test-mode view) |
| Completeness | 3 | PASS at the threshold (touchpoints missing: `bin/skills`, check-list, store query) |

Category E: ADR-012 and ADR-013 respected; MC-SEC-01, product constraints 2 and 5 cited; design track set; warn then block respected.

## VERDICT

FAIL — one HIGH: a malformed base-branch rule file locks every pull request, including the one that repairs it, with no stated escape. Also ten MEDIUM findings; the story is too large and should be split before /test-plan (see summary). Not ready for /test-plan.
