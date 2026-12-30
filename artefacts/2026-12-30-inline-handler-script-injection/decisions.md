# Decisions: script injection fix (ihsi-s1)

## Scope: cover script blocks as well as the two buttons (2026-12-30)
**Context:** The reported defect was the Rename and Assign pods buttons; failing tests showed the feature page and journey canvas also let a stored value open its own script element.
**Decision:** Fix all of them in this story.
**Rationale:** Same defect (user text treated as code) with the same remedy. Subject to owner approval at sign-off.

## Gap: no discovery artefact on the short track (2026-12-30)
**Context:** Definition-of-ready check H-GOV reads a discovery approval, which short-track stories do not have.
**Decision:** Treat as not applicable, as earlier short-track stories have.
**Rationale:** Recurring, previously accepted gap in the definition-of-ready skill.

## Risk accepted: one test file already failing at baseline (2026-12-30)
**Context:** On untouched master (500d52731), with dependencies, npm and a temporary python3 with jsonschema supplied, 982 of 983 test files pass. `tests/check-p4-enf-second-line.js` fails because `scripts/validate-trace.sh --ci` reports 21 artefact folders without `discovery.md`.
**Decision:** Proceed with this failure.
**Rationale:** It is existing repository content, unrelated to this story. Approved by Hamish King, platform owner. Sorting the folders is separate work.

## State update held out of the pull request (2026-12-30)
**Context:** `tests/check-sarm-s2a-reader-merge.js` (T21) fails on any branch where `.github/pipeline-state.json` differs from master.
**Decision:** The pull request leaves that file unchanged. The story's state is kept on the branch `chore/ihsi-s1-state` and applied to master after merge.
**Rationale:** Avoids a red build without editing another story's test. The test itself needs a follow-up fix.

## Correction: the baseline failure was this machine, not repository content (2026-12-30)
**Context:** The accepted risk above says `check-p4-enf-second-line.js` failed because 21 artefact folders lack `discovery.md`. That was wrong. The temporary python3 had no PyYAML, so the script could not read tracks or reference folders.
**Decision:** With PyYAML installed, `validate-trace.sh --ci` passes 6 of 6 and the test passes 22 of 22. No follow-up is needed for the 21 folders.
**Rationale:** Found when the CI log showed those folders being skipped correctly.

## Correction: the state update is included in the pull request (2026-12-30)
**Context:** Holding `.github/pipeline-state.json` out left the artefact folder unregistered, which failed the CI trace check. The older test T21 skips itself in CI, where `origin/master` is not fetched.
**Decision:** Include the state update. This replaces the "held out" decision above.
**Rationale:** T21 fails only in a full local checkout. It still needs a follow-up fix.

## Correction: T21 does run in CI, and is now scoped to its own story (2026-12-30)
**Context:** The entry above says T21 skips itself in CI. That was wrong. It failed the "Lint, typecheck, test, build" check on 95535b1. A test earlier in the suite runs `git fetch origin`, which makes `origin/master` available in CI's checkout, and T21 then reports `pipeline-state.json differs from master`.
**Decision:** This pull request changes `tests/check-sarm-s2a-reader-merge.js` (outside this story's listed touch points): T21 skips once `origin/master` contains that test file, meaning sarm-s2a is merged. This replaces the earlier decision to leave the file unchanged.
**Rationale:** T21 checks that sarm-s2a's own pull request left six files alone. After that merge it would fail every pull request that changes pipeline state. Checked against three base commits: it still fails on the pre-merge base and skips once merged.
