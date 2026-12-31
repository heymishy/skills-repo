# Test plan: r-utk-batch-2

Written after the first commit of pull request #1249. The tests for AC3 to AC6 were written before their fixes and failed first (5 of 10).

| AC (acceptance criterion) | Tests | File |
|----|-------|------|
| AC1 | no native dialog calls remain; shared helper exports and escaping; shell loads the helper | tests/check-ux-trust-killer-batch-2.js |
| AC2 | signed-in and signed-out error page | tests/check-ux-trust-killer-batch-2.js |
| AC3 | breadcrumb text and home link; plain text breadcrumbs unchanged and escaped | tests/check-r-utk-batch-2-dialog-fixes.js |
| AC4 | empty name sent; new name sent; Cancel sends nothing | tests/check-r-utk-batch-2-dialog-fixes.js |
| AC5 | contrast of primary and destructive buttons, light and dark, from the shell's own colour tokens | tests/check-r-utk-batch-2-dialog-fixes.js |
| AC6 | destructive dialog starts on Cancel; ordinary dialog starts on confirm | tests/check-r-utk-batch-2-dialog-fixes.js |

**Test data:** synthetic. **Gap:** AC1 is checked by reading source text, not by clicking every page.
