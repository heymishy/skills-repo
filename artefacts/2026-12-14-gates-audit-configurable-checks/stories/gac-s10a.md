## Story: Hold the platform floors as data and read an organisation's rule file text against them

**Story ID:** gac-s10a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]

## User Story

As a **platform owner**,
I want to **keep the platform's minimum numbers and modes in one data file and have one function turn an organisation's rule file text into effective settings**,
So that **no organisation setting can ever take effect below a floor, and every surface later reads the same answer**.

## Benefit Linkage

**Metric moved:** Tier 3 metric (no edit takes effect below a platform floor); Metric 5 (tenants use the configurability)
**How:** It makes the floors data rather than numbers repeated in code, and fixes in one tested function the rules that decide what an organisation's file may set. Nothing in version 1 changes behaviour until an organisation writes a file.

## Architecture Constraints

- ADR-013 (architecture decision record 13): rules are read and applied only in the shared governance package (`src/enforcement/`); no surface reimplements them. The new function lives there and is pure: text and floors in, settings and lists out, no file, network or clock access.
- The format is the owner-approved one in `artefacts/2026-12-14-gates-audit-configurable-checks/reference/tenant-rules-format.md` (reading rules 1 to 5 are this story; rules 6 to 8 belong to gac-s10b and gac-s10c). Where this story and that file differ, that file is the source of truth.
- `governance/platform-floors.json` is new and holds the acceptance criteria minimum (3) and the Given/When/Then minimum (3). The platform's minimum mode for each of the five stages is the mode in `governance/check-modes.json` (all warn except definition-of-ready, which blocks); the floors file names that file as its source and the function reads the modes from it rather than duplicating them.
- The three hard-coded minimums in `src/enforcement/cli-outer-loop.js` (definition-complete: at least 3 acceptance criteria; definition-of-ready check H2: at least 3 acceptance criterion markers and at least 3 Given/When/Then clauses) are replaced by reading the effective value from the function. With no organisation file the values are 3, 3 and 3.
- Product constraints 2 (floors cannot be weakened) and 5 (files versioned and hashed): the function returns the SHA-256 hash of the text it was given so gac-s10b can record it.
- Input validation: the text is parsed as JSON only after a size check of 10 KB; a parse failure or a prototype pollution key (`__proto__`, `constructor`, `prototype`) rejects the whole file; the function never evaluates anything from the file.
- No network, no screen, no database in this story.

## Dependencies

- **Upstream:** gac-s4 (done: the validators already return a result for each check and the modes file exists)
- **Downstream:** gac-s10b, gac-s10c

## Acceptance Criteria

**AC1:** Given the platform floors file and no rule file text, When the function is called, Then the effective settings equal the platform values (3 acceptance criteria, 3 Given/When/Then clauses and the modes in `governance/check-modes.json`) and the notices say no file was given.

**AC2:** Given a rule file text that is valid JSON of at most 10 KB with `schemaVersion` 1 and a threshold from the floor to 20 or a mode of `warn` or `block` that is not weaker than the platform mode, When the function is called, Then each such setting is applied and each unset key keeps the platform value.

**AC3:** Given a threshold below its floor or a mode weaker than the platform mode (for example definition-of-ready set to `warn`), When the function is called, Then that setting alone is rejected, the platform value is applied, and a rejection naming the setting, the value given and the floor is returned; the other settings in the same file are unaffected.

**AC4:** Given a threshold that is not an integer or is above 20, or a mode that is not `warn` or `block`, or a note over 500 characters, When the function is called, Then that setting is rejected with its reason and the platform value applies.

**AC5:** Given a rule file with keys the format does not define, When the function is called, Then they are ignored and returned in a "not recognised" list.

**AC6:** Given text that is not valid JSON, is over 10 KB, has a `schemaVersion` other than 1, or contains a prototype pollution key, When the function is called, Then the whole file is ignored, the platform values apply, and a notice states the file could not be read and why.

**AC7:** Given the validators now read their three numbers from the function, When the existing validator tests and a comparison of old and new verdicts over the repository's stored stories run, Then every overall pass or fail verdict is the same as before and the failure messages that name 3 are unchanged.

**AC8:** Given the same rule file text, When the function is called twice, Then the results are identical and the SHA-256 hash of the text (or "none" when there is none) is returned with them.

## Out of Scope

- Fetching the file from a repository, caching and recording (gac-s10b).
- Showing anything on a screen and applying a file on the web or the command line (gac-s10c).
- Organisation-added checks (gac-s18) and the file's own text in the view (gac-s19).
- Switching the platform's own modes (gac-s6).

## NFRs

- **Performance:** The function returns in under 50 milliseconds for a 10 KB file.
- **Security:** Size limit and prototype pollution guard are tested; nothing from the file is executed or logged raw.
- **Accessibility:** Not applicable: no screen.
- **Audit:** The hash of the text read is always returned.

## Complexity Rating

**Rating:** 2
**Reason:** Well understood and pure, but it touches the hard-coded numbers that decide pass or fail, so the unchanged-verdict check matters.
**Scope stability:** Stable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
