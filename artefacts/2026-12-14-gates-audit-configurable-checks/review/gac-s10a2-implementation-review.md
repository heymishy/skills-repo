# Implementation review: platform floors, the loader and the validators reading their numbers (gac-s10a2)

**Date:** 2026-12-18
**Reviewer:** a separate AI agent from the builder, read only; this record is the orchestrating session's summary of its report for story gac-s10a2. It is not independent of the model.

## Review: PASS (no HIGH findings), with one MEDIUM and two LOW fixed

The central risk of this story is a changed verdict, so the reviewer ran a differential of the merge-base validators against the new ones on the whole artefact tree: 7,666 files under \`artefacts/\` across all eight gate names (the seven gates plus the \`definition-of-ready\` alias), 61,328 cases. Called with no fifth parameter or with the default settings of 3 and 3: zero differences in exit code, standard output, standard error or checks. With raised settings the differences (47,155) were all on the three gates that use settings and all one of the expected messages (a minimum of N criteria required, fewer than N, or the header-less H2 message); none was unexpected. The reviewer then generated 18,332 variant files (CRLF, truncated, empty, no story header, short-track, no test plan or review reference, story variants) giving 146,656 further cases with the same result: zero differences with no settings and with the defaults, and every raised-settings difference expected. The frozen fixture replayed against the old validator: 578 of 578 equal, so it is a true freeze, and in both LF and CRLF copies of the artefacts 578 match, 52 fail H2 and there are zero mismatches. The first commit touched only fixture files, with the validators unmodified.

Also verified: the three comparisons read the loader and keep their messages for the default values; the header-less H2 rule fires only when the effective minimum is above the loader's floor and there is no story header; the platform floors and modes are read from the module's own install directory and never from the checkout being judged; the loader fails closed on every bad file (both floors fall to 3 and 3 even if the sibling is valid; a bad modes file makes every stage block), never throws and returns a copy; \`setModesPath\` and \`setPlatformDir\` clear the cache; \`readCheckModes\` keeps its shape and the one modes source holds; all 35 re-pointed check-list lines match their quoted text (every one checked); only contract files changed. 24 mutants were run against the tests: 22 killed.

## Findings and what was done

- MEDIUM: nothing tested that the loader returns a copy of its cached result (a mutant returning the cache itself passed all 94 tests). Test T82 added and proved to fail against that mutant.
- LOW: the byte order mark tolerance in the loader's JSON reader was untested. Test T83 added with a negative control, proved to fail without the strip.
- LOW: the documentation block of \`validate\` sat above the new \`resolveMinimums\` helper: moved back, no behaviour change.
- LOW, left as they are: the validators drop the loader's notices (the recording and display stories show them: gac-s10b2a and gac-s10c4b); the fixture records only the test plan and review hashes as dependencies, so another file referenced from a readiness record could drift and produce a visible failure (the margin is 578 entries against a floor of 40); the 5 ms loader timing test is wall-clock and could flake on a loaded runner.

## Left open

- No caller of \`interpretTenantRules\` exists yet in this story; wrapping it (a throw means refuse) is the work of gac-s10b and gac-s10c.
- The fixture has been verified on Linux-style and Windows-style line endings by simulation, not on a real Linux runner; the pull request's own checks run on one.
