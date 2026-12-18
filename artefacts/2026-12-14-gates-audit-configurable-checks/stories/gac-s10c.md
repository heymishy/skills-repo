**Superseded 2026-12-18 by gac-s10c1a, gac-s10c1b, gac-s10c2, gac-s10c3, gac-s10c4a and gac-s10c4b (split after review runs 2 and 3; owner-approved).**

## Story: Apply the organisation's effective settings on the web, the command line and continuous integration, and show them beside the platform's

**Story ID:** gac-s10c
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **see my organisation's raised thresholds change the verdict wherever the validators run, its stricter modes change what blocks on the web, and the values in force shown beside the platform's**,
So that **our rules are real, never below the platform minimum, and visible to anyone checking**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It is the point where an organisation's file first changes what the platform does, on every place a validator runs, and the view shows what is in force and which version of the file it came from.

## Architecture Constraints

- ADR-013 (architecture decision record 13): every surface gets its effective thresholds and modes only from `interpretTenantRules` (gac-s10a) through the reader of gac-s10b on the web, or through the same function on file text read locally; no surface reimplements a comparison with a floor.
- ADR-012 (architecture decision record 12: vendor-specific access behind an adapter): file access on the web stays behind the gac-s10b adapter. The command line and CI read only local git or file content and use no network.
- **Which version of the file each surface judges (owner decision, decisions.md 2026-12-18):**
  - Web: the file on the product repository's default branch, read through the product repository connection (gac-s10b). A stage whose file cannot be read is refused there.
  - Command line: the file in the working copy it is run in (`<repoRoot>/governance/tenant-rules.json`). It can therefore differ from the web for the same repository (another branch, uncommitted edits, a deleted file, CRLF line endings); the hash defined in gac-s10a is computed over normalised bytes so a committed file hashes the same on both, and the command line prints the path and the hash it used so a person can compare.
  - Continuous integration (CI) assurance gate: the file on the base branch of the pull request (`git show origin/<GITHUB_BASE_REF>:governance/tenant-rules.json`, with the git call behind an injectable function), so a pull request cannot weaken the rules it is judged by. When there is no base branch (a push to the default branch) it judges the checked-out file. A base file that cannot be read, or that is malformed, when a base branch exists fails the gate closed.
