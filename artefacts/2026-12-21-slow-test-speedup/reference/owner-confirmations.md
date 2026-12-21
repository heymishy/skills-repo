# Owner confirmations for tsu-s1 (command line threshold test file speed-up)

**Date:** 2026-12-21
**Status:** awaiting the owner's answers. Nothing here is decided. The default scope of tsu-s1 takes every recommendation; a different answer changes the story, the test plan and the definition of ready contract before the build.

The measurements are in `profile.md` in this folder.

## C1. The three nested sibling suites in T66

T66 runs three other check files as child processes (5.2 seconds here). The suite already runs those files itself, so the nested run is a duplicate.

- **Option A (recommended):** off by default, on with `GAC_NESTED_CHECKS=1`, the same switch `check-gac-s10c3a-base-rules-reader.js` uses for its nested run of this file. Default T66 asserts the three files exist. Matches the earlier precedent; the lost default coverage is the same files run in the suite anyway.
- **Option B:** keep them nested by default but start them when the file loads and await them in T66 (the other pattern in the earlier speed-up). The wall time is hidden behind the other tests (about 18 seconds here) but the processor load is still doubled for those files on a loaded machine.
- **Option C:** remove the nested run altogether. Not recommended: it deletes a test.

## C2. How the replays avoid parsing the 2.3 MB state file

- **Option A (recommended):** a temporary intercept of the read of `.github/pipeline-state.json` during the `gateAdvance` calls, returning the state with an empty features list (all other keys kept), guarded by an assertion that the real file has no feature named `gac-s10c1b-replay-none`. Smallest change; removes 38 of 54 seconds.
- **Option B:** replay against a temporary repository root with its own small state file and links to the real `artefacts/` and `governance/` folders. No intercept, but the path guard in `advance()` and Windows folder links make this riskier, and removing links on Windows has emptied a shared folder before.
- **Option C:** change `advance()` to cache the parse. Not recommended: it is a source change to an enforcement file, outside this story.

## C3. The time target and the owner's machine

The story asks for under 30 seconds alone on every machine measured, including the engineering lead's Windows machine, at verification. A prototype on the profiling machine took 18 seconds (13 seconds with C1 option A), which is roughly 21 to 36 seconds on the slower machine, so the target could be missed there on the first try. The plan has a second step (a cached parse of the shared governance files when building each of the 60-odd temporary roots) for that case.

- **Option A (recommended):** keep 30 seconds, measure on the owner's machine at verification, take the second step only if needed.
- **Option B:** relax to under 45 seconds (a third of the margin to the limit of 120).
- **Option C:** raise the 120-second limit in the runner instead. Not recommended: it hides slow files and is a source change.

## C4. The other slow files (proposals, not in this story)

On the Linux runner no file takes over 45 seconds; the next slowest after this file are check-pcr-s1-test-runner (21.9 seconds), check-ccb-s1-continue-bound (20.7), check-dgn-s1-purge-reports-where-time-goes (18.5) and check-coha-s5-error-capture (17.1); check-gac-s10b2b1-gates-view-notices is 14.1 on the runner and 44 to 57 seconds on Windows.

- **Option A (recommended):** time those five files alone on the Windows machine first (a one-line command each, or one run of the whole suite with the results file), and open a short-track story only for any file over 60 seconds there.
- **Option B:** open stories for all five now.
- **Option C:** leave them.

## C5. Where the work is merged

The change is a test file, so it goes through a pull request (platform change policy). Recommendation: one draft pull request, merged by the owner, with the story's definition of done written after the merge (short-track stories still need it).
