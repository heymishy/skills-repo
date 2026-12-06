# Test plan: cac-s1

| Acceptance criterion (AC) | Test |
|---|---|
| AC1 reorder saved, three formats | `tests/check-cac-s1-apply-changes.js` |
| AC2 added story saved | same file (saved after reload is covered by the manual script) |
| AC3 response and session match disk | same file |
| AC4 unappliable change writes nothing and fails | same file, including the route and audit log; `tests/e2e/cac-s1-apply-changes.spec.js` for the message and kept changes |
| AC5 button works after a redraw | `tests/e2e/cac-s1-apply-changes.spec.js` |
| Title line breaks stripped (non-functional requirement) | first file |

Before the fix the first version of the file gave 6 passed, 9 failed. After it, 22 passed. A successful apply is not covered in a browser, because the seeded test session has no saved file.

## Why the original tests missed this

`tests/check-dic5-canvas-edit-dispatch.js` replaces the apply function with a stand-in for the route tests, and its test of the real function only checks that it does not throw when there is no file. Nothing checked that the saved file changed. Every test for this story asserts the effect on disk.

## Existing tests

The dic.5 unit tests pass unchanged. One browser test in `tests/e2e/dic-canvas.spec.js` expected success for a reorder on a session with no saved file; it now expects the error, because that success was the defect.

## Verification script (manual)

1. Run a definition session until the story map shows at least two stories in one epic.
2. Drag the second above the first, add a story with "+", click "Apply changes".
3. Reload the page. Expect the new order and the added story.
4. Open the saved definition file. Expect the same.