- **Every call site of `validate()` is a touchpoint and each is judged against the version above.** (1) `runAndRecord` in `src/web-ui/modules/gate-check-results.js`, called from `src/web-ui/routes/journey.js` (the recorded checks and the stage's mode); (2) the definition-of-ready refusal path in `src/web-ui/routes/journey.js` (about line 2807, a second and separate `validate()` call that decides whether definition of ready is refused); (3) `src/enforcement/cli-gate-advance.js` (about line 217); (4) `checkHGates` in `src/enforcement/governance-package.js` (about line 293, used by CI). The web handler resolves the product's rules once per confirmation through gac-s10b and passes the same effective settings object to call sites (1) and (2) as `context.settings` (the parameter gac-s10a added), so the recorded result, the refusal and the notice cannot disagree for one input. Sites (3) and (4) read their own file version and call the same function.
- **A raised value changes the blocking decision, not only the record.** A test per call site asserts that a raised value changes the verdict the site acts on: the recorded result at (1), the 422 refusal at (2), the exit code and the untouched state file at (3), and the gate result at (4).
- **What a mode does where.** Modes apply on the web only. The web takes the stage's mode from the effective settings (the stricter of the platform mode and the organisation's) instead of reading only `governance/check-modes.json`; the platform mode remains the fallback and the fail closed rule (an unreadable modes file makes every stage block) is kept. The command line has no warn: `cli-gate-advance.js` already refuses to change state on any validation failure, so an organisation's `warn` or `block` has no effect there, and CI evaluates the definition-of-ready checks as blocking. The title and user story therefore claim modes only for the web.
- **What "refused" means on the web.** For a stage whose mode is `block` the stage is already recorded as complete when the outcome is reached; what is refused is the move on to the next stage, with HTTP 422 `validation-failed` and the detail text `The stage is already recorded as complete; this refusal stops the move on to the next stage.` (the existing wording in `routes/journey.js`). Definition of ready is refused by its own second call, also with 422. A stage whose rules cannot be read, or whose rule file is malformed, is different and stronger: gac-s10b refuses it before it is marked complete (HTTP 502, `rule-file-unreadable` or `rule-file-malformed`). A malformed file is refused on every surface and never replaced by the platform values (owner decision 2026-12-18).
- Design system: follows `DESIGN.md` including its 768px rule; this story sets `hasDesignSystemTrack: true`. Server-rendered through `renderShellWithNav`. The side by side display is a layout pattern, so its structural compliance is manual reviewer judgement against `DESIGN.md` by the platform owner at definition of ready (DoR), and the one CSS-layout-dependent acceptance criterion (AC22) is classified now: an automated visual test `tests/e2e/gac-s10c-gates-settings-view.spec.js` (Playwright, widths 320, 767 and 1024), with a RISK-ACCEPT plus a manual smoke script as the only permitted alternative, to be chosen at DoR.
- Warn then block (decisions.md): an organisation may only tighten a mode, from `warn` to `block`. A file cannot make a blocking stage warn; that is rejected by gac-s10a and re-tested here at the surface.
- Product constraints 2 (floors cannot be weakened) and 5 (files versioned and hashed). **The view's source:** the view shows the product's current effective settings from the gac-s10b cache (the same reading the next confirmation will use, so the view matches what runs), with the hash of the most recent recorded result for that product alongside. It does not rebuild the settings from recorded rows, so an organisation that has never confirmed a stage still sees its settings. Recorded rows carry what gac-s10b stored (settings, rejections, not recognised keys, state); the note is not recorded and is shown from the current read.
- MC-SEC-01 (mandatory security constraint): the organisation's note, rejection text and not recognised keys are escaped plain text, using the one escaping function that gac-s19 will also use for the file text.
- Tenant isolation: the view shows only the signed-in person's own organisation's settings.
- This story changes `appliedToVerdict` in `applied_settings` (gac-s10b) from `false` to `true` for rows written once the validators use the settings.
- **Dependants.** gac-s13 (declared CI checks in the rule file) and gac-s11 AC6 (added checks) need a version 2 file format, because version 1 has no key for them and gac-s10a ignores unknown keys and rejects a `schemaVersion` other than 1. That decision is owned by the format decision named in gac-s18 and is listed in the Dependencies of gac-s11 and gac-s13.

## Dependencies

- **Upstream:** gac-s10a (the function and the validator parameter); gac-s10b (the reader, the cache, the states and the recording)
- **Downstream:** gac-s11, gac-s13, gac-s18, gac-s19. gac-s11 AC6 and gac-s13 ACs 1 and 4 also wait for the version 2 format decision (gac-s18-spike).

## Acceptance Criteria

