**Superseded 2026-12-18 by gac-s10c1a and gac-s10c1b (split after review run 3; owner-approved).**

## Story: Apply an organisation's raised thresholds to the definition checks on the web and the command line

**Story ID:** gac-s10c1
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]

## User Story

As a **sceptical lead engineer**,
I want to **see my organisation's raised acceptance criteria and Given/When/Then minimums change the verdict of the definition and definition-of-ready checks on the web and on the command line**,
So that **our thresholds are real on the web, and the command line tells me plainly what it judges and that it is advisory for our own rules**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It is the point where an organisation's file first changes a verdict, at every place the two threshold checks run on the web and the command line, with the file version each surface judges stated.

## Architecture Constraints

- ADR-013 (architecture decision record 13): thresholds come only from `interpretTenantRules` (gac-s10a), through the reader of gac-s10b1 on the web and through the same function on text read from the working copy on the command line; no surface reimplements a comparison with a floor. ADR-012 (architecture decision record 12): the web file access stays behind the gac-s10b1 adapter; the command line makes no network call.
- **The settings interface.** Settings travel in the fifth parameter of `validate(artefactPath, gateName, repoRoot, context, settings)` (gac-s10a). `context` is never built for settings: the `branch-complete` gate tests `context` for truthiness, so no call site passes a settings-only `context`.
- **Which of the seven gates read the file.** `cli-gate-advance.js` runs seven gates (`discovery-approved`, `benefit-metric-active`, `definition-complete`, `test-plan-complete`, `dor-signed-off`, `branch-complete`, `definition-of-done`). Only `definition-complete` and `dor-signed-off` (definition of ready) use a threshold, so only they read the file and pass `settings`. The other five never read it and are never refused because of it, including when it is missing, unreadable or malformed.
- **Every call site of `validate()`, each named once with the file version it judges.**
  1. `runAndRecord` in `src/web-ui/modules/gate-check-results.js` (called from `src/web-ui/routes/journey.js` at about line 2788): the recorded checks. Version: the file on the product repository's default branch, read through gac-s10b1.
  2. The definition-of-ready refusal call in `src/web-ui/routes/journey.js` (about line 2807): a second, separate `validate()` call that decides whether definition of ready is refused. Same version and the same resolved settings object as site 1; the handler resolves the product's rules once per confirmation and passes that one object to both sites, so the record, the refusal and the notice cannot disagree for one input.
  3. `src/enforcement/cli-gate-advance.js` (about line 217): the command line gate-advance. Version: the file in the working copy, `<repoRoot>/governance/tenant-rules.json`.
  4. `bin/skills` `validate <artefact-path> <gate-name>` (about line 36): the command line validate. Version: the working copy file, through the same loader as site 3, failing closed on a malformed or unreadable file for the two gates above and ignoring the file for the others.
  - The fifth entry point, `checkHGates` used by `skills validate --story <slug> --ci` and by CI, belongs to gac-s10c3 (it judges the base branch file).
