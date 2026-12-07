# Test plan: pcx-s3

| Acceptance criterion (AC) | Test |
|---|---|
| AC1 each immediate blocker marked Resolved, Open or Unchecked with evidence; no unqualified paying-customer claim | `tests/check-pcx-s3-roadmap.js` |
| AC2 each of WS0 to WS7 carries a Status | same file |
| AC3 the added tracks named with feature slugs, including the mock-up feature and its deferred items | same file |
| AC4 each flagged item carries Status: Done, Open or Unchecked | same file |
| AC5 the cross-tenant pipeline-state fix recorded with a decision or "decision pending" | same file (decision pending, because the operator has not answered D4) |
| AC6 every phase and track section carries a dated status line | same file |
| "Not on the roadmap" states the mock-up change | same file |

Before the edit the file gave 0 passed, 8 failed. After it, 8 passed.

## What the tests do not prove

They check that status marks and slugs are present, not that each status is right. Each status was taken from `.github/pipeline-state.json`, `package.json` or a named file during the edit, and anything not found says "Unknown" or "Unchecked" and is not guessed. Phase 1 to 3, Phase 4 and Phase 6 carry a "not re-audited" line. Whether paying customers exist is left for the operator to confirm.

## Verification script (manual)

1. Pick three "Resolved" or "Done" marks and confirm each against the evidence it names in `.github/pipeline-state.json`.
2. Confirm the line in "Tracks added" for the five reactive-work features matches their stage in the same file.
3. Run `node tests/check-pcx-s3-roadmap.js`. Expect 8 passed.
