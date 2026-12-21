# Review Report: Judge an added check with one of four fixed check types — Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18b.md`
**Date:** 2026-12-22
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey, skills or journeys route)
**Checked against:** `spikes/gac-s18-spike.md` sections 4.3 and 4.4, `src/enforcement/check-list.js` (`checkList`), `scripts/check-gate-list.js`, `governance/check-list.json` and its schema, `src/enforcement/cli-outer-loop.js` (`buildChecks`, the result vocabulary), `tenant-rules.js`.
**Outcome:** PASS (0 HIGH, 3 MEDIUM, of which 2 fixed in the story, 3 LOW)

## HIGH findings

None.

## MEDIUM findings

- **[1-M1]** C — The first draft used the result word `skip`. The platform's own vocabulary in `buildChecks` is `pass`, `fail` and `not-run`, and the results store, the gates view and later readers know those words. Fixed in the story (AC1, AC7) and in gac-s18c: `not-run`; each result also carries `id` and `name` as the platform checks do, so `runAndRecord` (which reads `check.name`) needs no change for them.
- **[1-M2]** C — AC11 (no `require`, no `eval`, `new Function`, `new RegExp`) was worded confusingly in the first draft. Fixed: it now says the module calls `require` for no module at all and builds no pattern. A regular expression literal in the source (for the heading line shape) is not a pattern built from text and is allowed.
- **[1-M3]** B — Three details are the author's, beyond the accepted spike, and are put to the owner at sign-off as questions with recommendations: (a) a `field-filled` label is compared ignoring case and surrounding spaces and the first occurrence is judged (the spike says only "a line labelled text"); (b) a heading inside a fenced code block counts (the spike says "a markdown heading line"); (c) an artefact over 1 MB gives `not-run` results rather than a failure (the spike says "not judged and the result says so"). All three are the least strict reading, so none can block something the spike would not.

## LOW findings

- **[1-L1]** C — AC10 adds a refusal in `checkList`; `check-list.schema.json` has an `id` property typed as a string, so the schema edit is optional. The story's refusal in the function is what the test asserts; the schema is left alone unless the builder finds it simpler (contract states both are allowed).
- **[1-L2]** D — `src/enforcement/check-list.js` is not itself cited in `governance/check-list.json` (checked: zero citations), so editing it moves no cited line.
- **[1-L3]** A — Traceability: acceptance criteria map to spike sections 4.3 (types), 4.4 (identifier) and 4.6 (adds only); AC8 is the "can only add" proof. Matrix cell edits are left to the orchestrator as in gac-s18a.

## Verified claims

- The identifier format in spike 4.4 and the name pattern `^[a-z][a-z0-9-]{1,39}$` agree with gac-s18a AC4; a colon is not in the pattern, so no name can parse as `gate:discovery`.
- All 124 identifiers of `governance/check-list.json` begin with one of `category:`, `check:`, `gate:`, `hard-block:`, `other-check:`, `rubric:`, `stage:`, `warning:` (counted), so AC10's "no entry begins `org-check:`" is true today and the test makes it permanent.
- The module needs no edit to `cli-outer-loop.js`, so the validator's hash (the rule version recorded with every result) and the 35 check list citations of that file are untouched.

## Review diff

Run 1 of a newly defined story; no earlier run.