- **A raised value changes the decision, not only the record.** A test per site asserts the verdict that site acts on changes: the recorded result (1), the HTTP 422 refusal (2), the exit code and the untouched state file (3), the exit code (4).
- **What the command line judges, said plainly.** The command line is advisory for an organisation's own rules. It judges the working copy file, so deleting or reverting the file locally gives the platform values (the command line prints that it found no file), and `definition-complete` is judged nowhere in CI (CI runs only the definition-of-ready checks through `checkHGates`), so a stricter organisation minimum at the definition stage can be bypassed locally. The user story and title claim no more. What stops a weakened file on a shared branch is gac-s10c3 (CI judges the base branch file) for definition of ready; nothing stops it for `definition-complete`, which is accepted and stated here.
- **The command line loader.** `loadWorkingCopyRules(repoRoot)` in `src/enforcement/platform-floors.js` or a sibling module reads the working copy file as bytes and calls `interpretTenantRules`. File states: absent means platform values and a printed line; present and valid means settings, with a printed line naming the path and the hash used (so a person can compare it with the web's hash); present but unreadable (the path is a folder, or permission is denied) or malformed means the command fails closed with a non-zero exit code, an unchanged state file, no platform values substituted, and a message giving the reason (unreadable class or the gac-s10a reason text). The tests for the command line satisfy `checkGateSequencing`, which `gate-advance` runs first, so a test cannot fail for the wrong reason.
- **The consolidated definition artefact.** On the web the definition stage saves one consolidated file, `artefacts/<slug>/definition.md` (`computeArtefactSavePath` in `skills.js`); only test-plan and definition-of-ready are story-scoped. `checkDefinitionComplete` counts every `**ACn:**` marker in the file it is given. A raised acceptance criteria minimum at the definition stage on the web is therefore judged against the total count of acceptance criteria across all stories in that file, not per story. For a feature with several stories a minimum of 4 is met by the total, so on the web the organisation's definition minimum rarely fails; the per-story minimum bites at definition of ready (check H2 reads one story). This is stated, not changed.
- **Failure text.** When a check fails because a raised value applies, the web failure notice adds that the minimum is set by the organisation's rule file and states the platform minimum (for example "set by your organisation's rule file; the platform minimum is 3"). With default values the validator messages are unchanged (gac-s10a).
- The `applied_settings` rows written once this story lands carry `appliedToVerdict: true` (gac-s10b2).
- **Touchpoints named.** `src/web-ui/routes/journey.js`, `src/web-ui/modules/gate-check-results.js`, `src/enforcement/cli-gate-advance.js`, `bin/skills`, the loader; `governance/check-list.json` (14 entries citing `journey.js`, `cli-gate-advance.js` line 217, and the notes at about line 176 that describe web enforcement as warn only and without organisation values) and the tests that run `node scripts/check-gate-list.js`; `node scripts/check-journey-fixture-usage.js` for any `journey.js` test (Category F).
- Product constraints 2 (floors cannot be weakened) and 5 (files versioned and hashed); MC-SEC-01 (mandatory security constraint on unsanitised text): file-derived text in messages is escaped.

## Dependencies

- **Upstream:** gac-s10a, gac-s10b1 (and gac-s10b2 for the recorded `appliedToVerdict`)
- **Downstream:** gac-s10c2, gac-s10c4, gac-s11, gac-s13, gac-s18 (gac-s11 AC6 and gac-s13 ACs 1 and 4 also wait for the version 2 format decision, gac-s18-spike)

## Acceptance Criteria

**AC1:** Given a file raising the acceptance criteria minimum to 4, When a story with 3 acceptance criteria is confirmed at the definition stage on the web (site 1), Then the recorded check for the acceptance criteria count has result `fail` and detail `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3`.

**AC2:** Given a file raising the Given/When/Then minimum to 4 and a story that passes at 3, When definition of ready is confirmed on the web (site 1), Then the recorded check H2 has result `fail` with detail `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`.

**AC3:** Given the same file, When definition of ready is confirmed on the web (site 2), Then the response is HTTP 422 and the move on is refused.

**AC4:** Given one confirmation, When sites 1 and 2 run, Then both receive the same settings object (asserted with a spy) and the record and the refusal agree.

**AC5:** Given the raised acceptance criteria minimum in the working copy, When `gate-advance` runs `definition-complete` (site 3), Then the exit code is non-zero, the state file is not modified, and stderr contains the detail text of AC1.

**AC6:** Given the raised Given/When/Then minimum in the working copy, When `gate-advance` runs `dor-signed-off` (site 3), Then the exit code is non-zero, the state file is not modified, and stderr contains the detail text of AC2.

**AC7:** Given the raised value in the working copy, When `bin/skills validate <path> definition-of-ready` runs (site 4), Then it fails with the detail text of AC2.

**AC8:** Given one fixture file `tests/fixtures/gac-s10c-tenant-rules-raised.json` served to the web through a test reader and placed in the working copy, and one fixture story, When both surfaces judge it, Then the failing check name and detail string from the web's recorded result equal those `validate()` returns on the command line, and both name the number 4.

**AC9:** Given a consolidated `definition.md` holding two stories of three acceptance criteria each and a raised minimum of 4, When it is confirmed at the definition stage on the web, Then it passes, because the total (6) meets the minimum.

**AC10:** Given a consolidated `definition.md` holding one story of three acceptance criteria and a raised minimum of 4, When it is confirmed, Then it fails naming 4.

**AC11:** Given `branch-complete`, `discovery-approved`, `benefit-metric-active`, `test-plan-complete` and `definition-of-done` run through `gate-advance`, When the working copy file is missing, unreadable or malformed, Then each gives the same result as with no file and none is refused for the file.

**AC12:** Given `gate-advance` runs `branch-complete` with a valid file present, When it runs, Then it is called with the same `context` as before this story (the call is not given a settings-only `context`) and its result is unchanged.

**AC13:** Given no `governance/tenant-rules.json` in the working copy, When `gate-advance` runs a threshold gate, Then the platform values apply and the output says no rule file was found in this working copy and that the web judges the default branch file.

**AC14:** Given a valid file in the working copy, When `gate-advance` runs a threshold gate, Then the output names the path and the hash used, and the hash equals the gac-s10a hash of the committed bytes whether the file has LF or CRLF line endings.

**AC15:** Given the working copy path is a folder, or permission is denied, When `gate-advance` runs a threshold gate, Then it fails closed with a non-zero exit code, the state file is not modified, and the message says the rule file could not be read.

**AC16:** Given a malformed working copy file, When `gate-advance` runs a threshold gate, Then it fails closed with a non-zero exit code, the state file is not modified, no platform value is substituted, and the message gives the gac-s10a reason text.

**AC17:** Given any threshold gate on the command line, When it runs, Then the output states the version judged (the working copy) and that the command line is advisory for the organisation's own rules, and the command help text says the same.

**AC18:** Given a failure caused by a raised value on the web, When the failure notice is shown, Then it adds that the minimum is set by the organisation's rule file and states the platform minimum.

**AC19:** Given a stage confirmed on the web with an organisation file, When its rows are saved, Then `applied_settings` holds the settings that sites 1 and 2 used, with `appliedToVerdict: true`.

**AC20:** Given no organisation file anywhere, When the frozen verdict fixture `tests/fixtures/gac-s10a-old-verdicts.json` is replayed through the web (sites 1 and 2), Then every verdict equals the fixture.

**AC21:** Given no organisation file anywhere, When the same fixture is replayed through the command line (sites 3 and 4), Then every verdict equals the fixture.

**AC22:** Given the edits to `journey.js`, `cli-gate-advance.js`, `bin/skills` and `gate-check-results.js`, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` quotes, line numbers and web notes updated.

## Out of Scope

- Modes on the web (gac-s10c2), CI and the base branch file (gac-s10c3), the settings view (gac-s10c4).
- Reading the file from the repository (gac-s10b1), recording columns (gac-s10b2), the floors and parsing (gac-s10a).
- Organisation-added checks (gac-s18); the file's own text in the view (gac-s19); editing (gac-s11, gac-s12).
- Protecting the rule file against edits, such as a code owners rule; a repository setting for the organisation.

## NFRs

- **Performance:** The settings are resolved once per confirmation and add under 100 milliseconds when cached; an uncached read is bound by the gac-s10b1 deadline, inside the 2 second limit for rule checks on a confirmation.
- **Security:** The command line and the loader make no network call; file-derived text is escaped on the web.
- **Accessibility:** Not applicable beyond the existing failure notice (`role="alert"`).
- **Audit:** The settings applied are the ones recorded with the results.

## Complexity Rating

**Rating:** 3
**Reason:** It changes verdicts at four call sites on two surfaces with two different file versions, and the equality of the surfaces must be proven by test.
**Scope stability:** Unstable

## Review findings answered

Run 1 (`review/gac-s10c-review-1.md`): 1-H1 (call sites): the call site list and AC1 to AC7. 1-H2 (web and command line disagree): the versions per site, "What the command line judges", AC13 to AC17 (CI is gac-s10c3). 1-H3 (view source): gac-s10c4. 1-M1 (modes overclaimed): modes are not in this story; the command line statement and gac-s10c2. 1-M2 (refused wording): gac-s10c2 and gac-s10b1. 1-M3 (same reason): AC8. 1-M4 (unreadable in the view): gac-s10c4. 1-M5 (NFR): NFRs. 1-M6 (lock-out): gac-s10c4. 1-M7 (design): gac-s10c4. 1-M8 (dependants): Dependencies. 1-L1 (message text): the exact strings in AC1, AC2. 1-L6 (fixture): AC20, AC21.
Run 2 (`review/gac-s10c-review-2.md`): 2-M1 (fifth call site, `bin/skills`): site 4 and AC7 (the `checkHGates` entry point is gac-s10c3). 2-M2 (check-list touchpoint): AC22. 2-M5 (command line under-specified): the seven gates paragraph, AC11, "What the command line judges", AC17, and the `checkGateSequencing` note. 2-M6 (context truthiness): the settings interface and AC12 (and gac-s10a AC13b). 2-M7 (refusal wording): not stated here; gac-s10b1 AC27. 2-M9 (consolidated definition artefact): the paragraph and AC9, AC10. 2-M10 (size): split into gac-s10c1 to gac-s10c4. 2-L1 (equality includes the number): AC8. 2-L2 (fixture): AC20, AC21 reuse the repaired gac-s10a fixture.
Answered rather than fixed: none. The consolidated-definition limit and the advisory command line are stated as accepted limits, not changed.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
