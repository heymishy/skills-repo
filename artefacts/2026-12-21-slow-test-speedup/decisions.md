# Decisions: slow test speed-up

## Decision 1: fix the file, not the limit

**Date:** 2026-12-21
**Context:** the suite kills any file after 120 seconds and `check-gac-s10c1b-cli-thresholds.js` takes 87 to 107 seconds on the engineering lead's Windows machine.
**Decision:** speed up the file (a short-track test-only story, tsu-s1); do not raise the runner's limit.
**Rationale:** the measurement (`reference/profile.md`) shows 72 percent of the time is two replays paying to parse a 2.3 MB state file they do not need, which grows daily; raising the limit would hide that and is a source change.

## Decision 2: no file is over 45 seconds on the runner, so the exposure is Windows and load

**Date:** 2026-12-21
**Context:** the brief expected files over 45 seconds in the runner's per-file durations.
**Decision:** record that none exists (the slowest is this file at 29.0 seconds, the suite takes 233.9 seconds for 960 files) and list the next ten slowest as proposals only.
**Rationale:** the same file is 3 to 3.5 times slower on Windows, so the report is honest about where the risk is; follow-up stories are the owner's choice (C4).

## Decision 3: default scope takes the recommendations

**Date:** 2026-12-21
**Context:** five open choices are in `reference/owner-confirmations.md`.
**Decision:** the story is written to C1 option A (nested sibling suites off by default behind `GAC_NESTED_CHECKS=1`), C2 option A (read intercept with a reduced state and a guard assertion), C3 option A (30 seconds, measured on the owner's machine), C4 option A (measure first) and C5 (one draft pull request).
**Status:** proposal; the owner's answers and sign-off are pending.

## Decision 4: review findings accepted

**Date:** 2026-12-21
**Context:** the independent review (`review/tsu-s1-review-1.md`) passed with no HIGH finding and five MEDIUM findings.
**Decision:** all five were fixed in the story, test plan, verification script and definition of ready the same day (AC3 now requires all twelve mutations with the nested switch on, T66 named as the one accepted change of meaning, M13 to M15 given exact edits, AC1 made verifiable and the owner's Windows run moved to a post-merge check, C1 and C2 answers required before sign-off).
**Rationale:** each would otherwise have encoded an acceptance criterion that could not pass as worded.
