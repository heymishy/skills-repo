## Story: Judge an added check with one of four fixed check types, and reserve the identifier prefix so no platform check can be shadowed

**Defined 2026-12-22 from the owner-accepted format of `spikes/gac-s18-spike.md` (sections 4.3 and 4.4). Second of five stories that replace gac-s18.**

**Story ID:** gac-s18b
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]
**hasDesignSystemTrack:** false

## User Story

As a **sceptical lead engineer**,
I want to **have a check my organisation added judged by the platform's own four reviewed check types against the one artefact a stage confirms, and recorded under a name no platform check can have**,
So that **our standards are enforced by the same code on every surface and nobody can mistake or replace a platform check with one of ours**.

## Benefit Linkage

**Metric moved:** Metric 5 (tenants use the configurability); Metric 2 (the diagram matches what actually runs)
**How:** It is the judging half of "add": a fixed, reviewed, pure function that can only add a pass or a failure, never change a platform result.

## Architecture Constraints

- ADR-013 (architecture decision record 13): added checks are judged only in the shared governance package. A new pure module, `src/enforcement/added-checks.js`, holds the four types. No surface reimplements them.
- Pure function: no `fs`, `http`, `https`, `net`, `child_process`, `vm`, clock or environment access, and no use of `eval`, `Function` or `RegExp` built from the entry's `text`. `text` is only ever compared as literal text (`includes`, equality after trimming and lower-casing).
- It takes the entries as gac-s18a returns them (name, stage, type, text, mode, message) and never reads the rule file.
- It does not edit `src/enforcement/cli-outer-loop.js`: the validator, its hash (the rule version recorded with every result) and the frozen verdict fixture of gac-s10a2 are untouched. The web and the command line call this function after the platform validator (gac-s18c, gac-s18e).
- Product constraint 2: the function has no input for a platform result, so it cannot lower one.
- The identifier `org-check:<name>` is reserved: no entry of `governance/check-list.json` may begin with it (spike 4.4). The check list stays platform only; its scope note already says it does not hold tenant checks.

## Dependencies

- **Upstream:** the accepted spike. gac-s18a supplies accepted entries; this story is testable alone from hand-written entries of the stated shape.
- **Downstream:** gac-s18c, gac-s18e.

## Acceptance Criteria

**AC1:** Given a list of added checks, an artefact's text and a stage, When `evaluateAddedChecks(artefactText, stage, addedChecks)` is called, Then it returns one result for each entry whose `stage` equals the stage given, in the order given, each `{ id: 'org-check:<name>', name: 'org-check:<name>', result, mode, detail }` where `result` is `pass`, `fail` or `not-run` (the platform's own word for a check that did not run), `mode` is the entry's own mode and `detail` is `null` on a pass and the sentence of AC6 on a fail; entries for other stages produce nothing; the entries and the text given are never changed.

**AC2:** Given a `heading-present` check, When the artefact has a line that begins with one to six `#` characters, a space and heading text equal to the entry's `text` ignoring case and surrounding spaces, Then it passes; otherwise (no heading, the words only in body text, or a longer heading that merely contains them) it fails.

**AC3:** Given a `text-present` check, When the artefact contains the entry's `text` as a literal, case-sensitive substring, Then it passes, otherwise it fails; and a `text` made of regular expression symbols (for example `a.*b` or `(`) is looked for as exactly those characters and never as a pattern.

**AC4:** Given a `text-absent` check, When the artefact does not contain the entry's `text` as a literal, case-sensitive substring, Then it passes, and when it does contain it, it fails.

**AC5:** Given a `field-filled` check, When the artefact has a line of the form `**<label>:** <value>` whose label equals the entry's `text` ignoring case and surrounding spaces and whose value, trimmed, is not empty and is not `N/A`, `NA`, `None` or `TBD` (any case), Then it passes; with no such line, an empty value or a placeholder value it fails; when the field appears more than once the first is judged.

**AC6:** Given a failed check, When its `detail` is built, Then it is the entry's `message` when one was given, otherwise a fixed sentence by type that includes the entry's `text` (`Missing heading: <text>`, `Text not found: <text>`, `Text must not appear: <text>`, `Field not filled in: <text>`); the function never returns markup of its own and the text is escaped by whoever shows it.

**AC7:** Given an artefact larger than 1 MB (1048576 bytes as UTF-8) or text that is not a string, When the function is called, Then an oversized artefact gives every matching entry the result `not-run` with the detail `Not judged: the artefact is over 1 MB.` and a non-string throws a `TypeError` with a fixed message (a caller fault, never a pass).

**AC8:** Given any platform failure, When added checks all pass, Then the function has nothing to say about it: it accepts no platform result, and a test shows a list of only passing results leaves a caller's failure count unchanged.

**AC9:** Given a name, When `buildOrgCheckId(name)` is called, Then it returns `org-check:<name>` for a name that matches `^[a-z][a-z0-9-]{1,39}$` and throws for anything else, including a name with a colon (for example `gate:discovery`), so no identifier built here can equal a platform identifier; `ORG_CHECK_PREFIX` is exported as `org-check:`.

**AC10:** Given `governance/check-list.json`, When the check list is validated by `checkList` in `src/enforcement/check-list.js`, Then an entry whose `id` begins `org-check:` is refused with a fixed message, no entry of the real list begins with it, and the existing real list is still valid (`node scripts/check-gate-list.js` exits 0).

**AC11:** Given the module's source, When it is scanned, Then it calls `require` for no module at all, uses none of `eval`, `new Function`, `new RegExp` or `RegExp(`, and ten entries over a 1 MB artefact are judged in under 100 milliseconds.

## Out of Scope

- Reading the file (gac-s18a); calling this from the web, recording, refusing (gac-s18c); the command line and CI lines (gac-s18e); showing it (gac-s18d).
- Patterns, other types, reading any file other than the one artefact passed in.
- A heading inside a fenced code block is not treated specially (the spike says any markdown heading line); a later version may change it.

## NFRs

- **Performance:** AC11.
- **Security:** pure; literal comparison only; no code, pattern, path or network from the file.
- **Accessibility:** None identified (no screen).
- **Audit:** the identifier carries the reserved prefix so a result is attributable to the organisation.

## Complexity Rating

**Rating:** 1
**Reason:** Four small pure comparisons with stated rules; the check list edit is one refusal.
**Scope stability:** Stable

## Definition of Ready Pre-check

- [x] ACs are testable without ambiguity
- [x] Out of scope is declared (not "N/A")
- [x] Benefit linkage is written (not a technical dependency description)
- [x] Complexity rated
- [x] No dependency on an incomplete upstream story
- [x] NFRs identified (or explicitly "None")
- [x] Human oversight level confirmed from parent epic
