# Judgement on the five contract additions for gac-s10b2a

Reviewer: independent subagent, 2026-12-19. Checked against the contract, the DoR, the test plan (T33, T35, T51), the story, decisions.md and the code on this worktree. The contract was not edited.

| Item | Verdict | Reasoning |
|------|---------|-----------|
| (a) Read-and-re-run touchpoints for the gac-s10b1c1 and gac-s10c2 tests | MECHANICAL | Test plan T51 runs both files as child processes, and both exist; listing them as unchanged read-and-run files adds no edit, scope or behaviour. |
| (b) check-dfp-s1-fake-db-differential.js read-only, edited only if the owner asks | MECHANICAL | The file exists and skips without DIFF_DATABASE_URL; the line restates the DoR's already-open real PostgreSQL gap and does not add scope, as the default is no edit. |
| (c) The two pinned readings | OWNER (split) | Which 20 keys are kept and no dropped count: the story (AC15, Security NFR) says only "at most 20", and decisions.md line 369 says "cap the count", so first-20-in-file-order and no dropped count change stored data and are not forced by any text. Control characters stored as escaped JSON text: decisions.md line 369 says to "escape ... wherever it is stored", and JSON text does that, so this half is the reading consistent with decisions.md and could stand alone as mechanical. Because the first half needs the owner, keep (c) flagged as owner-confirm; the contract and DoR already say so, so it is safe to keep as written provided the sign-off carries it. |
| (d) Do not claim real PostgreSQL proof in the pull request unless run | MECHANICAL | A reporting honesty rule matching the stated test plan gap; it changes no code, scope or security. |
| (e) Leave settingsForGate and THRESHOLD_GATES alone | MECHANICAL | Both are merged gac-s10c1a code in gate-check-results.js (lines 34 and 38), the file this story edits; the instruction restates the contract's existing out-of-scope line and only narrows what the builder may touch. |

Note: nothing here needs a change to the contract. The one owner decision is the first half of (c), which T33 pins and which only T33 would change if the owner picks otherwise.