**AC1:** Given an organisation file that raises the acceptance criteria minimum to 4, When a story with 3 acceptance criteria is confirmed at the definition stage on the web (call site 1), Then the recorded check for the acceptance criteria count has result `fail` and its detail text is `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3` (the check's name and detail exactly as the validator returns them).

**AC2:** Given the same file in the working copy (`<repoRoot>/governance/tenant-rules.json`) and the same story, When `node bin/skills gate-advance` runs the definition-complete gate (call site 3), Then the exit code is non-zero, the state file is not modified, and stderr contains the same detail text as AC1.

**AC3:** Given one fixture file `tests/fixtures/gac-s10c-tenant-rules-raised.json` served to the web through a test reader and placed in the working copy for the command line, and one fixture story, When both surfaces judge the story, Then "the same reason" is defined as: the failing check name and the detail string from the web's recorded result are equal to the check name and detail string `validate()` returns on the command line, and both name the number 4.

**AC4:** Given an organisation file that raises the Given/When/Then minimum to 4 and a story that passes definition of ready at 3, When the web confirms the definition-of-ready stage, Then the recorded check H2 fails with `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)` and the second call (call site 2) refuses with HTTP 422, so the record and the refusal agree for the same input.

**AC5:** Given the raised Given/When/Then minimum in the working copy, When the command line advances `dor-signed-off` for the same story (call site 3), Then it fails with the same detail text as AC4 and does not modify state.

**AC6:** Given a pull request whose base branch file holds the raised minimum and whose own branch file removes it, When CI runs `checkHGates` (call site 4) with the injected base branch reader, Then the story with 3 acceptance criteria still fails definition of ready, judged by the base branch file; and Given a pull request that adds a raise not yet on the base branch, Then it is not applied; and Given a base branch exists but its file cannot be read, Then the gate fails closed with a notice saying so; and Given the base branch file is malformed, Then the gate fails closed with a notice saying it is malformed and why.

**AC7:** Given an organisation file that sets the discovery stage to `block`, When a failing discovery is confirmed on the web, Then the stage is recorded complete, the response is HTTP 422 `validation-failed` with mode `block`, and the move on to the next stage is the thing refused.

**AC8:** Given two organisations, only one of which sets discovery to `block`, When each confirms a failing discovery, Then the other organisation's stage still only warns and continues.

**AC9:** Given a file that sets definition-of-ready to `warn`, When a failing definition of ready is confirmed, Then it is still refused with 422, and the view lists the rejection naming the setting (`modes.definition-of-ready`), the value given and the platform mode (`block`).

**AC10:** Given the command line, When the same failing story is advanced with an organisation mode of `warn` and again with `block` for that stage, Then the exit code and the unchanged state are identical, because modes do not apply on the command line, and the command line help text says so.

**AC11:** Given the command line run in a working copy that has no `governance/tenant-rules.json` while the repository's default branch has one, When it runs, Then the platform values apply and the output says no rule file was found in this working copy and that the web judges the default branch file; and Given a file is present and valid, Then the output names the path and the hash it used.

**AC12:** Given a working copy where the file exists but cannot be read (the path is a folder, or permission is denied), When the command line runs, Then it fails closed with a non-zero exit code and a message saying the rule file could not be read; and Given a malformed file, Then it also fails closed with a non-zero exit code, the state file is not modified, no platform values are substituted, and the output says the file is malformed and gives the reason from gac-s10a.

**AC13:** Given a product whose repository is configured but whose file cannot be read or is malformed, When the gates view for that product is opened, Then it shows the platform's own values only, labelled as the platform's, with the notice from gac-s10b naming the class (or, for a malformed file, saying it is malformed and giving the reason), says stage confirmations for the product are refused until the file can be read, and never says "platform defaults apply".

**AC14:** Given the gates view for a product with a readable file, When it is opened, Then each setting (two thresholds and five stage modes) shows the platform value and the organisation's value side by side, under text headings "Platform" and "Your organisation", and each setting shows which value is in force.

**AC15:** Given a file with rejected settings, When the view is opened, Then each rejection is listed with the setting, the value given and the floor or platform mode.

**AC16:** Given a file with keys the format does not define, When the view is opened, Then each is listed under "not recognised" as a dotted path.

**AC17:** Given a note of 500 code points that contains markup, When the view is opened, Then it appears as escaped plain text, whole, and nothing in it runs.

**AC18:** Given an organisation that has never confirmed a stage, When the view is opened, Then its settings still show and the recorded hash line says "no stage confirmed yet"; and Given a recorded hash that differs from the file now in force, Then the view says the file changed since the last confirmation and shows both hashes.

**AC19:** Given an organisation with no file or no connected repository, When the view is opened, Then it shows the platform values only, with the notice from gac-s10b for that state, and no empty organisation column.

**AC20:** Given an organisation file that sets the acceptance criteria minimum to 10 or more, When the view is opened, Then it shows a notice that a story needs that many acceptance criteria to pass and the stage may be locked for stories below it; and Given a Given/When/Then minimum above the acceptance criteria minimum, Then the view shows the rejection from gac-s10a that says it can never be met; and Given a story fails a check because of a raised value, Then the failure notice adds that the minimum is set by the organisation's rule file and states the platform minimum.

**AC21:** Given no organisation file anywhere, When the existing web and command line tests run, Then the frozen verdict fixture `tests/fixtures/gac-s10a-old-verdicts.json` still matches on both surfaces, and every stage's mode equals the mode in `governance/check-modes.json` (asserted against the file, not against a copy).

**AC22:** Given the view at widths 1024, 767 and 320 pixels, When it is opened in the automated visual test, Then at 1024 the platform and organisation values of one setting sit on one row, at 767 and 320 the two values of each setting are stacked inside the same setting block (the second below the first, same left edge) and stay together, the page has no horizontal scroll (`documentElement.scrollWidth` is not greater than `clientWidth`), and no text element overflows its box (its `scrollWidth` is not greater than its `clientWidth`).

**AC23:** Given a stage is confirmed on the web with an organisation file, When its rows are saved, Then `applied_settings` holds the effective settings that the two call sites used with `appliedToVerdict: true`, and the recorded mode equals the mode the response acted on.

## Out of Scope

- Reading the file from the repository (gac-s10b) and the floors and parsing (gac-s10a).
- Organisation-added checks (gac-s18) and the file's own text in the view (gac-s19).
- Editing from the web interface (gac-s11, gac-s12).
- Enforcement beyond the validators the web, command line and CI already share.
- Protecting the rule file itself against edits (for example a code owners rule on `governance/tenant-rules.json`); CI judging the base branch removes the main bypass and the rest is a repository setting for the organisation.

## NFRs

- **Performance:** The settings are resolved once per stage confirmation and add under 100 milliseconds when cached; an uncached read is bound by the 1500 millisecond budget in gac-s10b, inside the 2 second limit for rule checks on a confirmation.
- **Security:** Tenant isolation holds on the view; all file-derived text is escaped; the command line and CI make no network call.
- **Accessibility:** The two columns have text headings, not colour alone, and are readable by a screen reader in order; notices are `role="alert"` blocks with their words.
- **Audit:** The settings applied to a confirmation are the ones recorded with its results (gac-s10b) and `appliedToVerdict` is true only from this story on.

## Complexity Rating

**Rating:** 3
**Reason:** It changes verdicts on four call sites across three surfaces, modes on the web, adds a new layout, and the equality of the surfaces must be proven by test.
**Scope stability:** Unstable

## Review findings answered (review run 1, 2026-12-18)

- 1-H1 (four call sites; blocking versus record): Architecture Constraints "Every call site", "A raised value changes the blocking decision", AC1, AC2, AC4, AC5, AC6.
- 1-H2 (web and command line can disagree; CI): "Which version of the file each surface judges", AC6, AC11, AC12. Protecting the file by code owners is out of scope and said so.
- 1-H3 (AC5 data source): "The view's source" and AC14 to AC18, five separate criteria, with the never-confirmed case in AC18.
- 1-M1 (modes overclaimed): "What a mode does where", AC10, and the title and user story reworded.
- 1-M2 (stage refused wording; two assertions): "What refused means on the web", AC7 and AC8 split.
- 1-M3 (same reason undefined): AC3.
- 1-M4 (unreadable case in the view): AC13.
- 1-M5 (NFR uncached): NFRs.
- 1-M6 (lock-out): AC20 (an unrealistically high minimum and a Given/When/Then minimum above the criteria minimum).
- 1-M7 (design, "no text cut off"): AC22 with named widths and measurable assertions, the visual test named, reviewer named.
- 1-M8 (dependants need a version 2 decision): Architecture Constraints "Dependants" and Dependencies.
- Rule 4 question: resolved by the owner's decision of 2026-12-18; malformed files are refused on the web (gac-s10b), the command line (AC12) and CI (AC6) and shown as malformed in the view (AC13).
- 1-L1 (message text): the exact strings are in AC1, AC4; AC9 names the rejection parts. 1-L2 (two renderings of the note): one escaping function. 1-L3 (abbreviations): expanded (ADR, CI, DoR). 1-L4 (upstream gac-s10a): listed. 1-L5: noted. 1-L6 (fixture): AC21.
- Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
